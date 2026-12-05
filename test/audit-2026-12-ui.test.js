// Audit 2026-12, user interface / formatted text: a heading line with a Unicode line separator
// (U+2028/U+2029) must not put the server's Markdown parser (src/markdown.js, used for every
// notification mail of a formatted comment) into an endless loop that freezes the whole server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';

const MD = new URL('../src/markdown.js', import.meta.url).href;

// Runs the renderer in a worker so a hang fails the test instead of blocking the test process
function renderWithTimeout(fn, text, ms = 3000) {
  return new Promise((resolve) => {
    const w = new Worker(`const { parentPort, workerData } = require('node:worker_threads');
      import(workerData.md).then((m) => parentPort.postMessage({ out: m[workerData.fn](workerData.text) }));`,
    { eval: true, workerData: { md: MD, fn, text }, resourceLimits: { maxOldGenerationSizeMb: 256 } });
    const timer = setTimeout(() => { w.terminate(); resolve({ hung: true }); }, ms);
    w.on('message', (m) => { clearTimeout(timer); w.terminate(); resolve(m); });
    w.on('error', (e) => { clearTimeout(timer); resolve({ error: e.message }); });
  });
}

for (const sep of [' ', ' ']) {
  const name = sep === ' ' ? 'U+2028' : 'U+2029';
  test(`mail HTML of a formatted comment with a heading containing ${name} finishes`, async () => {
    const r = await renderWithTimeout('mdToHtml', `# Drucker${sep}PC-0001\n\nText`);
    assert.ok(!r.hung && !r.error, `renderer hung or crashed: ${JSON.stringify(r)}`);
    assert.match(r.out, /Drucker/);
    assert.match(r.out, /Text/);
  });
  test(`mail text of a formatted comment with a heading containing ${name} finishes`, async () => {
    const r = await renderWithTimeout('mdToText', `# Drucker${sep}PC-0001\n\nText`);
    assert.ok(!r.hung && !r.error, `renderer hung or crashed: ${JSON.stringify(r)}`);
    assert.match(r.out, /PC-0001/);
  });
}
