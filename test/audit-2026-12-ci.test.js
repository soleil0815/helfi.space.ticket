// Audit 2026-12 (supply chain / CI): the time limits of vuln-grace.jq must not be extended by the issue text
// or by exception lines that are far in the future when they are merged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const scripts = path.join(root, '.github/scripts');
const SHELL = fs.existsSync('/bin/dash') ? '/bin/dash' : 'sh';
const skip = spawnSync('jq', ['--version']).status !== 0 && 'jq missing';
const TODAY = '2026-11-26';

function tmp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-grace12-'));
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${path.join(root, 'test/fixtures/fake-gh.mjs')}" "$@"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'exc.tsv'), '# none\n');
  return dir;
}
const vuln = (id, pkg, sev) => ({ VulnerabilityID: id, PkgName: pkg, Severity: sev, InstalledVersion: '1.0', FixedVersion: '1.1', PublishedDate: '2026-10-01T00:00:00Z' });
function report(dir, name, vulns) {
  const f = path.join(dir, name);
  fs.writeFileSync(f, JSON.stringify({ Results: [{ Target: 'helfi (alpine 3.22)', Vulnerabilities: vulns }] }));
  return f;
}
function sh(dir, script, argv, env = {}) {
  return spawnSync(SHELL, [path.join(scripts, script), ...argv], {
    cwd: dir, encoding: 'utf8',
    env: { ...process.env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}`, FAKE_GH_DIR: dir, GH_TOKEN: 'x', GITHUB_REPOSITORY: 'firma/helfi', VULN_TODAY: TODAY, VULN_EXCEPTIONS: path.join(dir, 'exc.tsv'), VULN_RETRY_DELAY: '0', ...env },
  });
}
const stateBody = (lines) => `table\n\n<!-- vuln-grace-state\n${lines.map((l) => l.join('\t')).join('\n')}\n-->`;

test('trivy-check.sh: a first-seen date in the future (edited issue text) never extends the time limit', { skip }, () => {
  const dir = tmp();
  const rep = report(dir, 'a.json', [vuln('CVE-C', 'node', 'CRITICAL')]);
  const st = path.join(dir, 'state.tsv');
  fs.writeFileSync(st, 'CVE-C\tnode\t2099-01-01\t2026-11-26\tCRITICAL\t1.1\n');
  const r = sh(dir, 'trivy-check.sh', [rep, st]);
  assert.equal(r.status, 1, r.stdout);
  assert.doesNotMatch(r.stdout, /allowed until 2099/);
});

test('vuln-grace.sh update: a future first-seen date in the issue is not carried forward', { skip }, () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ issues: [{ number: 1, title: 't', state: 'open', labels: ['vuln-grace'], user: { login: 'github-actions[bot]' }, body: stateBody([['CVE-C', 'node', '2099-01-01', '2026-11-25', 'CRITICAL', '1.1']]) }], releases: [], labels: ['vuln-grace'], failed: {} }));
  const r = sh(dir, 'vuln-grace.sh', ['update', 'state.tsv', report(dir, 'a.json', [vuln('CVE-C', 'node', 'CRITICAL')])]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'state.tsv'), 'utf8'), /2099-01-01/);
});

test('vuln-grace.sh: only the issue written by the workflow counts, not a newer labelled issue of someone else', { skip }, () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify({ issues: [
    { number: 1, title: 't', state: 'open', labels: ['vuln-grace'], user: { login: 'github-actions[bot]' }, body: stateBody([['CVE-C', 'node', '2026-11-01', '2026-11-25', 'CRITICAL', '1.1']]) },
    { number: 2, title: 'question', state: 'open', labels: ['vuln-grace'], user: { login: 'outsider' }, body: stateBody([['CVE-C', 'node', '2026-11-25', '2026-11-25', 'CRITICAL', '1.1']]) },
  ], releases: [], labels: ['vuln-grace'], failed: {} }));
  const r = sh(dir, 'vuln-grace.sh', ['read', 'state.tsv']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(fs.readFileSync(path.join(dir, 'state.tsv'), 'utf8'), /^CVE-C\tnode\t2026-11-01\t/m);
  const c = sh(dir, 'trivy-check.sh', [report(dir, 'a.json', [vuln('CVE-C', 'node', 'CRITICAL')]), 'state.tsv']);
  assert.equal(c.status, 1, 'CVE-C was first seen 25 days ago');
});

test('trivy-check.sh: an exception line more than 30 days ahead blocks (it must not become valid later by itself)', { skip }, () => {
  const dir = tmp();
  // Two lines merged on 2026-11-26: the second one is "not accepted" today but becomes valid on 2026-12-22
  // and so extends the exception to 51 days – chained lines would allow any finding indefinitely.
  fs.writeFileSync(path.join(dir, 'exc.tsv'), 'CVE-C\tnode\t2026-12-21\tfirst month\nCVE-C\tnode\t2027-01-20\tsecond month\n');
  const rep = report(dir, 'a.json', [vuln('CVE-C', 'node', 'CRITICAL')]);
  const st = path.join(dir, 'state.tsv');
  fs.writeFileSync(st, 'CVE-C\tnode\t2026-11-26\t2026-11-26\tCRITICAL\t1.1\n');
  const r = sh(dir, 'trivy-check.sh', [rep, st]);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /more than 30 days ahead/);
});
