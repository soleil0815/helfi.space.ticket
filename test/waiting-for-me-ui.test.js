// "Waiting for me" in the browser: queue in the sidebar with its count right below "Assigned to me",
// the list shows the ticket; on phones the chip after "Assigned to me".
// Needs Playwright with Chromium (not part of the dependencies) – if missing, the test is skipped.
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

let S; let browser; let key;
before(async () => {
  if (!chromium) return;
  S = await startServer('waitingmeui');
  await S.user('anna', 'agent');
  const karl = await S.user('karl', 'user');
  key = (await karl('POST', '/api/tickets', { title: 'Monitor flackert', description: 'Seit heute' })).body.ticket.key;
  await S.admin('PATCH', `/api/tickets/${key}`, { assigneeId: S.db.prepare("SELECT id FROM users WHERE username='anna'").get().id });
  await karl('POST', `/api/tickets/${key}/comments`, { body: 'Jetzt auch der zweite' });
  await S.user('karla', 'user'); // a second customer, nothing for anna
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await S?.stop(); });

async function page(mobile = false) {
  const c = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1360, height: 1000 },
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    extraHTTPHeaders: { 'X-Helfi-Request': '1' },
  });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  assert.equal((await p.request.post(`${S.base}/api/auth/login`, { data: { username: 'anna', password: 'Sehrgeheim123' } })).status(), 200);
  await p.request.patch(`${S.base}/api/me`, { data: { language: 'de' } });
  return { p, errors };
}

test('Sidebar: "Wartet auf mich" below "Mir zugewiesen", with count, opens the list', { skip }, async () => {
  const { p, errors } = await page();
  await p.goto(`${S.base}/issues`);
  await p.waitForSelector('.queue-list .nav-item [data-count="waitingMe"]');
  const names = await p.locator('.queue-list .nav-item > span:first-child').allTextContents();
  assert.equal(names[names.indexOf('Mir zugewiesen') + 1], 'Wartet auf mich');
  await p.waitForFunction(() => document.querySelector('[data-count="waitingMe"]')?.textContent === '1');
  await p.locator('.queue-list .nav-item', { hasText: 'Wartet auf mich' }).click();
  await p.waitForSelector(`text=${key}`);
  assert.equal(await p.locator('.queue-list .nav-item.active').textContent().then((x) => x.startsWith('Wartet auf mich')), true);
  assert.match(new URL(p.url()).search, /waitingFor=me/);
  assert.deepEqual(errors, []);
});

test('Phone: chip "Wartet auf mich" after "Mir zugewiesen"', { skip }, async () => {
  const { p, errors } = await page(true);
  await p.goto(`${S.base}/m/tickets`);
  await p.waitForSelector('.m-chip >> text=Wartet auf mich');
  const chips = await p.locator('.m-chip > span:first-child').allTextContents();
  assert.equal(chips[chips.indexOf('Mir zugewiesen') + 1], 'Wartet auf mich');
  await p.locator('.m-chip', { hasText: 'Wartet auf mich' }).click();
  await p.waitForSelector(`text=Monitor flackert`);
  assert.equal(await p.locator('.m-chip', { hasText: 'Wartet auf mich' }).getAttribute('aria-pressed'), 'true');
  assert.deepEqual(errors, []);
});
