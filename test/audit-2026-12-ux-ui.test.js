// Usability audit December 2026 (browser): double submit, labels of filter/admin controls,
// German leftovers on English pages, phone layout at 360 px. Needs Playwright with Chromium – skipped if missing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startServer } from './helpers/server.js';

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* not installed */ }
if (!chromium && process.env.NODE_PATH) {
  try { ({ chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright')); } catch { /* not there either */ }
}
const skip = !chromium && 'Playwright missing';
if (!chromium && process.env.HELFI_REQUIRE_BROWSER) throw new Error('Playwright with Chromium is required (HELFI_REQUIRE_BROWSER is set)');

let S; let browser;
before(async () => {
  S = await startServer('ux1226');
  await S.user('maximiliane', 'user');
  if (chromium) browser = await chromium.launch();
});
after(async () => { await browser?.close(); await S?.stop(); });

async function page(username, { lang = 'de', mobile = false } = {}) {
  const c = await browser.newContext({ viewport: mobile ? { width: 360, height: 740 } : { width: 1360, height: 1000 }, ...(mobile ? { isMobile: true, hasTouch: true } : {}), extraHTTPHeaders: { 'X-Helfi-Request': '1' } });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  assert.equal((await p.request.post(`${S.base}/api/auth/login`, { data: { username, password: 'Sehrgeheim123' } })).status(), 200);
  await p.request.patch(`${S.base}/api/me`, { data: { language: lang } });
  return { p, errors };
}

/** Visible form controls without an accessible name (label, aria-label, title, placeholder) */
const unlabeled = (p, scope) => p.evaluate((sel) => [...document.querySelectorAll(`${sel} input:not([type=hidden]), ${sel} select, ${sel} textarea`)]
  .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
  .filter((el) => !(el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || el.getAttribute('placeholder')
    || (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label')))
  .map((el) => el.outerHTML.slice(0, 120)), scope);

test('A rule is created once even when "Create" is clicked twice while the request runs', { skip }, async () => {
  const { p, errors } = await page('admin');
  // Slow server: the second click lands while the first request is still on its way
  await p.route('**/api/automation/rules', async (route) => {
    if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 600));
    await route.continue();
  });
  await p.goto(`${S.base}/admin/automation`);
  await p.click('[data-auto-new]');
  await p.fill('[data-auto-name]', 'Doppelklick-Regel');
  await p.fill('[data-auto-text]', 'Notiz');
  const create = p.locator('.modal-foot button[type=submit]');
  await create.click();
  await create.click({ force: true, timeout: 500 }).catch(() => { /* dialog already gone */ });
  await p.waitForSelector('[data-rule] >> text=Doppelklick-Regel');
  await p.waitForTimeout(900);
  const n = S.db.prepare("SELECT COUNT(*) n FROM automation_rules WHERE name='Doppelklick-Regel'").get().n;
  assert.equal(n, 1, 'one rule, not two');
  assert.deepEqual(errors, []);
  await p.context().close();
});

test('Filters on the ticket list, the board and the reports have a label for screen readers', { skip }, async () => {
  const { p } = await page('admin', { lang: 'en' });
  await p.goto(`${S.base}/issues`);
  await p.waitForSelector('.filter-fields select');
  assert.deepEqual(await unlabeled(p, '.filter-fields'), []);
  assert.equal(await p.getAttribute('.filter-fields select >> nth=0', 'aria-label'), 'Status');
  await p.goto(`${S.base}/board`);
  await p.waitForSelector('.toolbar select, .board');
  assert.deepEqual(await unlabeled(p, '.content'), []);
  await p.goto(`${S.base}/reports?from=2026-11-01&to=2026-11-30`);
  await p.waitForSelector('.toolbar select');
  assert.deepEqual(await unlabeled(p, '.toolbar'), []);
  await p.goto(`${S.base}/cis`);
  await p.waitForSelector('.content select');
  assert.deepEqual(await unlabeled(p, '.content'), []);
  await p.context().close();
});

test('Admin pages: users, SLA targets and directory attributes have labels; no German example on the English SLA page', { skip }, async () => {
  const { p } = await page('admin', { lang: 'en' });
  await p.goto(`${S.base}/admin/users`);
  await p.waitForSelector('.admin-body table select');
  assert.deepEqual(await unlabeled(p, '.admin-body'), []);
  await p.goto(`${S.base}/admin/sla`);
  await p.waitForSelector('.sla-targets input');
  assert.deepEqual(await unlabeled(p, '.admin-body'), []);
  assert.match(await p.getAttribute('.sla-targets input >> nth=0', 'aria-label'), /Highest/);
  const ph = await p.getAttribute('textarea.mono', 'placeholder');
  assert.doesNotMatch(ph, /Heiligabend|Weihnacht/);
  await p.goto(`${S.base}/admin/ldap`);
  await p.waitForSelector('.admin-body details');
  await p.evaluate(() => document.querySelectorAll('.admin-body details').forEach((d) => { d.open = true; }));
  await p.waitForSelector('.admin-body details[open] .grid-3 input');
  assert.deepEqual(await unlabeled(p, '.admin-body details[open]'), []);
  await p.context().close();
});

test('360 px: the "New component" button next to "Take over examples" stays on screen', { skip }, async () => {
  const { p } = await page('admin', { mobile: true });
  await p.goto(`${S.base}/admin/components`);
  const btn = p.locator('.section-head .btn-primary').first();
  await btn.waitFor();
  const box = await btn.boundingBox();
  assert.ok(box.x + box.width <= 360, `button ends at ${box.x + box.width}px`);
  await p.context().close();
});

test('Phone portal: a long greeting is not cut off with an ellipsis', { skip }, async () => {
  const { p } = await page('maximiliane', { mobile: true });
  await p.goto(`${S.base}/m/`);
  const title = p.locator('.m-topbar.is-root .m-title');
  await title.waitFor();
  assert.match(await title.textContent(), /wie können wir helfen\?/);
  const cut = await title.evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
  assert.equal(cut, false, 'the whole greeting is visible');
  await p.context().close();
});

test('UI code has no hard-coded German quotation marks or examples outside i18n.js (they show on English pages)', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = path.join(import.meta.dirname, '..', 'public');
  const files = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const x = path.join(d, f); if (fs.statSync(x).isDirectory()) walk(x); else if (x.endsWith('.js') && !x.endsWith('i18n.js')) files.push(x); } })(root);
  const hits = [];
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (/„\$\{/.test(line) || /Heiligabend|Standort;IP-Adresse/.test(line)) hits.push(`${path.relative(root, f)}:${i + 1}`);
    });
  }
  assert.deepEqual(hits, []);
});

test('Without the clipboard API (no HTTPS) "Copy link" still answers with a message instead of doing nothing', { skip }, async () => {
  const key = (await S.admin('POST', '/api/tickets', { projectId: 1, title: 'Kopiertest' })).body.ticket.key;
  const { p, errors } = await page('admin');
  await p.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => undefined }); });
  await p.goto(`${S.base}/browse/${key}`);
  await p.click('button[title="Link kopieren"]');
  await p.waitForSelector('.toast', { timeout: 3000 });
  assert.match(await p.textContent('.toast'), /Link kopiert|Kopieren nicht möglich/);
  assert.deepEqual(errors, []);
  await p.context().close();
});
