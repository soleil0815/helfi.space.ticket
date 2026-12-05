// Audit December 2026 (area: tickets and data): knowledge import from Confluence exports must not mix
// up archives of different Confluence installations, and the diagnosis package must not carry import
// titles or file names out of the installation.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { zipStream } from '../src/zip.js';
import { PDF } from './fixtures/mock-knowledge.js';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-a2data-'));
process.env.HELFI_DATA_DIR = dataDir;
process.env.HELFI_SETUP_TOKEN = 'code';
process.env.HELFI_LOG_LEVEL = 'error';

const { openDatabase } = await import('../src/db.js');
const { initMasterKey } = await import('../src/lib/crypto.js');
const { createApp } = await import('../src/app.js');
const { paths } = await import('../src/config.js');

let server; let base; let db; let ctx; let cookie = '';
async function call(method, url, body) {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', 'X-Helfi-Request': '1', cookie }, body: body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function upload(buf, name) {
  const fd = new FormData();
  fd.append('file', new Blob([buf], { type: 'application/zip' }), name);
  const r = await fetch(`${base}/api/admin/import/confluence-zip/upload`, { method: 'POST', headers: { 'X-Helfi-Request': '1', cookie }, body: fd });
  return r.json();
}
async function waitJob() {
  for (let i = 0; i < 400; i++) {
    const { body } = await call('GET', '/api/admin/import/status');
    if (body.job && body.job.state !== 'running') return body.job;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('Import is stuck');
}
async function zipOf(files) {
  const chunks = [];
  for await (const c of zipStream(Object.entries(files).map(([name, data]) => ({ name, data: Buffer.isBuffer(data) ? data : Buffer.from(data) })))) chunks.push(c);
  return Buffer.concat(chunks);
}
const page = (space, title, content, attachments = '') => `<!DOCTYPE html><html><head><title>${space} : ${title}</title></head><body>
<ol id="breadcrumbs"><li><a href="index.html">${space}</a></li></ol><span id="title-text">${space} : ${title}</span>
<div id="main-content" class="wiki-content">${content}</div>${attachments}</body></html>`;
const home = (space) => `<html><head><title>${space} : Home</title></head><body><span id="title-text">${space} : Home</span><div id="main-content">Start</div></body></html>`;

async function importZip(files, name, projectId, options = {}) {
  const up = await upload(await zipOf(files), name);
  assert.equal(up.ok, true, JSON.stringify(up));
  const start = await call('POST', '/api/admin/import/confluence-zip/kb/start', { connection: { uploadId: up.uploadId }, spaces: [{ key: 'IT/', name: 'IT', projectId }], options });
  assert.equal(start.status, 202, JSON.stringify(start.body));
  return waitJob();
}

before(async () => {
  initMasterKey();
  db = await openDatabase(paths.db);
  const built = createApp(db);
  ctx = built.ctx;
  ctx.settings.set('mfa.internalNetworks', '127.0.0.1, ::1');
  await new Promise((r) => { server = built.app.listen(0, '127.0.0.1', r); });
  base = `http://127.0.0.1:${server.address().port}`;
  await call('POST', '/api/setup', { token: 'code', username: 'admin', password: 'Sehrgeheim123', projectKey: 'IT', projectName: 'IT' });
});
after(() => { server?.close(); db?.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

test('Confluence export of another installation with the same space key and page id does not overwrite articles of another project', async () => {
  const projA = db.prepare("SELECT id FROM projects WHERE key='IT'").get().id;
  const projB = (await call('POST', '/api/projects', { key: 'HR', name: 'Personal' })).body.project.id;
  // Installation 1 (IT department): space "IT", page id 101
  const job1 = await importZip({ 'IT/index.html': home('IT'), 'IT/Drucker_101.html': page('IT', 'Drucker', '<p>Druckeranleitung der IT</p>') }, 'it.zip', projA);
  assert.equal(job1.counts.created, 1, JSON.stringify(job1));
  const a = db.prepare("SELECT * FROM kb_articles WHERE title='Drucker'").get();
  assert.equal(a.project_id, projA);
  // Installation 2 (subsidiary, own Confluence): also space "IT", page id 101 – imported into project HR
  const job2 = await importZip({ 'IT/index.html': home('IT'), 'IT/Gehaelter_101.html': page('IT', 'Gehälter', '<p>Vertrauliche Gehaltsliste der Tochter</p>') }, 'tochter.zip', projB);
  assert.equal(job2.state, 'done', JSON.stringify(job2.errors));
  // The article of project IT keeps its text; the page of the other installation lands in HR
  const after = db.prepare('SELECT * FROM kb_articles WHERE id=?').get(a.id);
  assert.equal(after.title, 'Drucker', 'the article of project IT was overwritten by a page of another export');
  assert.doesNotMatch(after.body, /Gehaltsliste/);
  const hr = db.prepare('SELECT * FROM kb_articles WHERE project_id=?').all(projB);
  assert.equal(hr.length, 1, 'nothing was created in the chosen target project');
  // Imported before the per-project mapping (source without project): a newer export into the same project still updates
  db.prepare("UPDATE kb_import_map SET source='confluence-export' WHERE article_id=?").run(a.id);
  const job3 = await importZip({ 'IT/index.html': home('IT'), 'IT/Drucker_101.html': page('IT', 'Drucker', '<p>Neue Druckeranleitung</p>') }, 'it2.zip', projA);
  assert.deepEqual([job3.counts.created, job3.counts.updated], [0, 1], JSON.stringify(job3));
  assert.match(db.prepare('SELECT body FROM kb_articles WHERE id=?').get(a.id).body, /Neue Druckeranleitung/);
});

test('Diagnosis package: knowledge import errors do not carry article titles or file names', async () => {
  const projA = db.prepare("SELECT id FROM projects WHERE key='IT'").get().id;
  const big = Buffer.concat([PDF, Buffer.alloc(2 * 1024 * 1024, 0x20)]);
  const files = {
    'IT/index.html': home('IT'),
    'IT/Kuendigung-Sonnenschein_301.html': page('IT', 'Kuendigung Sonnenschein Vertraulich', '<p>Text</p>',
      '<div class="greybox"><a href="attachments/301/401.pdf">Abmahnung-Sonnenschein-Geheim.pdf</a></div>'),
    'IT/attachments/301/401.pdf': big,
  };
  const job = await importZip(files, 'hr.zip', projA, { attachments: true, maxAttachmentMb: 1 });
  assert.ok(job.errors.some((e) => /Abmahnung/.test(e)), JSON.stringify(job.errors));
  const pkg = ctx.diagnostics.build();
  for (const secret of ['Kuendigung Sonnenschein Vertraulich', 'Abmahnung-Sonnenschein-Geheim']) {
    assert.ok(!pkg.includes(secret), `diagnosis package contains "${secret}"`);
  }
});
