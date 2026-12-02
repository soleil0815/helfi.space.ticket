// Editing comments: only the author, only what was written on the web; the comment shows "edited",
// no mail goes out, mentions/pictures/search/AI summary follow the new text.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './helpers/server.js';

let S; let karl; let lena; let otto; let anna; let it; let key;
const sent = [];
const mentioned = [];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

before(async () => {
  S = await startServer('cedit');
  const { wireNotifications } = await import('../src/mail/smtp.js');
  wireNotifications({ tickets: S.ctx.tickets, mailer: { enabled: () => true, send: async (m) => { sent.push(m); } }, settings: S.ctx.settings, users: S.ctx.users });
  S.ctx.tickets.events.on('mentioned', (p) => mentioned.push(p));
  it = S.db.prepare("SELECT id FROM projects WHERE key='IT'").get().id;
  karl = await S.user('karl', 'user'); // reporter
  lena = await S.user('lena', 'user'); // agent of IT
  anna = await S.user('anna', 'user'); // agent of IT
  otto = await S.user('otto', 'user'); // participant
  for (const u of ['lena', 'anna']) S.db.prepare("INSERT INTO project_agents(project_id,user_id,source) VALUES(?,?,'manual')").run(it, S.ids[u]);
  lena = await S.client().login('lena');
  anna = await S.client().login('anna');
  key = (await karl('POST', '/api/tickets', { title: 'VPN bricht ab', description: 'Seit gestern', projectId: it })).body.ticket.key;
  await karl('POST', `/api/tickets/${key}/participants`, { userId: S.ids.otto });
});
after(() => S?.stop());

const tick = () => new Promise((r) => setTimeout(r, 60));
const comment = async (who, body, extra = {}) => {
  const r = await who('POST', `/api/tickets/${key}/comments`, { body, format: 'md', ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.comment;
};
const edit = (who, id, body, format = 'md') => who('PATCH', `/api/tickets/${key}/comments/${id}`, { body, format });
const view = async (who) => (await who('GET', `/api/tickets/${key}`)).body.ticket;
const row = (id) => S.db.prepare('SELECT * FROM comments WHERE id=?').get(id);
const ticketId = () => S.ctx.tickets.load(null, key).id;
const tok = (name, id) => `@[${name}](user:${id})`;

test('The author edits their own comment: new text, "edited", history – and no mail', async () => {
  const c = await comment(lena, 'Bitte den Clinet neu starten');
  assert.equal((await view(lena)).comments.find((x) => x.id === c.id).canEdit, true);
  assert.equal(c.edited, undefined);
  await tick();
  const before = sent.length;
  const statusBefore = (await view(lena)).status;
  const r = await edit(lena, c.id, 'Bitte den **Client** neu starten');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.comment.body, 'Bitte den **Client** neu starten');
  assert.ok(r.body.comment.edited, 'marked as edited');
  assert.equal(row(c.id).body, 'Bitte den **Client** neu starten');
  await tick();
  assert.equal(sent.length, before, 'editing sends no mail – the customer keeps the old wording');
  const tk = await view(karl);
  assert.equal(tk.status, statusBefore, 'the status does not move');
  const seen = tk.comments.find((x) => x.id === c.id);
  assert.equal(seen.body, 'Bitte den **Client** neu starten');
  assert.ok(seen.edited, 'the customer sees "edited" too');
  assert.equal(seen.canEdit, undefined, 'not their comment');
  assert.ok((await view(lena)).activity.some((a) => a.action === 'commentEdited' && a.user.id === S.ids.lena));
});

test('Only the author: not other agents, not admins, not the reporter', async () => {
  const c = await comment(karl, 'Es geht wieder nicht');
  assert.equal((await view(lena)).comments.find((x) => x.id === c.id).canEdit, undefined);
  assert.equal((await edit(lena, c.id, 'geändert')).status, 403);
  assert.equal((await edit(S.admin, c.id, 'geändert')).status, 403);
  assert.equal((await edit(otto, c.id, 'geändert')).status, 403);
  assert.equal(row(c.id).body, 'Es geht wieder nicht');
  assert.equal((await edit(karl, c.id, 'Es geht wieder nicht – seit 9 Uhr')).status, 200, 'the customer edits their own reply');
  // someone who cannot see the ticket at all
  const fremd = await S.user('fremd', 'user');
  assert.equal((await edit(fremd, c.id, 'x')).status, 404);
});

test('Empty text is refused – removing goes through deleting', async () => {
  const c = await comment(karl, 'Kurz');
  assert.equal((await edit(karl, c.id, '   ')).status, 400);
  assert.equal(row(c.id).body, 'Kurz');
  assert.equal(row(c.id).edited_at, null);
});

test('Unchanged text is not marked as edited', async () => {
  const c = await comment(karl, 'Gleich bleibt gleich');
  const r = await edit(karl, c.id, 'Gleich bleibt gleich');
  assert.equal(r.status, 200);
  assert.equal(r.body.comment.edited, undefined);
  assert.equal(row(c.id).edited_at, null);
});

test('Internal notes: only agents, invisible (404) to others; deleted comments cannot be edited', async () => {
  const n = await comment(lena, 'Intern: Router tauschen', { internal: true });
  assert.equal((await edit(karl, n.id, 'x')).status, 404);
  assert.equal((await edit(lena, n.id, 'Intern: Router morgen tauschen')).status, 200);
  assert.equal((await view(karl)).comments.some((x) => x.id === n.id), false, 'still internal');
  await lena('DELETE', `/api/tickets/${key}/comments/${n.id}`);
  assert.equal((await edit(lena, n.id, 'wieder da?')).status, 403);
  assert.equal(row(n.id).body, '');
  // An agent who left the project can no longer edit their internal note
  const m = await comment(anna, 'Intern: Lizenz prüfen', { internal: true });
  S.db.prepare('DELETE FROM project_agents WHERE project_id=? AND user_id=?').run(it, S.ids.anna);
  const gone = await S.client().login('anna');
  assert.equal((await edit(gone, m.id, 'x')).status, 404);
  S.db.prepare("INSERT INTO project_agents(project_id,user_id,source) VALUES(?,?,'manual')").run(it, S.ids.anna);
  anna = await S.client().login('anna');
});

test('Mails, automation and notices of Helfi.Space cannot be edited', async () => {
  const sys = S.ctx.tickets.addComment(null, key, { body: 'Zustellung fehlgeschlagen' }, { source: 'system', authorName: 'Helfi.Space', skipPermission: true, system: true });
  assert.equal((await edit(S.admin, sys.id, 'x')).status, 403);
  const user = S.ctx.users.byId(S.ids.karl);
  const mail = S.ctx.tickets.addComment(user, key, { body: 'Antwort per Mail' }, { source: 'email' });
  assert.equal((await view(karl)).comments.find((x) => x.id === mail.id).canEdit, undefined);
  assert.equal((await edit(karl, mail.id, 'x')).status, 403);
  assert.equal(row(mail.id).body, 'Antwort per Mail');
});

test('Mentions follow the new text: new ones are notified, removed ones disappear', async () => {
  const c = await comment(lena, `${tok('anna', S.ids.anna)} bitte schauen`, { internal: true });
  assert.deepEqual(S.db.prepare('SELECT user_id FROM comment_mentions WHERE comment_id=?').all(c.id).map((x) => x.user_id), [S.ids.anna]);
  await tick();
  mentioned.length = 0;
  // anna stays (no second notification), the admin is new
  const adminId = S.db.prepare("SELECT id FROM users WHERE username='admin'").get().id;
  let r = await edit(lena, c.id, `${tok('anna', S.ids.anna)} und ${tok('admin', adminId)} bitte schauen`);
  assert.equal(r.status, 200);
  await tick();
  assert.deepEqual(mentioned.map((m) => m.userIds), [[adminId]], 'only the newly mentioned person is notified');
  assert.deepEqual(S.db.prepare('SELECT user_id FROM comment_mentions WHERE comment_id=? ORDER BY user_id').all(c.id).map((x) => x.user_id).sort(), [S.ids.anna, adminId].sort());
  // anna removed again
  r = await edit(lena, c.id, `${tok('admin', adminId)} bitte schauen`);
  assert.deepEqual(S.db.prepare('SELECT user_id FROM comment_mentions WHERE comment_id=?').all(c.id).map((x) => x.user_id), [adminId]);
  // a customer cannot mention by editing
  const k = await comment(karl, 'Hallo');
  await edit(karl, k.id, `Hallo ${tok('lena', S.ids.lena)}`);
  assert.equal(S.db.prepare('SELECT COUNT(*) n FROM comment_mentions WHERE comment_id=?').get(k.id).n, 0);
});

test('A picture removed from the text is deleted with its file; a new one is taken over', async () => {
  const upload = async (who) => {
    const fd = new FormData();
    fd.append('draft', '1');
    fd.append('files', new Blob([PNG], { type: 'image/png' }), 'bild.png');
    const r = await fetch(`${S.base}/api/tickets/${key}/attachments`, { method: 'POST', headers: { 'X-Helfi-Request': '1', cookie: who.cookie() }, body: fd });
    return (await r.json()).ids[0];
  };
  const a = await upload(karl);
  const c = await comment(karl, `Fehlerbild:\n\n![bild.png](/api/attachments/${a})`);
  const stored = S.db.prepare('SELECT * FROM attachments WHERE id=?').get(a);
  assert.equal(stored.comment_id, c.id);
  const file = path.join(process.env.HELFI_DATA_DIR, 'attachments', String(ticketId()), stored.storage_name);
  assert.ok(fs.existsSync(file));
  const b = await upload(karl);
  const r = await edit(karl, c.id, `Richtiges Bild:\n\n![bild.png](/api/attachments/${b})`);
  assert.equal(r.status, 200);
  assert.equal(S.db.prepare('SELECT COUNT(*) n FROM attachments WHERE id=?').get(a).n, 0, 'the old picture is gone');
  assert.equal(fs.existsSync(file), false, 'also from the disk');
  const nb = S.db.prepare('SELECT * FROM attachments WHERE id=?').get(b);
  assert.equal(nb.comment_id, c.id);
  assert.equal(nb.draft, 0);
});

test('Search and AI summary follow the new text', async () => {
  const c = await comment(karl, 'Altwortqqq steht hier');
  const found = async (q) => (await S.admin('GET', `/api/tickets?q=${q}`)).body.tickets.map((t) => t.key);
  assert.deepEqual(await found('Altwortqqq'), [key]);
  S.db.prepare("INSERT OR REPLACE INTO ai_summaries(ticket_id, text, model, lang, basis, created_at) VALUES(?, 'Altwortqqq …', 'm', 'de', 'x', '2026-01-01')").run(ticketId());
  await edit(karl, c.id, 'Neuwortqqq steht hier');
  assert.deepEqual(await found('Altwortqqq'), [], 'the old text is no longer found');
  assert.deepEqual(await found('Neuwortqqq'), [key]);
  assert.equal(S.db.prepare('SELECT COUNT(*) n FROM ai_summaries WHERE ticket_id=?').get(ticketId()).n, 0);
});

test('An edited approval reason leaves the approval box when it is no longer in the text', async () => {
  const item = (await S.admin('POST', '/api/catalog', { title: 'Monitor', approverIds: [S.ids.lena], fields: [], projectId: it })).body.item;
  const tk = (await karl('POST', `/api/catalog/${item.id}/order`, { answers: {} })).body.ticket;
  const d = await lena('POST', `/api/tickets/${tk.key}/approval`, { decision: 'approve', comment: 'Geht klar, Kostenstelle 4711' });
  assert.equal(d.status, 200, JSON.stringify(d.body));
  const c = S.db.prepare("SELECT id, body FROM comments WHERE ticket_id=? AND body LIKE '%Kostenstelle 4711%'").get(tk.id);
  const approval = () => S.db.prepare('SELECT decision, comment FROM approvals WHERE ticket_id=? AND approver_id=?').get(tk.id, S.ids.lena);
  const ed = (body) => lena('PATCH', `/api/tickets/${tk.key}/comments/${c.id}`, { body, format: 'text' });
  assert.equal((await ed(`${c.body} – Lieferung Montag`)).status, 200);
  assert.equal(approval().comment, 'Geht klar, Kostenstelle 4711', 'still in the text: stays');
  assert.equal((await ed('Genehmigt.')).status, 200);
  assert.equal(approval().comment, null, 'gone from the text: removed there too');
  assert.equal(approval().decision, 'approve', 'the decision stays');
  assert.equal(S.db.prepare("SELECT COUNT(*) n FROM activity WHERE ticket_id=? AND new_value LIKE '%4711%'").get(tk.id).n, 0);
});

test('Older plain-text comments can be edited and become formatted', async () => {
  const c = await comment(karl, 'Zeile eins', { format: 'text' });
  assert.equal(c.format, 'text');
  const r = await edit(karl, c.id, 'Zeile *eins*');
  assert.equal(r.body.comment.format, 'md');
});

test('A comment id of another ticket is refused', async () => {
  const other = (await karl('POST', '/api/tickets', { title: 'Anderes', projectId: it })).body.ticket.key;
  const c = (await karl('POST', `/api/tickets/${other}/comments`, { body: 'anderswo' })).body.comment;
  assert.equal((await edit(karl, c.id, 'x')).status, 404);
  assert.equal(row(c.id).body, 'anderswo');
});
