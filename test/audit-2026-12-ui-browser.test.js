// Audit 2026-12, user interface: a formatted comment written by a customer must not freeze the
// browser of the agent who opens the ticket. Link and image patterns in public/js/kbdoc.js were
// unbounded: a comment of many "[" or "![" took seconds per render (quadratic backtracking).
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

let S; let browser; let key;
before(async () => {
  S = await startServer('audit12ui');
  await S.user('anna', 'agent');
  const karl = await S.user('karl', 'user');
  key = (await karl('POST', '/api/tickets', { projectId: 1, type: 'task', title: 'Drucker PC-0001', description: '' })).body.ticket.key;
  for (const body of ['['.repeat(99000), '!['.repeat(49000), '[a]('.repeat(24000)]) {
    const r = await karl('POST', `/api/tickets/${key}/comments`, { body, format: 'md', internal: false });
    assert.ok(r.status < 300, `comment saved (${r.status})`);
  }
  if (chromium) browser = await chromium.launch();
});
after(async () => { await browser?.close(); await S?.stop(); });

test('a customer comment full of link or image openers renders quickly in the agent browser', { skip, timeout: 180000 }, async () => {
  const c = await browser.newContext({ extraHTTPHeaders: { 'X-Helfi-Request': '1' } });
  const p = await c.newPage();
  assert.equal((await p.request.post(`${S.base}/api/auth/login`, { data: { username: 'anna', password: 'Sehrgeheim123' } })).status(), 200);
  await p.goto(`${S.base}/`);
  await p.waitForSelector('.sidebar');
  const times = await p.evaluate(async (k) => {
    const { commentView } = await import('/js/commentfield.js');
    const { ticket } = await (await fetch(`/api/tickets/${k}`)).json();
    const res = await (await fetch(`/api/tickets/${k}/comments`)).json().catch(() => null);
    const list = (ticket.comments || res?.comments || []).filter((x) => x.format === 'md');
    return list.map((x) => { const t0 = performance.now(); const el = commentView(x); return { ms: Math.round(performance.now() - t0), len: el.textContent.length }; });
  }, key);
  await c.close();
  assert.equal(times.length, 3, JSON.stringify(times));
  for (const x of times) {
    assert.ok(x.len > 90000, 'the text is shown');
    assert.ok(x.ms < 1500, `render took ${x.ms} ms: ${JSON.stringify(times)}`);
  }
});
