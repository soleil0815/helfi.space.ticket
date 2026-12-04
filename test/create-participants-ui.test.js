// Request participants in the create dialog (desktop) and the phone form.
// Needs Playwright with Chromium – skipped if missing.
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
  if (!chromium) return;
  S = await startServer('cpartui');
  await S.user('anna', 'agent');
  await S.user('karl', 'user');
  await S.user('lisa', 'user');
  await S.user('otto', 'user');
  S.db.prepare("UPDATE users SET display_name='Karl Kunde' WHERE username='karl'").run();
  S.db.prepare("UPDATE users SET display_name='Lisa Lager' WHERE username='lisa'").run();
  S.db.prepare("UPDATE users SET display_name='Otto Ost' WHERE username='otto'").run();
  S.ctx.settings.set('general.allowSelfService', true);
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await S?.stop(); });

async function page(username, mobile = false) {
  const c = await browser.newContext({ viewport: mobile ? { width: 390, height: 780 } : { width: 1400, height: 900 }, ...(mobile ? { isMobile: true, hasTouch: true } : {}), extraHTTPHeaders: { 'X-Helfi-Request': '1' } });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  assert.equal((await p.request.post(`${S.base}/api/auth/login`, { data: { username, password: 'Sehrgeheim123' } })).status(), 200);
  await p.request.patch(`${S.base}/api/me`, { data: { language: 'de' } });
  return { p, errors };
}
const participants = async (key) => (await S.admin('GET', `/api/tickets/${key}`)).body.ticket.participants.map((x) => x.displayName).sort();
const pick = async (p, dlg, q, name) => {
  await dlg.locator('[data-add-participant]').click();
  await p.keyboard.type(q);
  await p.locator('.picker-menu .menu-item', { hasText: name }).click();
};

test('Desktop: a user adds two colleagues, removes one, creates the ticket', { skip }, async () => {
  const { p, errors } = await page('karl');
  await p.goto(`${S.base}/requests`);
  await p.locator('.topbar-create').click();
  const dlg = p.locator('.modal');
  await dlg.locator('[data-create-participants]').waitFor();
  await pick(p, dlg, 'lisa', 'Lisa Lager');
  await pick(p, dlg, 'otto', 'Otto Ost');
  // the own account is not offered
  await dlg.locator('[data-add-participant]').click();
  await p.keyboard.type('karl');
  await p.locator('.picker-menu').waitFor();
  assert.equal(await p.locator('.picker-menu .menu-item', { hasText: 'Karl Kunde' }).count(), 0);
  await p.keyboard.press('Escape');
  // users cannot add free addresses
  await dlg.locator('[data-add-participant]').click();
  await p.keyboard.type('fremd@example.com');
  await p.locator('.picker-menu').waitFor();
  assert.equal(await p.locator('.picker-menu .menu-item', { hasText: 'fremd@example.com' }).count(), 0);
  await p.keyboard.press('Escape');
  await dlg.getByRole('button', { name: 'Entfernen: Otto Ost' }).click();
  assert.match(await dlg.locator('[data-create-participants]').textContent(), /Lisa Lager/);
  assert.doesNotMatch(await dlg.locator('[data-create-participants]').textContent(), /Otto Ost/);
  await dlg.locator('input[required]').first().fill('Beamer geht nicht');
  await p.locator('.modal .btn-primary[form="create-form"]').click();
  await p.waitForURL(/\/browse\/[A-Z]+-\d+/);
  const key = p.url().split('/').pop();
  assert.deepEqual(await participants(key), ['Lisa Lager']);
  assert.deepEqual(errors, []);
  await p.context().close();
});

test('Desktop: an agent adds an email address', { skip }, async () => {
  const { p, errors } = await page('anna');
  await p.goto(`${S.base}/my`);
  await p.locator('.topbar-create').click();
  const dlg = p.locator('.modal');
  await dlg.locator('[data-add-participant]').click();
  await p.keyboard.type('partner@example.com');
  await p.locator('.picker-menu .menu-item', { hasText: 'partner@example.com' }).click();
  assert.match(await dlg.locator('[data-create-participants]').textContent(), /partner@example\.com/);
  await dlg.locator('input[required]').first().fill('Zugang Dienstleister');
  await p.locator('.modal .btn-primary[form="create-form"]').click();
  await p.waitForURL(/\/browse\/[A-Z]+-\d+/);
  const key = p.url().split('/').pop();
  assert.deepEqual(await participants(key), ['partner@example.com']);
  assert.deepEqual(errors, []);
  await p.context().close();
});

test('Phone: participants picked in a sheet go along with the new ticket', { skip }, async () => {
  const { p, errors } = await page('karl', true);
  await p.goto(`${S.base}/m/new/report`);
  await p.locator('[data-new-participants]').tap();
  await p.locator('.m-sheet-search-input').fill('lisa');
  await p.locator('.m-person-hit', { hasText: 'Lisa Lager' }).tap();
  await p.locator('.m-people-current .m-person-row', { hasText: 'Lisa Lager' }).waitFor();
  await p.locator('.m-sheet [aria-label="Schließen"], .m-sheet-close').first().tap();
  await p.waitForFunction(() => document.querySelector('[data-new-participants]')?.textContent.includes('Lisa Lager'));
  await p.fill('input[name=title]', 'Drucker im Flur');
  await p.locator('.m-foot .m-btn-primary').tap();
  await p.waitForURL(/\/m\/t\/[A-Z]+-\d+/);
  const key = decodeURIComponent(p.url().split('/').pop());
  assert.deepEqual(await participants(key), ['Lisa Lager']);
  assert.deepEqual(errors, []);
  await p.context().close();
});
