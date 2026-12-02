// Editing a comment and copying code blocks in the browser (desktop and phone).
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

let S; let browser; let key; let karl;
const CODE = 'Get-Service | Where-Object Status -eq Running\nRestart-Service -Name Spooler -Force';
before(async () => {
  S = await startServer('ceditui');
  karl = await S.user('karl', 'user');
  key = (await karl('POST', '/api/tickets', { projectId: 1, title: 'Drucker hängt', description: 'Seit heute' })).body.ticket.key;
  if (chromium) browser = await chromium.launch();
});
after(async () => { await browser?.close(); await S?.stop(); });

async function page(username, mobile = false) {
  const c = await browser.newContext({ viewport: mobile ? { width: 390, height: 780 } : { width: 1360, height: 1000 }, ...(mobile ? { isMobile: true, hasTouch: true } : {}), extraHTTPHeaders: { 'X-Helfi-Request': '1' } });
  await c.grantPermissions(['clipboard-write'], { origin: S.base });
  const p = await c.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => { errors.push(`native dialog: ${d.message()}`); d.dismiss(); });
  assert.equal((await p.request.post(`${S.base}/api/auth/login`, { data: { username, password: 'Sehrgeheim123' } })).status(), 200);
  await p.request.patch(`${S.base}/api/me`, { data: { language: 'de' } });
  return { p, errors };
}

test('Desktop: the author edits a comment in place; "edited" shows, the draft reply stays', { skip }, async () => {
  const c = (await karl('POST', `/api/tickets/${key}/comments`, { body: 'Der Drucker im 2. Stock', format: 'md' })).body.comment;
  const other = (await S.admin('POST', `/api/tickets/${key}/comments`, { body: 'Antwort vom Support' })).body.comment;
  const { p, errors } = await page('karl');
  await p.goto(`${S.base}/browse/${key}`);
  await p.waitForSelector(`[data-comment="${c.id}"]`);
  assert.equal(await p.$(`[data-comment="${other.id}"] [data-comment-edit]`), null, 'no pencil on someone else\'s comment');
  const reply = p.locator('.composer .kb-editable');
  await reply.click();
  await p.keyboard.type('Mein Entwurf');
  await p.locator(`[data-comment="${c.id}"] [data-comment-edit]`).click({ force: true });
  const ed = p.locator(`[data-comment="${c.id}"] [data-comment-editor] .kb-editable`);
  await ed.waitFor();
  assert.match(await p.textContent(`[data-comment="${c.id}"] [data-comment-editor]`), /keine neue E-Mail/);
  // Escape brings the old view back without saving
  await ed.click();
  await p.keyboard.press('Escape');
  await p.waitForSelector(`[data-comment="${c.id}"] [data-comment-editor]`, { state: 'detached' });
  assert.equal(S.db.prepare('SELECT edited_at FROM comments WHERE id=?').get(c.id).edited_at, null);
  // now for real
  await p.locator(`[data-comment="${c.id}"] [data-comment-edit]`).click({ force: true });
  await ed.click();
  await p.keyboard.press('End');
  await p.keyboard.type(' ist wieder frei');
  await p.click(`[data-comment="${c.id}"] [data-comment-editor] .btn-primary`);
  await p.waitForSelector(`[data-comment="${c.id}"] [data-comment-edited]`);
  assert.match(await p.textContent(`[data-comment="${c.id}"]`), /Der Drucker im 2\. Stock ist wieder frei/);
  assert.match(await p.textContent(`[data-comment="${c.id}"] [data-comment-edited]`), /bearbeitet/);
  assert.equal(S.db.prepare('SELECT body FROM comments WHERE id=?').get(c.id).body, 'Der Drucker im 2. Stock ist wieder frei');
  assert.match(await reply.textContent(), /Mein Entwurf/, 'the reply being written stays');
  // after reloading the marker is still there
  await p.reload();
  await p.waitForSelector(`[data-comment="${c.id}"] [data-comment-edited]`);
  assert.deepEqual(errors, []);
  await p.context().close();
});

test('Desktop: a code block shows a copy button that copies exactly its text', { skip }, async () => {
  const c = (await S.admin('POST', `/api/tickets/${key}/comments`, { body: `Bitte so ausführen:\n\n\`\`\`\n${CODE}\n\`\`\`\n\nDanach melden.`, format: 'md' })).body.comment;
  const { p, errors } = await page('karl');
  // Reading the clipboard is switched off by the app (Permissions-Policy) – watch what is written instead
  await p.addInitScript(() => {
    window.__copied = null;
    const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (text) => { window.__copied = text; return orig(text); };
  });
  await p.goto(`${S.base}/browse/${key}`);
  const btn = p.locator(`[data-comment="${c.id}"] .code-box [data-code-copy]`);
  await btn.waitFor();
  assert.equal(await btn.getAttribute('aria-label'), 'Code kopieren');
  await btn.click();
  await p.waitForSelector(`[data-comment="${c.id}"] .code-copy.done`);
  assert.equal(await p.evaluate(() => window.__copied), CODE);
  assert.equal(await btn.getAttribute('aria-label'), 'Kopiert');
  // The editor of a reply keeps the bare block (no button inside what is being written)
  const reply = p.locator('.composer .kb-editable');
  await reply.click();
  await p.keyboard.type('```');
  await p.keyboard.press('Enter');
  assert.equal(await p.$('.composer .code-copy'), null);
  assert.deepEqual(errors, []);
  await p.context().close();
});

test('Desktop: without the clipboard API (no HTTPS) copying falls back to the browser', { skip }, async () => {
  const c = (await S.admin('POST', `/api/tickets/${key}/comments`, { body: '```\nipconfig /all\n```', format: 'md' })).body.comment;
  const { p, errors } = await page('karl');
  await p.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const orig = document.execCommand.bind(document);
    window.__copied = null;
    document.execCommand = (cmd, ...rest) => { if (cmd === 'copy') { window.__copied = document.getSelection().toString() || document.activeElement?.value?.slice(document.activeElement.selectionStart, document.activeElement.selectionEnd); return true; } return orig(cmd, ...rest); };
  });
  await p.goto(`${S.base}/browse/${key}`);
  await p.click(`[data-comment="${c.id}"] [data-code-copy]`);
  await p.waitForSelector(`[data-comment="${c.id}"] .code-copy.done`);
  assert.equal(await p.evaluate(() => window.__copied), 'ipconfig /all');
  assert.equal(await p.$('textarea[aria-hidden="true"]'), null, 'the helper field is gone again');
  assert.deepEqual(errors, []);
  await p.context().close();
});

test('Phone: the author edits a message in a sheet', { skip }, async () => {
  const c = (await S.admin('POST', `/api/tickets/${key}/comments`, { body: 'Bitte Neustart', format: 'md' })).body.comment;
  const { p, errors } = await page('admin', true);
  await p.goto(`${S.base}/m/t/${key}`);
  await p.waitForSelector(`.m-msg[data-id="${c.id}"] [data-comment-edit]`);
  await p.click(`.m-msg[data-id="${c.id}"] [data-comment-edit]`);
  await p.waitForSelector('.m-sheet >> text=Kommentar bearbeiten');
  await p.click('.m-sheet .kb-editable');
  await p.keyboard.press('End');
  await p.keyboard.type(' heute Abend');
  await p.click('.m-sheet-foot .m-btn-primary');
  await p.waitForSelector(`.m-msg[data-id="${c.id}"] [data-comment-edited]`);
  assert.match(await p.textContent(`.m-msg[data-id="${c.id}"]`), /Bitte Neustart heute Abend/);
  assert.equal(S.db.prepare('SELECT body FROM comments WHERE id=?').get(c.id).body, 'Bitte Neustart heute Abend');
  // a code block in a message has the copy button on the phone too
  const k = (await S.admin('POST', `/api/tickets/${key}/comments`, { body: '```\nnslookup intranet.firma.local\n```', format: 'md' })).body.comment;
  await p.reload();
  await p.waitForSelector(`.m-msg[data-id="${k.id}"] [data-code-copy]`);
  assert.deepEqual(errors, []);
  await p.context().close();
});
