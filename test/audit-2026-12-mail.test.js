// Audit 2026-12, mail lifecycle: a reply that is deleted or edited while its notification mails are
// still going out (one mail per recipient, one after the other) must not reach the remaining
// recipients with the deleted / old text.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';

let S; let anna; let karl; let tk;
const calls = [];
let gate = null; // resolves the first send when released

before(async () => {
  S = await startServer('audit12mail');
  anna = await S.user('anna', 'agent');
  karl = await S.user('karl', 'user');
  await S.user('paula', 'user');
  S.ctx.mailer.enabled = () => true;
  S.ctx.mailer.send = async (m) => {
    calls.push(m);
    // The first mail takes a while (slow SMTP server)
    if (calls.length === 1 && gate) await gate.promise;
    return true;
  };
  tk = (await karl('POST', '/api/tickets', { projectId: 1, type: 'task', title: 'Drucker', description: '' })).body.ticket;
  const pr = await karl('POST', `/api/tickets/${tk.key}/participants`, { userId: S.ids.paula });
  assert.ok(pr.status < 300);
});
after(() => S?.stop());

const tick = (ms = 80) => new Promise((r) => setTimeout(r, ms));
function newGate() { let release; const promise = new Promise((r) => { release = r; }); gate = { promise, release }; }

test('a reply deleted while its mails are still being sent is not mailed to the remaining customers', async () => {
  calls.length = 0;
  newGate();
  const r = await anna('POST', `/api/tickets/${tk.key}/comments`, { body: 'Geheimes Passwort: Sommer2026', internal: false });
  assert.equal(r.status < 300, true);
  const cid = r.body.comment?.id ?? r.body.id;
  await tick();
  assert.equal(calls.length, 1, 'first mail is on its way');
  const d = await anna('DELETE', `/api/tickets/${tk.key}/comments/${cid}`);
  assert.ok(d.status < 300, `deleted (${d.status})`);
  gate.release();
  await tick(150);
  const leaked = calls.slice(1).filter((m) => /Sommer2026/.test(m.text || ''));
  assert.deepEqual(leaked.map((m) => m.to), [], 'no mail with the deleted text after the deletion');
});

test('a reply edited while its mails are still being sent goes out with the old text to nobody else', async () => {
  calls.length = 0;
  newGate();
  const r = await anna('POST', `/api/tickets/${tk.key}/comments`, { body: 'Falscher Kunde: Vertrag 4711', internal: false });
  const cid = r.body.comment?.id ?? r.body.id;
  await tick();
  assert.equal(calls.length, 1);
  const e = await anna('PATCH', `/api/tickets/${tk.key}/comments/${cid}`, { body: 'Korrigiert', format: 'text' });
  assert.ok(e.status < 300, `edited (${e.status})`);
  gate.release();
  await tick(150);
  const old = calls.slice(1).filter((m) => /4711/.test(m.text || ''));
  assert.deepEqual(old.map((m) => m.to), [], 'no mail with the replaced text after the edit');
});
