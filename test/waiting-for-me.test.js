// Queue "Waiting for me": tickets assigned to me, open or in progress, whose last public reply came
// from the customer. Internal notes change nothing; my public reply (with or without "waiting")
// takes the ticket out; a reply by mail counts as the customer's. Migration 56 fills existing tickets.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer } from './helpers/server.js';

let S; let anna; let berta; let karl; let key;
const count = async (who) => (await who('GET', '/api/queues')).body.counts.waitingMe;
const listed = async (who) => (await who('GET', '/api/tickets?waitingFor=me')).body.tickets.map((x) => x.key);
const reply = (who, body, extra = {}) => who('POST', `/api/tickets/${key}/comments`, { body, ...extra });

before(async () => {
  S = await startServer('waitingme');
  anna = await S.user('anna', 'agent');
  berta = await S.user('berta', 'agent');
  karl = await S.user('karl', 'user');
  const t = await karl('POST', '/api/tickets', { title: 'Drucker druckt nicht', description: 'Papierstau' });
  key = t.body.ticket.key;
  const annaId = S.db.prepare("SELECT id FROM users WHERE username='anna'").get().id;
  await S.admin('PATCH', `/api/tickets/${key}`, { assigneeId: annaId });
});
after(() => S.stop());

test('A new ticket without any reply is not waiting for me', async () => {
  assert.equal(await count(anna), 0);
  assert.deepEqual(await listed(anna), []);
});

test('Customer replies → waiting for me; internal note → still; my reply → gone; again and again', async () => {
  await reply(karl, 'Immer noch kaputt');
  assert.equal(await count(anna), 1);
  assert.deepEqual(await listed(anna), [key]);
  assert.equal(await count(berta), 0, 'only for the assignee');
  assert.deepEqual(await listed(berta), []);

  await reply(anna, 'Intern: Toner bestellt', { internal: true });
  assert.equal(await count(anna), 1, 'an internal note is no answer to the customer');

  // interim update without "waiting for the customer": ticket stays open, but the ball is with the customer
  await reply(anna, 'Ich melde mich morgen', { waitForCustomer: false });
  assert.equal((await anna('GET', `/api/tickets/${key}`)).body.ticket.status, 'open');
  assert.equal(await count(anna), 0);

  await reply(karl, 'Danke, und?');
  assert.equal(await count(anna), 1);
  await reply(anna, 'Bitte einmal neu starten');
  assert.equal((await anna('GET', `/api/tickets/${key}`)).body.ticket.status, 'waiting');
  assert.equal(await count(anna), 0);

  // customer answers a waiting ticket: open again and waiting for me
  await reply(karl, 'Hat nicht geholfen');
  assert.equal((await anna('GET', `/api/tickets/${key}`)).body.ticket.status, 'open');
  assert.equal(await count(anna), 1);
  // in progress counts too
  await anna('PATCH', `/api/tickets/${key}`, { status: 'in_progress' });
  assert.equal(await count(anna), 1);
});

test('Assigned to someone else or resolved → not waiting for me any more', async () => {
  const bertaId = S.db.prepare("SELECT id FROM users WHERE username='berta'").get().id;
  const r = await S.admin('PATCH', `/api/tickets/${key}`, { assigneeId: bertaId });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await count(anna), 0);
  assert.equal(await count(berta), 1, 'the new assignee has the ball now');
  await berta('PATCH', `/api/tickets/${key}`, { status: 'done' });
  assert.equal(await count(berta), 0);
});

test('A reply by mail counts as the customer\'s; the filter is kept in saved filters', async () => {
  const t = await karl('POST', '/api/tickets', { title: 'VPN geht nicht', description: 'Fehler 809' });
  const k2 = t.body.ticket.key;
  await S.admin('PATCH', `/api/tickets/${k2}`, { assigneeId: S.db.prepare("SELECT id FROM users WHERE username='anna'").get().id });
  S.ctx.tickets.addComment(null, k2, { body: 'Antwort per Mail' }, { source: 'email', authorEmail: 'karl@firma.local', authorName: 'Karl' });
  assert.deepEqual(await listed(anna), [k2]);
  const saved = await anna('POST', '/api/filters', { name: 'Bei mir', query: 'waitingFor=me' });
  assert.equal(saved.status, 201, JSON.stringify(saved.body));
  assert.equal(saved.body.filter.query, 'waitingFor=me');
});

test('Migration 56 fills existing tickets from their last public reply', async () => {
  const { openDatabase } = await import('../src/db.js'); // after startServer set the data folder
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-mig56-'));
  const file = path.join(dir, 'h.sqlite');
  let d = await openDatabase(file, { appVersion: '1.0.0', backupDir: path.join(dir, 'b') });
  try {
    const user = (name, role) => d.prepare("INSERT INTO users(username, display_name, email, role, password_hash) VALUES(?,?,?,?,'x')").run(name, name, `${name}@firma.local`, role).lastInsertRowid;
    const agent = user('agentin', 'agent'); const cust = user('kunde', 'user');
    const proj = d.prepare("INSERT INTO projects(key, name, next_number) VALUES('MG','Migration',1)").run().lastInsertRowid;
    const tk = (n) => d.prepare("INSERT INTO tickets(project_id, number, title, reporter_id, assignee_id, status, type, priority) VALUES(?,?,?,?,?,'open','request','medium')").run(proj, n, `T${n}`, cust, agent).lastInsertRowid;
    const c = (ticket, author, extra = {}) => d.prepare('INSERT INTO comments(ticket_id, author_id, author_email, body, internal, source, created_at) VALUES(?,?,?,?,?,?,?)')
      .run(ticket, author, extra.email || null, 'x', extra.internal ? 1 : 0, extra.source || 'web', extra.at);
    const t1 = tk(1); c(t1, agent, { at: '2026-01-01T00:00:00Z' }); c(t1, cust, { at: '2026-01-02T00:00:00Z' });
    const t2 = tk(2); c(t2, cust, { at: '2026-01-01T00:00:00Z' }); c(t2, agent, { at: '2026-01-02T00:00:00Z' }); c(t2, agent, { at: '2026-01-03T00:00:00Z', internal: true });
    const t3 = tk(3);
    const t4 = tk(4); c(t4, null, { at: '2026-01-01T00:00:00Z', email: 'kunde@firma.local', source: 'email' });
    const t5 = tk(5); c(t5, cust, { at: '2026-01-01T00:00:00Z' }); c(t5, null, { at: '2026-01-02T00:00:00Z', source: 'automation' });
    d.prepare("UPDATE meta SET value='55' WHERE key='schema_version'").run();
    d.exec('DROP INDEX idx_tickets_waiting_for; ALTER TABLE tickets DROP COLUMN last_reply;');
    d.close();
    d = await openDatabase(file, { appVersion: '1.0.0', backupDir: path.join(dir, 'b') });
    const lr = (id) => d.prepare('SELECT last_reply FROM tickets WHERE id=?').get(id).last_reply;
    assert.equal(lr(t1), 'customer');
    assert.equal(lr(t2), 'agent', 'the internal note does not count');
    assert.equal(lr(t3), null);
    assert.equal(lr(t4), 'customer', 'mail reply');
    assert.equal(lr(t5), 'agent', 'automation reply');
  } finally { d.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
