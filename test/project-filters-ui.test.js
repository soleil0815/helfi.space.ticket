// Project filters in the browser: the lead chooses "All agents of <project>" when saving; the filter
// appears in the sidebar of the project's agents only with that project selected; the manage dialog
// shows a group per project (read-only for other agents).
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

let S; let browser; let HR;
before(async () => {
  if (!chromium) return;
  S = await startServer('projectfiltersui');
  await S.user('anna', 'agent');
  await S.user('lena', 'agent');
  const karl = await S.user('karl', 'user');
  HR = (await S.admin('POST', '/api/projects', { key: 'HR', name: 'Personal' })).body.project;
  await S.admin('PUT', `/api/projects/${HR.id}/agents`, { lead: { userId: S.db.prepare("SELECT id FROM users WHERE username='lena'").get().id } });
  await karl('POST', '/api/tickets', { projectId: HR.id, title: 'Urlaubsantrag', priority: 'high' });
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await S?.stop(); });

async function page(username, project, mobile = false) {
  const c = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1360, height: 1000 },
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    extraHTTPHeaders: { 'X-Helfi-Request': '1' },
  });
  // the project of the sidebar (as chosen with the switcher)
  if (project) await c.addInitScript((k) => { localStorage.setItem('helfi.project', k); }, project);
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  assert.equal((await p.request.post(`${S.base}/api/auth/login`, { data: { username, password: 'Sehrgeheim123' } })).status(), 200);
  await p.request.patch(`${S.base}/api/me`, { data: { language: 'de' } });
  return { p, errors };
}

test('The lead saves a filter for the project', { skip }, async () => {
  const { p, errors } = await page('lena', 'HR');
  await p.goto(`${S.base}/issues?project=HR&priority=high`);
  await p.click('.save-filter-btn');
  await p.fill('#save-filter-form input', 'Dringend');
  const options = await p.locator('[data-filter-scope] option').allTextContents();
  assert.deepEqual(options, ['Nur ich', 'Alle Bearbeiter von Personal'], 'no "all agents" for a lead');
  await p.selectOption('[data-filter-scope]', { label: 'Alle Bearbeiter von Personal' });
  assert.match(await p.textContent('#save-filter-form'), /Leitung, Vertretung und Admins/);
  await p.click('.modal .btn-primary');
  await p.waitForSelector('.saved-filter[data-filter-kind="project"] >> text=Dringend');
  assert.equal(await p.locator('.saved-filter[data-filter-kind="project"] .saved-shared').count(), 1, 'marked as shared');
  assert.deepEqual(errors, []);
});

test('Other agents: only with the project selected, read-only in the manage dialog', { skip }, async () => {
  const it = await page('anna', 'IT');
  await it.p.goto(`${S.base}/issues`);
  await it.p.waitForSelector('.sidebar');
  await it.p.waitForTimeout(300);
  assert.equal(await it.p.locator('.saved-filter >> text=Dringend').count(), 0, 'not in the sidebar of IT');

  const hr = await page('anna', 'HR');
  await hr.p.goto(`${S.base}/issues`);
  await hr.p.waitForSelector('.saved-filter >> text=Dringend');
  await hr.p.waitForFunction(() => [...document.querySelectorAll('.saved-filter')].some((a) => a.textContent.includes('Dringend') && a.querySelector('.nav-count').textContent === '1'));
  await hr.p.click('.saved-head .btn-icon');
  await hr.p.waitForSelector(`[data-filter-group="p${HR.id}"]`);
  assert.match(await hr.p.textContent(`[data-filter-group="p${HR.id}"]`), /Für Projekt Personal.*Dringend.*von der Projektleitung geteilt/s);
  assert.equal(await hr.p.locator(`[data-filter-group="p${HR.id}"] input`).count(), 0, 'no renaming for her');
  assert.deepEqual([...it.errors, ...hr.errors], []);
});

test('Phone: the project filter as a chip', { skip }, async () => {
  const { p, errors } = await page('anna', null, true);
  await p.goto(`${S.base}/m/tickets`);
  await p.waitForSelector('.m-chip >> text=Dringend');
  await p.tap('.m-chip >> text=Dringend');
  await p.waitForURL(/project=HR/);
  await p.waitForSelector('text=Urlaubsantrag');
  assert.deepEqual(errors, []);
});
