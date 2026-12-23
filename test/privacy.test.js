// Privacy record (Art. 30 GDPR): filled from the settings, own details, kept versions that cannot be
// changed, signed copy, notice when something important changed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './helpers/server.js';

let S; let anna; let first;
const base = '/api/admin/privacy';
const get = async (url = '') => { const r = await S.admin('GET', base + url); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const docText = async (lang = 'de') => JSON.stringify((await get(`/document?lang=${lang}`)).document);
const PDF = Buffer.from('%PDF-1.4\n% signed\n');
const upload = async (id, buf, name = 'Unterschrift ü.pdf', who = S.admin) => {
  const fd = new FormData(); fd.append('file', new Blob([buf]), name);
  const r = await fetch(`${S.base}${base}/versions/${id}/scan`, { method: 'POST', headers: { 'X-Helfi-Request': '1', cookie: who.cookie() }, body: fd });
  return { status: r.status, body: await r.json() };
};
before(async () => { S = await startServer('privacy'); anna = await S.user('anna', 'agent'); });
after(() => S?.stop());

test('Administrators only', async () => {
  for (const [m, u] of [['GET', ''], ['PUT', '/form'], ['GET', '/document'], ['POST', '/versions'], ['GET', '/versions/1/scan']]) assert.equal((await anna(m, base + u, m === 'GET' ? undefined : {})).status, 403, `${m} ${u}`);
});

test('Suggestions in the language of the reader until something is saved; keeping needs the required details', async () => {
  const d = await get();
  assert.equal(d.saved, false);
  assert.match(d.form.retention, /Tickets werden nicht gelöscht.*Sicherheitsvorfällen/s);
  assert.match((await get('?lang=en')).form.retention, /Tickets are not deleted/);
  assert.equal((await S.admin('POST', `${base}/versions`, {})).status, 400, 'nothing saved yet');
  assert.equal((await S.admin('PUT', `${base}/form`, { form: { ...d.form, controller: '' } })).status, 200);
  const r = await S.admin('POST', `${base}/versions`, {});
  assert.equal(r.body.error.code, 'err.privacyIncomplete');
  assert.equal((await S.admin('PUT', `${base}/form`, { form: { ...d.form, controller: 'x'.repeat(5001) } })).status, 400);
  assert.equal((await S.admin('PUT', `${base}/form`, { form: { ...d.form, controller: 5 } })).status, 400);
  assert.equal((await S.admin('PUT', `${base}/form`, { form: { ...d.form, controller: 'Institut Muster\nMusterweg 1' } })).body.saved, true);
});

test('The document follows the settings and never contains secrets', async () => {
  let de = await docText();
  assert.match(de, /Institut Muster/);
  assert.match(de, /keine Übermittlung/, 'AI off');
  assert.match(de, /ohne HTTPS eingerichtet/, 'says so honestly');
  assert.doesNotMatch(de, /Zufriedenheitsumfrage/);
  S.ctx.settings.setMany({ 'ai.enabled': true, 'ai.baseUrl': 'https://api.example.com/v1', 'ai.model': 'm', 'ai.apiKey': 'geheim-4711', 'survey.enabled': true, 'smtp.enabled': true, 'smtp.host': 'mail.firma.local', 'smtp.password': 'geheim-0815', 'backup.keep': 7,
    'imap.enabled': true, 'imap.host': 'imap.firma.local', 'imap.processedFolder': 'Fertig', 'imap.processedKeepDays': 30 });
  de = await docText();
  assert.match(de, /api\.example\.com – sieht nach einem fremden Server aus/);
  assert.match(de, /keine internen Notizen/);
  assert.match(de, /Zufriedenheitsumfrage/);
  assert.match(de, /mail\.firma\.local/);
  assert.match(de, /die neuesten 7 je Art/);
  assert.match(de, /nach 30 Tagen gelöscht/);
  assert.doesNotMatch(de, /geheim-/);
  const en = (await get('/document?lang=en')).document;
  assert.equal(en.title, 'Record of processing activities');
  assert.doesNotMatch(JSON.stringify(en.sections.filter((s) => !['purposes', 'legalBasis', 'retention'].includes(s.id))), /undefined|[äöüß]/, 'fully in English');
  assert.doesNotMatch(de, /undefined/);
  S.ctx.settings.set('imap.enabled', false);
  assert.match(await docText(), /KI-Zusammenfassungen/);
});

test('A kept version stays as it was; later changes are named', async () => {
  const r = await S.admin('POST', `${base}/versions`, { note: 'Erstfassung' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  first = r.body.version;
  assert.equal(first.number, 1);
  assert.deepEqual((await get()).changes, []);
  const frozen = await get(`/versions/${first.id}`);
  assert.equal(frozen.intact, true);
  S.ctx.settings.set('ai.enabled', false);
  assert.deepEqual((await get()).changes, ['ai']);
  const { form } = await get();
  await S.admin('PUT', `${base}/form`, { form: { ...form, remarks: 'Neu' } });
  assert.deepEqual((await get()).changes, ['ai', 'form']);
  assert.deepEqual(await get(`/versions/${first.id}`), frozen, 'unchanged');
  assert.throws(() => S.db.prepare("UPDATE privacy_versions SET doc='{}' WHERE id=?").run(first.id), /cannot be changed/);
  assert.throws(() => S.db.prepare('DELETE FROM privacy_versions WHERE id=?').run(first.id), /cannot be deleted/);
  const second = (await S.admin('POST', `${base}/versions`, {})).body.version;
  assert.equal(second.number, 2);
  const d = await get();
  assert.deepEqual(d.versions.map((v) => v.number), [2, 1]);
  assert.deepEqual(d.changes, []);
  assert.equal((await S.admin('GET', `${base}/versions/999`)).status, 404);
});

test('Signed copy: only PDF/JPEG/PNG by content, downloaded as a file, no silent swap', async () => {
  assert.equal((await upload(first.id, Buffer.from('<html><script>1</script>'), 'scan.pdf')).body.error.code, 'err.privacyScanType');
  assert.equal((await upload(first.id, PDF, 'x.pdf', anna)).status, 403);
  const up = await upload(first.id, PDF);
  assert.equal(up.status, 201, JSON.stringify(up.body));
  assert.equal(up.body.version.scan.name, 'Unterschrift ü.pdf');
  assert.equal((await upload(first.id, PDF)).status, 409);
  const dir = path.join(process.env.HELFI_DATA_DIR, 'privacy');
  const [file] = fs.readdirSync(dir);
  assert.match(file, /^[0-9a-f]{32}\.pdf$/, 'own name on disk');
  assert.equal(fs.statSync(path.join(dir, file)).mode & 0o777, 0o600);
  const r = await fetch(`${S.base}${base}/versions/${first.id}/scan`, { headers: { cookie: S.admin.cookie() } });
  assert.match(r.headers.get('content-disposition'), /^attachment/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), PDF);
  assert.equal((await S.admin('DELETE', `${base}/versions/${first.id}/scan`)).body.version.scan, null);
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal((await S.admin('GET', `${base}/versions/${first.id}/scan`)).status, 404);
  assert.equal((await get(`/versions/${first.id}`)).intact, true);
});
