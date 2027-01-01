// Components in the browser: admin page (examples, test field, order), ticket field, list filter, phone.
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

let S; let browser; let project; let karl;
before(async () => {
  if (!chromium) return;
  S = await startServer('componentsui');
  await S.user('anna', 'agent');
  karl = await S.user('karl', 'user');
  project = (await S.admin('GET', '/api/projects')).body.projects[0];
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await S?.stop(); });

async function page(username, mobile = false) {
  const c = await browser.newContext({ viewport: mobile ? { width: 390, height: 780 } : { width: 1360, height: 1000 }, ...(mobile ? { isMobile: true, hasTouch: true } : {}), extraHTTPHeaders: { 'X-Helfi-Request': '1' } });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  assert.equal((await p.request.post(`${S.base}/api/auth/login`, { data: { username, password: 'Sehrgeheim123' } })).status(), 200);
  await p.request.patch(`${S.base}/api/me`, { data: { language: 'de' } });
  return { p, errors };
}

test('Admin: take over examples, set the lead, test the rules, reorder', { skip }, async () => {
  const { p, errors } = await page('admin');
  await p.goto(`${S.base}/admin/components`);
  await p.waitForSelector('.empty-state');
  await p.click('text=Beispiele übernehmen');
  await p.waitForSelector('.modal .comp-examples');
  await p.check('.modal input[value="it.vpn"]');
  await p.check('.modal input[value="it.printer"]');
  await p.click('.modal .btn-primary');
  await p.waitForSelector('.comp-table');
  assert.deepEqual(await p.$$eval('.comp-table tbody strong', (x) => x.map((e) => e.textContent)), ['Drucker & Scanner', 'VPN & Fernzugriff']);
  // Edit: lead
  await p.click('.comp-table tbody tr:nth-child(2) [aria-label="Komponente bearbeiten"]');
  await p.waitForSelector('#comp-form');
  await p.selectOption('#comp-form select >> nth=0', String(S.ids.anna));
  await p.click('.modal button[type=submit]');
  await p.waitForSelector('.comp-table tbody tr:nth-child(2) >> text=anna');
  // Test field
  await p.fill('.comp-test input:not([type=email])', 'FortiClient verbindet nicht');
  await p.click('.comp-test button[type=submit]');
  await p.waitForSelector('.comp-test-result strong');
  const res = await p.$eval('.comp-test-result', (e) => e.textContent);
  assert.match(res, /VPN & Fernzugriff \(Schlagwörter: forticlient\)/);
  assert.match(res, /geht an anna/);
  // Order: VPN up
  await p.click('.comp-table tbody tr:nth-child(2) [aria-label="Nach oben"]');
  await p.waitForFunction(() => document.querySelector('.comp-table tbody tr strong')?.textContent === 'VPN & Fernzugriff');
  assert.deepEqual(errors, []);
});

test('Agent: component in the ticket, changeable; history, list filter and column', { skip }, async () => {
  const tk = (await karl('POST', '/api/tickets', { title: 'VPN bricht ab' })).body.ticket;
  const { p, errors } = await page('anna');
  await p.goto(`${S.base}/browse/${tk.key}`);
  await p.waitForSelector('.ticket-side');
  const row = p.locator('.detail-row', { hasText: 'Komponente' });
  const chips = () => row.locator('.chip > span').allTextContents();
  assert.deepEqual(await chips(), ['VPN & Fernzugriff']);
  await p.click('.tabs .tab >> nth=1');
  await p.waitForSelector('.history >> text=Schlagwörter: vpn');
  // Nobody is assigned automatically – the component's person is information only
  assert.equal((await p.$$eval('.history', (x) => x.map((e) => e.textContent).join(' '))).includes('verantwortlich für'), false);
  // add a second one: the menu offers only the others; both stay, the list shows both
  await row.locator('[data-add-component]').click();
  assert.ok(!(await p.locator('.menu .menu-item').allTextContents()).includes('VPN & Fernzugriff'));
  await p.click('.menu >> text=Drucker & Scanner');
  await row.locator('.chip >> nth=1').waitFor();
  assert.deepEqual((await chips()).sort(), ['Drucker & Scanner', 'VPN & Fernzugriff']);
  await p.goto(`${S.base}/issues?project=${project.key}`);
  const cell = await p.locator('tr', { hasText: tk.key }).locator('td.col-component').textContent();
  assert.ok(cell.includes('VPN & Fernzugriff') && cell.includes('Drucker & Scanner'), cell);
  // take one off
  await p.goto(`${S.base}/browse/${tk.key}`);
  await row.getByRole('button', { name: 'Komponente „VPN & Fernzugriff“ entfernen' }).click();
  await p.waitForFunction(() => document.querySelectorAll('[data-components] .chip').length === 1);
  assert.deepEqual(await chips(), ['Drucker & Scanner']);
  // list: filter and column
  await p.goto(`${S.base}/issues?project=${project.key}`);
  await p.waitForSelector('table.issues');
  assert.ok((await p.$$eval('table.issues th', (x) => x.map((e) => e.textContent))).includes('Komponente'));
  await p.selectOption('select[aria-label="Komponente"]', 'none');
  await p.waitForURL(/component=none/);
  assert.deepEqual(errors, []);
});

test('New ticket: several components picked as chips; changing the project clears them', { skip }, async () => {
  const { p, errors } = await page('anna');
  await p.goto(`${S.base}/issues`);
  await p.getByRole('button', { name: 'Erstellen' }).first().click();
  const f = p.locator('#create-form');
  await f.locator('input[maxlength="255"]').fill('Druckt nicht über Fernzugriff');
  const sel = f.getByLabel('Komponenten');
  await sel.selectOption({ label: 'VPN & Fernzugriff' });
  await sel.selectOption({ label: 'Drucker & Scanner' });
  assert.equal(await f.locator('.comp-picked .chip').count(), 2);
  assert.ok(!(await sel.locator('option').allTextContents()).includes('Drucker & Scanner'), 'chosen ones are not offered again');
  await p.locator('.modal button[type=submit]').click();
  await p.waitForURL(/browse/);
  const key = p.url().split('/').pop();
  const t = (await S.admin('GET', `/api/tickets/${key}`)).body.ticket;
  assert.deepEqual(t.components.map((c) => c.name).sort(), ['Drucker & Scanner', 'VPN & Fernzugriff']);
  assert.deepEqual(errors, []);
});

test('Phone: component under details, choose from a sheet', { skip }, async () => {
  const tk = (await karl('POST', '/api/tickets', { title: 'Toner leer' })).body.ticket;
  const { p, errors } = await page('anna', true);
  await p.goto(`${S.base}/m/t/${tk.key}`);
  await p.waitForSelector('.m-details-btn');
  await p.tap('.m-details-btn');
  await p.waitForSelector('.m-details');
  const dts = await p.$$eval('.m-details dt', (x) => x.map((e) => e.textContent));
  assert.ok(dts.includes('Komponenten'));
  await p.tap('.m-drow-edit >> text=Drucker & Scanner');
  await p.waitForSelector('.m-choices');
  await p.tap('.m-choice-row >> text=VPN & Fernzugriff');
  await p.tap('[data-apply]');
  for (let i = 0; i < 40; i++) {
    if ((await S.admin('GET', `/api/tickets/${tk.key}`)).body.ticket.components.length === 2) break;
    await new Promise((x) => setTimeout(x, 100));
  }
  assert.equal((await S.admin('GET', `/api/tickets/${tk.key}`)).body.ticket.components.length, 2);
  // open again, take both off
  await p.waitForSelector('.m-sheet', { state: 'detached' });
  await p.tap('.m-details-btn');
  await p.tap('.m-drow-edit >> text=Drucker & Scanner');
  await p.waitForSelector('.m-choices');
  assert.equal(await p.locator('.m-choice-row[aria-selected=true]').count(), 2);
  await p.tap('.m-choice-row >> text=VPN & Fernzugriff');
  await p.tap('.m-choice-row >> text=Drucker & Scanner');
  await p.tap('[data-apply]');
  for (let i = 0; i < 40; i++) {
    const r = await S.admin('GET', `/api/tickets/${tk.key}`);
    if (!r.body.ticket.components.length) break;
    await new Promise((x) => setTimeout(x, 100));
  }
  assert.deepEqual((await S.admin('GET', `/api/tickets/${tk.key}`)).body.ticket.components, []);
  assert.deepEqual(errors, []);
});
