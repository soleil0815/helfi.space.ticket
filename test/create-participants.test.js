// Request participants right when creating a ticket: same rules as adding them later
// (users: existing accounts only; agents of the project: also addresses), stored together with
// the ticket, the usual "added" mail, nothing half-created on errors.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';

let S; let karl; let lena; let otto; let it; let hr;
const sent = [];

before(async () => {
  S = await startServer('cpart');
  const { wireNotifications } = await import('../src/mail/smtp.js');
  wireNotifications({ tickets: S.ctx.tickets, mailer: { enabled: () => true, send: async (m) => { sent.push(m); } }, settings: S.ctx.settings, users: S.ctx.users });
  S.ctx.settings.set('notify.participantAdded', true);
  S.ctx.settings.set('general.allowSelfService', true);
  it = S.db.prepare("SELECT id FROM projects WHERE key='IT'").get().id;
  hr = (await S.admin('POST', '/api/projects', { key: 'HR', name: 'Personal' })).body.project.id;
  karl = await S.user('karl', 'user');
  otto = await S.user('otto', 'user');
  await S.user('lena', 'user');
  S.db.prepare("INSERT INTO project_agents(project_id,user_id,source) VALUES(?,?,'manual')").run(it, S.ids.lena);
  lena = await S.client().login('lena');
});
after(() => S?.stop());

const tick = () => new Promise((r) => setTimeout(r, 80));
const byKey = (key) => S.ctx.tickets.load(null, key);
const participantsOf = (key) => S.db.prepare('SELECT u.username FROM ticket_participants p JOIN users u ON u.id=p.user_id WHERE p.ticket_id=? ORDER BY u.username').all(byKey(key).id).map((r) => r.username);
const count = () => S.db.prepare('SELECT COUNT(*) n FROM tickets').get().n;

test('A user adds colleagues with an account; they get the usual mail and see the ticket', async () => {
  await tick(); sent.length = 0;
  const r = await karl('POST', '/api/tickets', { title: 'Beamer im Raum 2', projectId: it, participants: [{ userId: S.ids.otto }, { userId: S.ids.otto }, { userId: S.ids.karl }] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const key = r.body.ticket.key;
  assert.deepEqual(participantsOf(key), ['otto'], 'doubles count once, the reporter is not a participant');
  assert.ok((await S.admin('GET', `/api/tickets/${key}`)).body.ticket.activity.some((a) => a.action === 'participantAdded' && a.newValue));
  assert.equal((await otto('GET', `/api/tickets/${key}`)).status, 200, 'the participant sees the ticket');
  await tick();
  const mails = sent.filter((m) => m.to === 'otto@firma.local');
  assert.equal(mails.length, 1, 'exactly one mail to the participant');
  assert.equal(sent.filter((m) => m.to === 'karl@firma.local').length, 0, 'no mail to the person creating it');
});

test('Users cannot add addresses or AD people – nothing is created', async () => {
  const before = count();
  assert.equal((await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: [{ email: 'fremd@example.com' }] })).status, 403);
  assert.equal((await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: [{ adId: 'a'.repeat(32) }] })).status, 403);
  // an email contact picked by id is also an address
  const contact = S.ctx.users.contactForEmail('kontakt@example.com', 'Kontakt');
  assert.equal((await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: [{ userId: contact.id }] })).status, 403);
  assert.equal(count(), before);
});

test('Agents of the project add addresses; not as agents of another project', async () => {
  const r = await lena('POST', '/api/tickets', { title: 'Zugang für Dienstleister', projectId: it, participants: [{ email: 'Partner@Example.com' }, { userId: S.ids.otto }] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(participantsOf(r.body.ticket.key).length, 2);
  assert.ok(S.db.prepare("SELECT 1 FROM users WHERE email='partner@example.com' AND source='email'").get(), 'a contact was created');
  const before = count();
  assert.equal((await lena('POST', '/api/tickets', { title: 'x', projectId: hr, participants: [{ email: 'partner@example.com' }] })).status, 403, 'in HR lena is a normal user');
  assert.equal(count(), before);
  // an account is fine there
  assert.equal((await lena('POST', '/api/tickets', { title: 'Frage', projectId: hr, participants: [{ userId: S.ids.otto }] })).status, 201);
});

test('Invalid or disabled people, too many, bad shapes: refused, no ticket', async () => {
  const before = count();
  assert.equal((await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: [{ userId: 999999 }] })).status, 400);
  await S.user('weg', 'user');
  S.db.prepare("UPDATE users SET active=0 WHERE username='weg'").run();
  const r = await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: [{ userId: S.ids.otto }, { userId: S.ids.weg }] });
  assert.equal(r.status, 400);
  assert.equal(r.body.error.code, 'err.participantInvalid');
  assert.equal((await lena('POST', '/api/tickets', { title: 'x', projectId: it, participants: [{ email: 'kein-mail' }] })).status, 400);
  assert.equal((await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: 'otto' })).status, 400);
  assert.equal((await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: [null] })).status, 400);
  assert.equal((await karl('POST', '/api/tickets', { title: 'x', projectId: it, participants: Array.from({ length: 21 }, () => ({ userId: S.ids.otto })) })).status, 400);
  assert.equal(count(), before);
});

test('Entered for someone else: that person is the reporter, not also a participant', async () => {
  const r = await lena('POST', '/api/tickets', { title: 'Telefonat', projectId: it, reporter: { userId: S.ids.karl }, participants: [{ userId: S.ids.karl }, { userId: S.ids.lena }] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(participantsOf(r.body.ticket.key), ['lena'], 'the agent may follow along as participant');
});

test('Without participants nothing changes', async () => {
  const r = await karl('POST', '/api/tickets', { title: 'Ohne', projectId: it });
  assert.equal(r.status, 201);
  assert.deepEqual(participantsOf(r.body.ticket.key), []);
  assert.equal((await karl('POST', '/api/tickets', { title: 'Leer', projectId: it, participants: [] })).status, 201);
});
