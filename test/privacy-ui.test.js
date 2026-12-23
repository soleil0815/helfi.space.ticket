// Privacy record in the browser: fill in, keep a version, print view, signed copy, notice after a change.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startServer } from './helpers/server.js';

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* not installed */ }
if (!chromium && process.env.NODE_PATH) { try { ({ chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright')); } catch { /* not there either */ } }
const skip = !chromium && 'Playwright missing';
if (!chromium && process.env.HELFI_REQUIRE_BROWSER) throw new Error('Playwright with Chromium is required (HELFI_REQUIRE_BROWSER is set)');

let S; let browser;
before(async () => { if (!chromium) return; S = await startServer('privacyui'); browser = await chromium.launch(); });
after(async () => { await browser?.close(); await S?.stop(); });

test('From the suggestions to the signed version', { skip }, async () => {
  const c = await browser.newContext({ viewport: { width: 1300, height: 1000 }, extraHTTPHeaders: { 'X-Helfi-Request': '1' } });
  const p = await c.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.request.post(`${S.base}/api/auth/login`, { data: { username: 'admin', password: 'Sehrgeheim123' } });
  await p.request.patch(`${S.base}/api/me`, { data: { language: 'de' } });
  await p.goto(`${S.base}/admin/system`);
  await p.click('.admin-nav a[href="/admin/privacy"]');
  await p.waitForSelector('[data-priv-state="none"]');
  await p.click('[data-priv-keep]');
  await p.waitForSelector('.toast >> text=Bitte zuerst die Angaben speichern');
  await p.fill('textarea[name=controller]', 'Institut <b>Muster</b>\nMusterweg 1');
  await p.click('[data-priv-save]');
  await p.waitForSelector('text=Zuletzt gespeichert');
  await p.click('[data-priv-keep]');
  await p.fill('.modal input', 'Erstfassung');
  await p.click('[data-priv-keep-ok]');
  await p.waitForSelector('[data-priv-state="current"]');
  await p.setInputFiles('[data-priv-version="1"] input[type=file]', { name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n') });
  await p.waitForSelector('[data-priv-version="1"] [data-priv-scan]');
  // The document: own text as text, signature fields, nothing of the application on paper
  await p.click('[data-priv-version="1"] .row-actions a');
  await p.waitForSelector('.privacy-doc');
  const text = await p.textContent('.privacy-doc');
  assert.match(text, /Institut <b>Muster<\/b>/);
  assert.match(text, /Fassung 1 · festgehalten am/);
  assert.match(text, /Unterschrift/);
  assert.match(text, /SHA-256/);
  await p.emulateMedia({ media: 'print' });
  for (const sel of ['.sidebar', '.topbar', '.kb-print-bar']) assert.equal(await p.locator(sel).first().isVisible(), false, sel);
  await p.emulateMedia({ media: 'screen' });
  S.ctx.settings.set('survey.enabled', true);
  await p.click('.kb-print-bar a');
  await p.waitForSelector('[data-priv-state="outdated"]');
  assert.match(await p.textContent('[data-priv-state="outdated"]'), /Zufriedenheitsumfrage/);
  assert.deepEqual(errors, []);
  await c.close();
});
