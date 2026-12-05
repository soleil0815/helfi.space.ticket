// Audit 2026-12, area logic: results that run without error but are wrong.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer } from './helpers/server.js';

let S; let karl;
before(async () => {
  S = await startServer('logic202612');
  karl = await S.user('karl', 'user');
});
after(() => S.stop());

const pid = () => S.db.prepare("SELECT id FROM projects WHERE key='IT'").get().id;
const ago = (h) => new Date(Date.now() - h * 3600000).toISOString();

test('Time rule reaches a new matching ticket even when more than 500 older open tickets do not match', async () => {
  const first = await karl('POST', '/api/tickets', { projectId: pid(), title: 'Alt', description: 'x' });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  const src = S.db.prepare("SELECT t.* FROM tickets t JOIN projects p ON p.id=t.project_id WHERE p.key || '-' || t.number=?").get(first.body.ticket.key);
  // 600 older open tickets with low priority (they fill the candidate window of the time rule)
  const ins = S.db.prepare("INSERT INTO tickets(project_id, number, title, reporter_id, status, type, priority, created_at, updated_at) VALUES(?,?,?,?,'open','request','low',?,?)");
  const max = S.db.prepare('SELECT MAX(number) n FROM tickets WHERE project_id=?').get(pid()).n;
  S.db.transaction(() => { for (let i = 1; i <= 600; i++) ins.run(pid(), max + i, `Alt ${i}`, src.reporter_id, ago(1000 - i / 100), ago(1000 - i / 100)); })();
  S.db.prepare('UPDATE projects SET next_number=? WHERE id=?').run(max + 601, pid());
  // The one that matters: highest priority, nobody assigned, created two hours ago
  const urgent = await karl('POST', '/api/tickets', { projectId: pid(), title: 'Server steht', description: 'dc01.firma.local antwortet nicht', priority: 'highest' });
  const urgentId = S.db.prepare("SELECT t.id FROM tickets t JOIN projects p ON p.id=t.project_id WHERE p.key || '-' || t.number=?").get(urgent.body.ticket.key).id;
  S.db.prepare("UPDATE tickets SET priority='highest', created_at=?, updated_at=? WHERE id=?").run(ago(2), ago(2), urgentId);
  const r = await S.admin('POST', '/api/automation/rules', {
    projectId: pid(), enabled: true, name: 'Dringend ohne Bearbeiter',
    trigger: { type: 'time', basis: 'created', status: '', hours: 1 },
    conditions: { priorities: ['highest'], assigned: 'no' },
    actions: [{ type: 'note', text: 'Seit einer Stunde ohne Bearbeiter' }],
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  S.ctx.automation.checkTime();
  const notes = S.db.prepare("SELECT COUNT(*) n FROM comments WHERE ticket_id=? AND source='automation'").get(urgentId).n;
  assert.equal(notes, 1, 'the urgent ticket gets its note');
  // and only once
  S.ctx.automation.checkTime();
  assert.equal(S.db.prepare("SELECT COUNT(*) n FROM comments WHERE ticket_id=? AND source='automation'").get(urgentId).n, 1);
  await S.admin('PATCH', `/api/automation/rules/${r.body.rule.id}`, { enabled: false });
});

test('Migration 56 counts replies of project agents (role user) and verified agents by mail as agent replies', async () => {
  const { openDatabase } = await import('../src/db.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-mig56b-'));
  const file = path.join(dir, 'h.sqlite');
  let d = await openDatabase(file, { appVersion: '1.0.0', backupDir: path.join(dir, 'b') });
  try {
    const user = (name, role) => d.prepare("INSERT INTO users(username, display_name, email, role, password_hash) VALUES(?,?,?,?,'x')").run(name, name, `${name}@firma.local`, role).lastInsertRowid;
    const agent = user('projektagentin', 'user'); const cust = user('kunde', 'user'); const other = user('fremd', 'user');
    const proj = d.prepare("INSERT INTO projects(key, name, next_number) VALUES('MG','Migration',1)").run().lastInsertRowid;
    d.prepare("INSERT INTO project_agents(project_id, user_id, source) VALUES(?,?,'manual')").run(proj, agent);
    const tk = (n) => d.prepare("INSERT INTO tickets(project_id, number, title, reporter_id, assignee_id, status, type, priority) VALUES(?,?,?,?,?,'in_progress','request','medium')").run(proj, n, `T${n}`, cust, agent).lastInsertRowid;
    const c = (ticket, author, at, extra = {}) => d.prepare('INSERT INTO comments(ticket_id, author_id, author_email, body, internal, source, created_at) VALUES(?,?,?,?,0,?,?)')
      .run(ticket, author, extra.email || null, 'x', extra.source || 'web', at);
    const t1 = tk(1); c(t1, cust, '2026-01-01T00:00:00Z'); c(t1, agent, '2026-01-02T00:00:00Z');
    const t2 = tk(2); c(t2, cust, '2026-01-01T00:00:00Z'); c(t2, null, '2026-01-02T00:00:00Z', { source: 'email', email: 'Projektagentin@firma.local' });
    const t3 = tk(3); c(t3, agent, '2026-01-01T00:00:00Z'); c(t3, cust, '2026-01-02T00:00:00Z');
    const t4 = tk(4); c(t4, cust, '2026-01-01T00:00:00Z'); c(t4, other, '2026-01-02T00:00:00Z'); // a user of no project
    const t5 = tk(5); c(t5, cust, '2026-01-01T00:00:00Z'); c(t5, null, '2026-01-02T00:00:00Z', { source: 'email', email: 'kunde@firma.local' });
    d.prepare("UPDATE meta SET value='55' WHERE key='schema_version'").run();
    d.exec('DROP INDEX idx_tickets_waiting_for; ALTER TABLE tickets DROP COLUMN last_reply;');
    d.close();
    d = await openDatabase(file, { appVersion: '1.0.0', backupDir: path.join(dir, 'b') });
    const lr = (id) => d.prepare('SELECT last_reply FROM tickets WHERE id=?').get(id).last_reply;
    assert.equal(lr(t1), 'agent', 'reply of a project agent');
    assert.equal(lr(t2), 'agent', 'reply of a project agent by mail');
    assert.equal(lr(t3), 'customer');
    assert.equal(lr(t4), 'customer');
    assert.equal(lr(t5), 'customer');
  } finally { d.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Migration 59 repairs last_reply that migration 56 set to "customer" for replies of project agents', async () => {
  const { openDatabase } = await import('../src/db.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-mig59-'));
  const file = path.join(dir, 'h.sqlite');
  let d = await openDatabase(file, { appVersion: '1.0.0', backupDir: path.join(dir, 'b') });
  try {
    const user = (name, role) => d.prepare("INSERT INTO users(username, display_name, email, role, password_hash) VALUES(?,?,?,?,'x')").run(name, name, `${name}@firma.local`, role).lastInsertRowid;
    const agent = user('projektagentin', 'user'); const cust = user('kunde', 'user'); const helper = user('helferin', 'user');
    const proj = d.prepare("INSERT INTO projects(key, name, next_number) VALUES('MG','Migration',1)").run().lastInsertRowid;
    d.prepare("INSERT INTO project_agents(project_id, user_id, source) VALUES(?,?,'manual')").run(proj, agent);
    d.prepare("INSERT INTO project_agents(project_id, user_id, source) VALUES(?,?,'manual')").run(proj, helper);
    const tk = (n, lr) => d.prepare("INSERT INTO tickets(project_id, number, title, reporter_id, assignee_id, status, type, priority, last_reply) VALUES(?,?,?,?,?,'open','request','medium',?)").run(proj, n, `T${n}`, cust, agent, lr).lastInsertRowid;
    const c = (ticket, author, at, extra = {}) => d.prepare('INSERT INTO comments(ticket_id, author_id, author_email, body, internal, source, created_at) VALUES(?,?,?,?,0,?,?)')
      .run(ticket, author, extra.email || null, 'x', extra.source || 'web', at);
    // wrongly migrated: the project agent answered last
    const t1 = tk(1, 'customer'); c(t1, cust, '2026-01-01T00:00:00Z'); c(t1, agent, '2026-01-02T00:00:00Z');
    const t2 = tk(2, 'customer'); c(t2, cust, '2026-01-01T00:00:00Z'); c(t2, null, '2026-01-02T00:00:00Z', { source: 'email', email: 'projektagentin@firma.local' });
    // correct: the customer answered last
    const t3 = tk(3, 'customer'); c(t3, agent, '2026-01-01T00:00:00Z'); c(t3, cust, '2026-01-02T00:00:00Z');
    // an agent who is also a participant of the ticket counts as its customer (live logic) – stays
    const t4 = tk(4, 'customer'); c(t4, cust, '2026-01-01T00:00:00Z'); c(t4, helper, '2026-01-02T00:00:00Z');
    d.prepare('INSERT INTO ticket_participants(ticket_id, user_id) VALUES(?,?)').run(t4, helper);
    d.prepare("UPDATE meta SET value='58' WHERE key='schema_version'").run();
    d.close();
    d = await openDatabase(file, { appVersion: '1.0.0', backupDir: path.join(dir, 'b') });
    const lr = (id) => d.prepare('SELECT last_reply FROM tickets WHERE id=?').get(id).last_reply;
    assert.equal(lr(t1), 'agent');
    assert.equal(lr(t2), 'agent');
    assert.equal(lr(t3), 'customer');
    assert.equal(lr(t4), 'customer');
    assert.ok(fs.readdirSync(path.join(dir, 'b')).length > 0, 'backup before the migration');
  } finally { d.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Time rule on resolved tickets does not act again after its 400-day-old mark is cleaned up', async () => {
  const t = await karl('POST', '/api/tickets', { projectId: pid(), title: 'Erledigt lange her', description: 'x' });
  const key = t.body.ticket.key;
  await S.admin('PATCH', `/api/tickets/${key}`, { status: 'done' });
  const id = S.db.prepare("SELECT t.id FROM tickets t JOIN projects p ON p.id=t.project_id WHERE p.key || '-' || t.number=?").get(key).id;
  S.db.prepare("UPDATE activity SET created_at=? WHERE ticket_id=? AND field='status'").run(ago(24 * 410), id);
  const r = await S.admin('POST', '/api/automation/rules', {
    projectId: pid(), enabled: true, name: 'Nach dem Abschluss',
    trigger: { type: 'time', basis: 'status', status: 'done', hours: 24 },
    actions: [{ type: 'note', text: 'Abgeschlossen vor einem Tag' }],
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const notes = () => S.db.prepare("SELECT COUNT(*) n FROM comments WHERE ticket_id=? AND source='automation'").get(id).n;
  S.ctx.automation.checkTime();
  assert.equal(notes(), 1);
  // more than 400 days later: the mark is old, the phase (still "done" since the same moment) is the same
  S.db.prepare('UPDATE automation_done SET created_at=? WHERE ticket_id=?').run(ago(24 * 401), id);
  S.ctx.automation.checkTime();
  S.ctx.automation.checkTime();
  assert.equal(notes(), 1, 'the same phase never acts twice');
  await S.admin('PATCH', `/api/automation/rules/${r.body.rule.id}`, { enabled: false });
});

test('Time rule "no activity" does not start a new phase with its own note (no note every day)', async () => {
  const t = await karl('POST', '/api/tickets', { projectId: pid(), title: 'Liegt herum', description: 'PC-0001 startet langsam' });
  const key = t.body.ticket.key;
  const id = S.db.prepare("SELECT t.id FROM tickets t JOIN projects p ON p.id=t.project_id WHERE p.key || '-' || t.number=?").get(key).id;
  S.db.prepare('UPDATE tickets SET updated_at=? WHERE id=?').run(ago(30), id);
  const r = await S.admin('POST', '/api/automation/rules', {
    projectId: pid(), enabled: true, name: 'Ohne Aktivität',
    trigger: { type: 'time', basis: 'activity', status: '', hours: 24 },
    conditions: { keywords: ['PC-0001'] },
    actions: [{ type: 'note', text: 'Seit einem Tag keine Aktivität' }],
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const notes = () => S.db.prepare("SELECT COUNT(*) n FROM comments WHERE ticket_id=? AND source='automation'").get(id).n;
  S.ctx.automation.checkTime();
  assert.equal(notes(), 1);
  // two days later, nobody did anything: the rule's own note is no activity
  S.ctx.automation.checkTime(Date.now() + 2 * 24 * 3600000);
  assert.equal(notes(), 1, 'the rule must not react to its own note');
  // real activity by someone starts a new phase
  await S.admin('POST', `/api/tickets/${key}/comments`, { body: 'Schaue ich mir an', internal: true });
  S.ctx.automation.checkTime(Date.now() + 2 * 24 * 3600000);
  assert.equal(notes(), 2);
  await S.admin('PATCH', `/api/automation/rules/${r.body.rule.id}`, { enabled: false });
});
