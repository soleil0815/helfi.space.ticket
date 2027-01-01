// A ticket with several components: API, history, filter, report, project move, automation, rights.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';

let S; let anna; let karl; let project; let net; let printer; let old; const sent = [];
const wait = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const names = (t) => t.components.map((c) => c.name);
const get = async (key) => (await anna('GET', `/api/tickets/${key}`)).body.ticket;
const mk = async (d) => { const r = await anna('POST', '/api/tickets', { projectId: project.id, title: 'Test', ...d }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.ticket; };
const patch = (key, d) => anna('PATCH', `/api/tickets/${key}`, d);
before(async () => {
  S = await startServer('severalcomps');
  anna = await S.user('anna', 'agent'); karl = await S.user('karl', 'user'); await S.user('bert', 'agent');
  project = (await S.admin('GET', '/api/projects')).body.projects[0];
  const mkc = async (d) => (await S.admin('POST', `/api/projects/${project.id}/components`, d)).body.component;
  net = await mkc({ name: 'Netzwerk', keywords: 'wlan', leadId: S.ids.anna });
  printer = await mkc({ name: 'Drucker', keywords: 'toner', leadId: S.ids.bert });
  old = await mkc({ name: 'Altes', leadId: S.ids.anna });
  S.ctx.mailer.enabled = () => true;
  S.ctx.mailer.send = async (m) => { sent.push(m); return true; };
  for (const u of ['anna', 'bert']) S.db.prepare('UPDATE users SET email=? WHERE username=?').run(`${u}@firma.local`, u);
});
after(() => S.stop());

test('Create with several; add and remove one by one; the order follows the project; one history entry each', async () => {
  const t = await mk({ componentIds: [printer.id, net.id, net.id] });
  assert.deepEqual(names(t), ['Netzwerk', 'Drucker']);
  await patch(t.key, { removeComponentIds: [net.id] });
  const r = await patch(t.key, { addComponentIds: [old.id, printer.id] });
  assert.deepEqual(names(r.body.ticket), ['Drucker', 'Altes']);
  const before = (await get(t.key)).activity.length;
  await patch(t.key, { addComponentIds: [printer.id] });
  const full = await get(t.key);
  assert.equal(full.activity.length, before, 'nothing changed – no entry');
  assert.deepEqual(full.activity.filter((a) => a.field === 'component').map((a) => [a.oldValue, a.newValue]), [['Netzwerk, Drucker', 'Drucker'], ['Drucker', 'Drucker, Altes']]);
});

test('Rules still pick one; none chosen = by rules', async () => {
  assert.deepEqual(names(await mk({ title: 'WLAN und Toner', componentIds: [] })), ['Netzwerk']);
});

test('Bad values, other projects, too many and archived ones', async () => {
  const t = await mk({ componentIds: [old.id] });
  const other = (await S.admin('POST', '/api/projects', { key: 'HT', name: 'Haustechnik' })).body.project;
  const heat = (await S.admin('POST', `/api/projects/${other.id}/components`, { name: 'Heizung' })).body.component;
  for (const bad of [{ componentIds: 'x' }, { addComponentIds: ['x'] }, { addComponentIds: [heat.id] }, { addComponentIds: [99999] }]) assert.equal((await patch(t.key, bad)).status, 400, JSON.stringify(bad));
  await S.admin('PATCH', `/api/components/${old.id}`, { archived: true });
  assert.deepEqual(names((await patch(t.key, { addComponentIds: [net.id] })).body.ticket), ['Netzwerk', 'Altes'], 'an archived one the ticket has stays');
  await patch(t.key, { removeComponentIds: [old.id] });
  assert.equal((await patch(t.key, { addComponentIds: [old.id] })).status, 400, 'archived ones cannot be added');
  await S.admin('PATCH', `/api/components/${old.id}`, { archived: false });
  const many = [];
  for (let i = 0; i < 21; i++) many.push((await S.admin('POST', `/api/projects/${other.id}/components`, { name: `K${i}` })).body.component.id);
  const h = (await S.admin('POST', '/api/tickets', { projectId: other.id, title: 'viele' })).body.ticket;
  assert.equal((await S.admin('PATCH', `/api/tickets/${h.key}`, { componentIds: many })).status, 400);
  assert.equal((await S.admin('PATCH', `/api/tickets/${h.key}`, { componentIds: many.slice(0, 20) })).status, 200);
  // Move: the components of the old project go, history names all of them
  const moved = (await S.admin('PATCH', `/api/tickets/${(await mk({ componentIds: [net.id, printer.id] })).key}`, { projectId: other.id, addComponentIds: [heat.id] })).body.ticket;
  assert.deepEqual(names(moved), ['Heizung']);
  const act = (await S.admin('GET', `/api/tickets/${moved.key}`)).body.ticket.activity.filter((a) => a.field === 'component');
  assert.deepEqual(act.map((a) => [a.oldValue, a.newValue]), [['Netzwerk, Drucker', null], [null, 'Heizung']]);
});

test('Users never see components and cannot set them', async () => {
  const t = (await karl('POST', '/api/tickets', { projectId: project.id, title: 'Frage', componentIds: [net.id] })).body.ticket;
  assert.deepEqual(t.components, []);
  await karl('PATCH', `/api/tickets/${t.key}`, { addComponentIds: [net.id] });
  assert.deepEqual(names(await get(t.key)), []);
});

test('Filter finds the ticket under each component; report counts it for each and says so', async () => {
  const t = await mk({ title: 'beides', componentIds: [net.id, printer.id] });
  for (const c of [net, printer]) {
    const list = (await anna('GET', `/api/tickets?component=${c.id}`)).body.tickets;
    assert.equal(list.filter((x) => x.key === t.key).length, 1);
  }
  assert.ok(!(await anna('GET', '/api/tickets?component=none')).body.tickets.some((x) => x.key === t.key));
  const rep = (await anna('GET', `/api/reports?project=${project.key}`)).body;
  const count = (id) => S.db.prepare('SELECT COUNT(*) n FROM ticket_components WHERE component_id=?').get(id).n;
  for (const c of [net, printer]) assert.equal(rep.components.find((r) => r.componentId === c.id).total, count(c.id));
  assert.ok(rep.severalComponents >= 1);
  const comps = (await anna('GET', `/api/projects/${project.id}/components`)).body.components;
  assert.equal(comps.find((c) => c.id === net.id).ticketCount, count(net.id));
});

test('Bulk: add keeps the others, remove takes off only this one', async () => {
  const a = await mk({ componentIds: [net.id] }); const b = await mk({ componentIds: [printer.id] });
  await anna('POST', '/api/tickets/bulk', { keys: [a.key, b.key], changes: { addComponentIds: [printer.id] } });
  assert.deepEqual([names(await get(a.key)), names(await get(b.key))], [['Netzwerk', 'Drucker'], ['Drucker']]);
  await anna('POST', '/api/tickets/bulk', { keys: [a.key, b.key], changes: { removeComponentIds: [printer.id] } });
  assert.deepEqual([names(await get(a.key)), names(await get(b.key))], [['Netzwerk'], []]);
});

test('Automation: one of the components is enough; "add" keeps, "set" replaces; each lead gets one mail', async () => {
  const rule = async (body) => { const r = await S.admin('POST', '/api/automation/rules', { projectId: project.id, enabled: true, ...body }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.rule; };
  const add = await rule({ name: 'dazu', trigger: { type: 'fieldChanged', field: 'priority' }, conditions: { componentIds: [printer.id] },
    actions: [{ type: 'addComponent', componentId: old.id }, { type: 'notify', roles: ['componentLead'], userIds: [], text: 'x' }] });
  const t = await mk({ componentIds: [net.id, printer.id] });
  sent.length = 0;
  await patch(t.key, { priority: 'high' }); await wait(200);
  assert.deepEqual(names(await get(t.key)), ['Netzwerk', 'Drucker', 'Altes']);
  assert.deepEqual(sent.map((m) => m.to).sort(), ['anna@firma.local', 'bert@firma.local'], 'anna leads two of them, one mail');
  await S.admin('PATCH', `/api/automation/rules/${add.id}`, { enabled: false });
  await rule({ name: 'ersetzen', trigger: { type: 'fieldChanged', field: 'priority' }, actions: [{ type: 'setComponent', componentId: net.id }] });
  await patch(t.key, { priority: 'low' }); await wait(200);
  assert.deepEqual(names(await get(t.key)), ['Netzwerk']);
});

test('Deleting a component: the ticket keeps its others, history shows before and after', async () => {
  const t = await mk({ componentIds: [net.id, old.id] });
  assert.equal((await S.admin('DELETE', `/api/components/${old.id}`)).status, 200);
  const full = await get(t.key);
  assert.deepEqual(names(full), ['Netzwerk']);
  const a = full.activity.filter((x) => x.field === 'component').pop();
  assert.deepEqual([a.oldValue, a.newValue], ['Netzwerk, Altes', 'Netzwerk']);
});
