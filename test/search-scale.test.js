// Search and queues with many tickets: helper thread, remembered results, fallback, indexes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './helpers/server.js';

let S; let anna; let lena; let karl; let it; let hr;
const keys = async (who, q, extra = '') => {
  const r = await who('GET', `/api/tickets?q=${encodeURIComponent(q)}${extra}`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.tickets.map((x) => x.key).sort();
};

before(async () => {
  S = await startServer('searchscale');
  anna = await S.user('anna', 'agent'); // all projects
  karl = await S.user('karl', 'user');
  await S.user('lena', 'user');
  it = S.db.prepare("SELECT id FROM projects WHERE key='IT'").get().id;
  hr = (await S.admin('POST', '/api/projects', { key: 'HR', name: 'Personal' })).body.project.id;
  S.db.prepare("INSERT INTO project_agents(project_id,user_id,source) VALUES(?,?,'manual')").run(it, S.ids.lena);
  lena = await S.client().login('lena'); // agent of IT only
});
after(() => S?.stop());

test('Search runs in the helper thread and gives the same matches as in the server', async () => {
  const a = (await karl('POST', '/api/tickets', { title: 'Zertifikat abgelaufen', projectId: it })).body.ticket.key;
  const b = (await karl('POST', '/api/tickets', { title: 'Beamer', description: 'Zertifikat für den Beamer fehlt', projectId: it })).body.ticket.key;
  const prefetched = [];
  const orig = S.ctx.tickets.search.prefetch;
  S.ctx.tickets.search.prefetch = async (...x) => { prefetched.push(x[1]); return orig(...x); };
  try {
    assert.deepEqual(await keys(anna, 'zertifikat'), [a, b].sort());
    assert.deepEqual(prefetched, [{ internal: true }], 'one search in the thread (internal, for an agent of all projects)');
    prefetched.length = 0;
    assert.deepEqual(await keys(karl, 'zertifikat'), [a, b].sort(), 'users: public text only');
    assert.deepEqual(prefetched, [{ internal: false }]);
  } finally { S.ctx.tickets.search.prefetch = orig; }
});

test('A remembered result is dropped as soon as the text changes', async () => {
  const k = (await karl('POST', '/api/tickets', { title: 'Altwortqq im Titel', projectId: it })).body.ticket.key;
  assert.deepEqual(await keys(anna, 'Altwortqq'), [k]);
  assert.deepEqual(await keys(anna, 'Altwortqq'), [k], 'second time from memory');
  await anna('PATCH', `/api/tickets/${k}`, { title: 'Neuwortqq im Titel' });
  assert.deepEqual(await keys(anna, 'Altwortqq'), [], 'no stale match after a change');
  assert.deepEqual(await keys(anna, 'Neuwortqq'), [k]);
  // a new reply is found right away, also after the words were searched before
  assert.deepEqual(await keys(anna, 'Antwortqq'), []);
  await anna('POST', `/api/tickets/${k}/comments`, { body: 'Antwortqq steht hier' });
  assert.deepEqual(await keys(anna, 'Antwortqq'), [k]);
});

test('Agent of some projects: internal notes only in their projects, own requests elsewhere by public text', async () => {
  const mine = (await lena('POST', '/api/tickets', { title: 'Lohnzettel Frageqq', projectId: hr })).body.ticket.key;
  const other = (await karl('POST', '/api/tickets', { title: 'Urlaub', projectId: hr })).body.ticket.key;
  await anna('POST', `/api/tickets/${mine}/comments`, { body: 'Internqq Notiz', internal: true });
  await anna('POST', `/api/tickets/${other}/comments`, { body: 'Internqq Notiz', internal: true });
  const itTicket = (await karl('POST', '/api/tickets', { title: 'Drucker', projectId: it })).body.ticket.key;
  await anna('POST', `/api/tickets/${itTicket}/comments`, { body: 'Internqq im IT', internal: true });
  assert.deepEqual(await keys(lena, 'Frageqq'), [mine], 'own request in HR found by its text');
  assert.deepEqual(await keys(lena, 'Internqq'), [itTicket], 'internal notes count only in IT');
});

test('Without preparing (e.g. counts of saved filters) a change is found within about a second', async () => {
  const k = (await karl('POST', '/api/tickets', { title: 'Ohnevorbereitungqq', projectId: it })).body.ticket.key;
  const orig = S.ctx.tickets.search.prefetch;
  S.ctx.tickets.search.prefetch = async () => {}; // the server reads the index itself
  try {
    let found = [];
    for (let i = 0; i < 30 && !found.length; i++) {
      found = await keys(anna, 'Ohnevorbereitungqq');
      if (!found.length) await new Promise((r) => setTimeout(r, 100));
    }
    assert.deepEqual(found, [k]);
  } finally { S.ctx.tickets.search.prefetch = orig; }
});

test('Index in its own file, kept by helper threads', () => {
  assert.equal(S.ctx.tickets.search.threads(), true);
  assert.equal(S.db.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name='ticket_fts'").get().n, 0, 'no longer in the main database');
  const file = S.ctx.tickets.search.indexFile;
  assert.equal(path.basename(file), 'search.sqlite');
  assert.equal(path.dirname(file), path.dirname(S.db.name), 'next to helfi.sqlite');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600, 'readable by the owner only');
});

test('Queues and counters use the new indexes', async () => {
  const names = S.db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='tickets'").all().map((r) => r.name);
  for (const n of ['idx_tickets_open', 'idx_tickets_open_assignee', 'idx_tickets_done', 'idx_tickets_project_updated', 'idx_tickets_project_created']) assert.ok(names.includes(n), n);
  // Usable for the queries of the queues (INDEXED BY fails if SQLite cannot use the index for them;
  // which index it picks on its own depends on the statistics of a real, large database)
  const usable = (index, where, ...a) => assert.doesNotThrow(() => S.db.prepare(`SELECT COUNT(*) FROM tickets t INDEXED BY ${index} WHERE ${where}`).get(...a), index);
  usable('idx_tickets_open', "t.project_id=? AND t.status<>'done'", it);
  usable('idx_tickets_open_assignee', "t.assignee_id=? AND t.status<>'done'", 1);
  usable('idx_tickets_done', "t.project_id=? AND t.status='done' AND t.resolved_at >= '2026-01-01'", it);
  assert.throws(() => S.db.prepare("SELECT COUNT(*) FROM tickets t INDEXED BY idx_tickets_open WHERE t.project_id=?").get(it), /no query solution/, 'the open-ticket index only serves open tickets');
});

test('Queue counters still count correctly (split into small queries)', async () => {
  const c0 = (await anna('GET', '/api/queues?project=IT')).body.counts;
  const k = (await karl('POST', '/api/tickets', { title: 'Zählen', projectId: it })).body.ticket.key;
  let c = (await anna('GET', '/api/queues?project=IT')).body.counts;
  assert.equal(c.open, c0.open + 1); assert.equal(c.total, c0.total + 1); assert.equal(c.unassigned, c0.unassigned + 1);
  await anna('PATCH', `/api/tickets/${k}`, { assigneeId: S.ids.anna });
  c = (await anna('GET', '/api/queues?project=IT')).body.counts;
  assert.equal(c.mine, c0.mine + 1); assert.equal(c.unassigned, c0.unassigned);
  await anna('PATCH', `/api/tickets/${k}`, { status: 'done' });
  c = (await anna('GET', '/api/queues?project=IT')).body.counts;
  assert.equal(c.open, c0.open); assert.equal(c.recent, c0.recent + 1); assert.equal(c.total, c0.total + 1);
});
