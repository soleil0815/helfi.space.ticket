// Saved filters shared with one project: lead and deputy (and admins) share them, the agents of the
// project see them, the query is bound to the project; other people cannot change them.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';

let S; let admin; let anna; let lena; let tom; let paul; let HR; let IT; let filterId;
const id = (u) => S.db.prepare('SELECT id FROM users WHERE username=?').get(u).id;
const names = async (who) => (await who('GET', '/api/filters')).body.filters.map((f) => f.name);

before(async () => {
  S = await startServer('projectfilters');
  admin = S.admin;
  anna = await S.user('anna', 'agent'); // works on every project
  lena = await S.user('lena', 'agent'); // lead of HR
  tom = await S.user('tom', 'agent'); // deputy of HR
  paul = await S.user('paul', 'user'); // agent of IT only (project rights)
  const karl = await S.user('karl', 'user');
  IT = S.db.prepare("SELECT id, key FROM projects WHERE key='IT'").get();
  HR = (await admin('POST', '/api/projects', { key: 'HR', name: 'Personal' })).body.project;
  await admin('PUT', `/api/projects/${HR.id}/agents`, { lead: { userId: id('lena') }, deputy: { userId: id('tom') } });
  await admin('PUT', `/api/projects/${IT.id}/agents`, { members: [{ userId: id('paul') }] });
  await karl('POST', '/api/tickets', { projectId: HR.id, title: 'Urlaubsantrag', priority: 'high' });
  await karl('POST', '/api/tickets', { projectId: HR.id, title: 'Zeugnis', priority: 'low' });
  await karl('POST', '/api/tickets', { projectId: IT.id, title: 'Drucker', priority: 'high' });
});
after(() => S?.stop());

test('The lead shares a filter with the project; it is bound to the project', async () => {
  const r = await lena('POST', '/api/filters', { name: 'Dringend', query: 'priority=high', projectId: HR.id });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const f = r.body.filter;
  filterId = f.id;
  assert.deepEqual([f.kind, f.shared, f.canEdit, f.project.key], ['project', true, true, 'HR']);
  assert.equal(f.query, 'project=HR&priority=high', 'the project is part of the query');
  const seen = (await anna('GET', '/api/filters')).body.filters.find((x) => x.id === f.id);
  assert.equal(seen.count, 1, 'only tickets of HR');
  assert.equal(seen.canEdit, false);
  // also with another project in the query: it stays HR
  const other = (await lena('POST', '/api/filters', { name: 'Alles', query: 'project=IT&status=unresolved', projectId: HR.id })).body.filter;
  assert.equal(other.query, 'project=HR&status=unresolved');
  await lena('DELETE', `/api/filters/${other.id}`);
});

test('Who may share: lead, deputy, admin – not other agents, not for foreign projects', async () => {
  assert.equal((await anna('POST', '/api/filters', { name: 'X', query: '', projectId: HR.id })).status, 403);
  assert.equal((await lena('POST', '/api/filters', { name: 'X', query: '', projectId: IT.id })).status, 403, 'not her project');
  assert.equal((await lena('POST', '/api/filters', { name: 'X', query: '', shared: true })).status, 403, '"for everyone" stays with admins');
  assert.equal((await lena('POST', '/api/filters', { name: 'X', query: '', projectId: 99999 })).status, 400);
  const byDeputy = await tom('POST', '/api/filters', { name: 'Offen', query: 'status=unresolved', projectId: HR.id });
  assert.equal(byDeputy.status, 201);
  const byAdmin = await admin('POST', '/api/filters', { name: 'Niedrig', query: 'priority=low', projectId: HR.id });
  assert.equal(byAdmin.status, 201);
  const sp = (await lena('GET', '/api/filters')).body.shareProjects.map((p) => p.key);
  assert.deepEqual(sp, ['HR'], 'the projects she may share for');
  assert.deepEqual((await anna('GET', '/api/filters')).body.shareProjects, []);
});

test('Who sees it: agents of the project; not people who only work on another project', async () => {
  assert.ok((await names(anna)).includes('Dringend'));
  assert.equal((await paul('GET', '/api/filters')).status, 200, 'paul works on IT: he has filters');
  assert.ok(!(await names(paul)).includes('Dringend'), 'paul only works on IT');
  assert.equal((await paul('PATCH', `/api/filters/${filterId}`, { name: 'x' })).status, 404, 'not even revealed');
});

test('Who changes it: lead, deputy and admins; the order within the project', async () => {
  assert.equal((await anna('PATCH', `/api/filters/${filterId}`, { name: 'x' })).status, 403);
  assert.equal((await anna('DELETE', `/api/filters/${filterId}`)).status, 403);
  assert.equal((await anna('POST', '/api/filters/order', { ids: [], projectId: HR.id })).status, 403);
  assert.equal((await tom('PATCH', `/api/filters/${filterId}`, { name: 'Dringend (HR)' })).body.filter.name, 'Dringend (HR)');
  const before = (await lena('GET', '/api/filters')).body.filters.filter((f) => f.kind === 'project').map((f) => f.id);
  const r = await lena('POST', '/api/filters/order', { ids: [...before].reverse(), projectId: HR.id });
  assert.deepEqual(r.body.filters.filter((f) => f.kind === 'project').map((f) => f.id), [...before].reverse());
  // a new query keeps the project
  assert.equal((await lena('PATCH', `/api/filters/${filterId}`, { query: 'priority=low' })).body.filter.query, 'project=HR&priority=low');
});

test('Order of the groups: for everyone, projects, own', async () => {
  await admin('POST', '/api/filters', { name: 'Team', query: 'status=unresolved', shared: true });
  await anna('POST', '/api/filters', { name: 'Meins', query: 'assignee=me' });
  const kinds = (await anna('GET', '/api/filters')).body.filters.map((f) => f.kind);
  assert.deepEqual(kinds, [...kinds].sort((a, b) => ['all', 'project', 'own'].indexOf(a) - ['all', 'project', 'own'].indexOf(b)));
  assert.deepEqual([...new Set(kinds)], ['all', 'project', 'own']);
});

test('A new lead takes over; an archived project hides its filters', async () => {
  await admin('PUT', `/api/projects/${HR.id}/agents`, { lead: { userId: id('anna') }, deputy: null });
  assert.equal((await anna('PATCH', `/api/filters/${filterId}`, { name: 'Neu' })).status, 200);
  assert.equal((await lena('PATCH', `/api/filters/${filterId}`, { name: 'x' })).status, 403, 'no longer lead');
  await admin('PATCH', `/api/projects/${HR.id}`, { archived: true });
  assert.ok(!(await names(anna)).includes('Neu'));
  assert.equal((await anna('POST', '/api/filters', { name: 'Y', query: '', projectId: HR.id })).status, 400);
  await admin('PATCH', `/api/projects/${HR.id}`, { archived: false });
  assert.ok((await names(anna)).includes('Neu'));
});
