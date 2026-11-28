// The DOM's replaceChildren/append/prepend/before/after/replaceWith turn null into the text "null"
// (seen on the phone's "Me" page for non-admins). Parts that may be left out (cond ? x : null) belong
// in h() or mount(), which skip them. This test finds such calls in the whole front end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? jsFiles(p) : (e.name.endsWith('.js') ? [p] : []);
  });
}

/** Arguments of each DOM insert call; only what is on the top level of the argument list */
function suspicious(src) {
  const out = [];
  const re = /\.(replaceChildren|append|prepend|before|after|replaceWith)\(/g;
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length; let depth = 1; let quote = null; let top = '';
    for (; i < src.length && depth; i++) {
      const c = src[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
      if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
      if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) { depth--; if (depth === 1) top += ' '; }
      else if (depth === 1) top += c;
    }
    if (/[?:]\s*null\b|&&/.test(top)) out.push(`${src.slice(0, m.index).split('\n').length} .${m[1]}()`);
  }
  return out;
}

test('No DOM insert call gets a part that may be null (it would show "null")', () => {
  const found = [];
  for (const f of [...jsFiles('public/js'), ...jsFiles('public/m/js')]) {
    for (const hit of suspicious(fs.readFileSync(f, 'utf8'))) found.push(`${f}:${hit}`);
  }
  assert.deepEqual(found, [], 'use h() or mount() for parts that can be left out');
});

test('The check itself finds the pattern', () => {
  assert.equal(suspicious("page.body.replaceChildren(\n  a,\n  admin ? h('div', x) : null);").length, 1);
  assert.equal(suspicious("el.append(ok && h('b'))").length, 1);
  assert.equal(suspicious("mount(page.body, admin ? x : null); el.append(h('p', a ? b : null))").length, 0);
});
