// Tests: daily scan of the published image → issue (open / update / close), slim image (Dockerfile)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(root, '.github/scripts/scan-issue.sh');

/** Runs the script with a fake "gh" that logs its calls; openIssue = number of an open issue or '' */
function run(reports, openIssue) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-scan-'));
  const log = path.join(dir, 'calls.log');
  fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/sh
printf '%s\\n' "$*" >> "${log}"
case "$*" in
  *"issues?state=open"*) printf '%s\\n' "${openIssue}" ;;
  *"-X POST repos/o/r/issues -f"*) echo 7 ;;
esac
`, { mode: 0o755 });
  const files = reports.map((r, i) => { const f = path.join(dir, `r${i}.json`); fs.writeFileSync(f, JSON.stringify(r)); return f; });
  const out = execFileSync('sh', [script, ...files], {
    env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_REPOSITORY: 'o/r', GITHUB_SERVER_URL: 'https://github.com', GITHUB_RUN_ID: '1' },
    encoding: 'utf8',
  });
  const calls = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '';
  fs.rmSync(dir, { recursive: true, force: true });
  return { out, calls };
}
const vuln = (id, pkg) => ({ VulnerabilityID: id, PkgName: pkg, InstalledVersion: '1.0', FixedVersion: '1.1', Severity: 'HIGH' });
const report = (...v) => ({ Results: [{ Target: 'alpine', Vulnerabilities: v }] });

let hasJq = true;
try { execFileSync('jq', ['--version']); } catch { hasJq = false; }

test('Scan: findings open an issue (deduplicated across architectures)', { skip: !hasJq && 'jq missing' }, () => {
  const { out, calls } = run([report(vuln('CVE-1', 'openssl')), report(vuln('CVE-1', 'openssl'), vuln('CVE-2', 'busybox'))], '');
  assert.match(out, /Opened issue #7 \(2 findings\)/);
  assert.match(calls, /-X POST repos\/o\/r\/issues -f title=Published image/);
  assert.match(calls, /labels\[\]=image-scan/);
  assert.match(calls, /CVE-2 \| busybox/);
});

test('Scan: an open issue is updated instead of opening a second one', { skip: !hasJq && 'jq missing' }, () => {
  const { out, calls } = run([report(vuln('CVE-3', 'node'))], '12');
  assert.match(out, /Updated issue #12 \(1 findings\)/);
  assert.match(calls, /-X PATCH repos\/o\/r\/issues\/12 -f body=/);
  assert.doesNotMatch(calls, /-X POST repos\/o\/r\/issues -f title/);
});

test('Scan: clean image closes the open issue, nothing to do otherwise', { skip: !hasJq && 'jq missing' }, () => {
  let r = run([report(), { Results: [] }], '12');
  assert.match(r.out, /Closed issue #12/);
  assert.match(r.calls, /issues\/12 -f state=closed/);
  r = run([report()], '');
  assert.doesNotMatch(r.calls, /-X (POST|PATCH)/);
});

test('Scan workflow: daily, only reads the repo, writes issues, pinned actions', () => {
  const yml = fs.readFileSync(path.join(root, '.github/workflows/image-scan.yml'), 'utf8');
  assert.match(yml, /schedule:\n\s+- cron:/);
  assert.match(yml, /issues: write/);
  assert.doesNotMatch(yml, /contents: write|packages: write/, 'publishes nothing');
  for (const u of yml.match(/uses: \S+/g)) assert.match(u, /@[0-9a-f]{40}$/, u);
  assert.match(yml, /trivy-scan\.sh "\$IMAGE:latest" trivy-arm64\.json linux\/arm64/);
});

test('Scan workflow: a fixable finding starts the security update (owner 2026-12-10), from its own small job', () => {
  const yml = fs.readFileSync(path.join(root, '.github/workflows/image-scan.yml'), 'utf8');
  const i = yml.indexOf('\n  start-security-update:\n');
  assert.ok(i > 0, 'job start-security-update');
  const scan = yml.slice(yml.indexOf('\n  scan:\n'), i);
  const start = yml.slice(i);
  assert.match(scan, /fixable: \$\{\{ steps\.fixable\.outputs\.fixable \}\}/);
  assert.match(scan, /jq -s '\[\.\[\] \| \.Results\[\]\? \| \.Vulnerabilities\[\]\?\] \| length' trivy-amd64\.json trivy-arm64\.json/);
  assert.doesNotMatch(scan, /\n {6}actions: write/, 'the scanner cannot start workflows');
  assert.match(start, /if: needs\.scan\.outputs\.fixable == 'true' && github\.event_name == 'schedule' && github\.ref == 'refs\/heads\/main'/);
  assert.match(start, /permissions:\n {6}actions: write\n {4}steps:/, 'only actions: write');
  assert.match(start, /actions\/workflows\/security-update\.yml\/dispatches" -f ref=main/);
  assert.doesNotMatch(start, /checkout|trivy|docker/, 'no foreign code or data in the job that can start workflows');
});

test('Scan workflow: the fixable check counts both reports (jq)', { skip: !hasJq && 'jq missing' }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-fix-'));
  const count = (a, b) => {
    fs.writeFileSync(path.join(dir, 'a.json'), JSON.stringify(a));
    fs.writeFileSync(path.join(dir, 'b.json'), JSON.stringify(b));
    return execFileSync('jq', ['-s', '[.[] | .Results[]? | .Vulnerabilities[]?] | length', path.join(dir, 'a.json'), path.join(dir, 'b.json')], { encoding: 'utf8' }).trim();
  };
  assert.equal(count(report(), { Results: [] }), '0');
  assert.equal(count(report(), report(vuln('CVE-9', 'musl'))), '1');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('Dockerfile: yarn removed, node_modules pruned and the driver checked', () => {
  const df = fs.readFileSync(path.join(root, 'Dockerfile'), 'utf8');
  assert.match(df, /\/opt\/yarn-v\* \/usr\/local\/bin\/yarn \/usr\/local\/bin\/yarnpkg/);
  assert.match(df, /prune-modules\.sh \/app\/node_modules/);
  assert.match(df, /sqlite_version\(\)/);
  const smoke = fs.readFileSync(path.join(root, '.github/scripts/smoke-test.sh'), 'utf8');
  assert.match(smoke, /left in the image/);
});

test('Trivy without a GitHub Action (trivy-action/setup-trivy compromised, CVE-2026-33634): fixed version, SHA-256 checked', () => {
  const dir = path.join(root, '.github/workflows');
  for (const f of fs.readdirSync(dir)) {
    const yml = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(yml, /aquasecurity\//, f);
    for (const scan of yml.match(/trivy-scan\.sh [^\n]+/g) || []) {
      const before = yml.slice(0, yml.indexOf(scan));
      assert.match(before, /install-trivy\.sh "\$RUNNER_TEMP\/trivy"/, `${f}: install before scan`);
    }
    assert.doesNotMatch(yml, /run: [^\n]*\$\{\{[^\n]*trivy-scan/, `${f}: no expressions in the scan command`);
  }
  const inst = fs.readFileSync(path.join(root, '.github/scripts/install-trivy.sh'), 'utf8');
  const v = /TRIVY_VERSION="(\d+\.\d+\.\d+)"/.exec(inst)[1];
  assert.match(inst, /TRIVY_SHA256="[0-9a-f]{64}" # trivy_(\d+\.\d+\.\d+)_Linux-64bit\.tar\.gz/);
  assert.equal(/# trivy_(\d+\.\d+\.\d+)_Linux-64bit/.exec(inst)[1], v, 'checksum belongs to the version');
  assert.match(inst, /sha256sum -c/);
  assert.ok(inst.indexOf('sha256sum -c') < inst.indexOf('tar -xzf'), 'checked before unpacking');
});
