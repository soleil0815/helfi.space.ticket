// Audit 2026-12, operations: update.sh --cleanup and the kept .env copy, helfi-admin reset and passkeys,
// update check with security update versions (1.2.0-s1).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Readable, Writable } from 'node:stream';
import { startServer } from './helpers/server.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHELL = process.env.HELFI_TEST_SHELL || (fs.existsSync('/usr/bin/dash') ? '/usr/bin/dash' : '/bin/sh');
const BASE_PATH = process.env.HELFI_TEST_PATH || '/usr/bin:/bin';

const S = await startServer('audit-2026-12-ops');
const { main } = await import('../src/cli.js');
const { paths } = await import('../src/config.js');
const U = await import('../src/update-check.js');
after(() => S.stop());

// --- 1: update.sh --cleanup must not delete the only complete copy of .env -------------------------

test('update.sh --cleanup keeps a .env.tmp copy that differs from .env (complete copy after a failed write)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-a12-'));
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  fs.copyFileSync(path.join(root, 'test/fixtures/fake-docker.sh'), path.join(bin, 'docker'));
  fs.chmodSync(path.join(bin, 'docker'), 0o755);
  fs.copyFileSync(path.join(root, 'update.sh'), path.join(dir, 'update.sh'));
  fs.copyFileSync(path.join(root, 'docker-compose.yml'), path.join(dir, 'docker-compose.yml'));
  fs.mkdirSync(path.join(dir, 'data'));
  // env_set: "cat tmp > .env" failed (disk full) – .env is truncated, update.sh told the admin to copy
  // .env.tmp.<pid> back. Some time later the admin frees space with --cleanup.
  fs.writeFileSync(path.join(dir, '.env'), 'HELFI_BASE_URL=https://helfi.firma.local\n');
  const kept = path.join(dir, '.env.tmp.4711');
  fs.writeFileSync(kept, 'HELFI_BASE_URL=https://helfi.firma.local\nHELFI_SECRET=0123456789abcdef0123456789abcdef\nHELFI_VERSION=1.2.0\n', { mode: 0o600 });
  const t = new Date(Date.now() - 2 * 3600 * 1000);
  fs.utimesSync(kept, t, t);
  // A leftover identical to .env is still redundant and may go
  const same = path.join(dir, '.env.tmp.4712');
  fs.copyFileSync(path.join(dir, '.env'), same);
  fs.utimesSync(same, t, t);
  const r = spawnSync(SHELL, [path.join(dir, 'update.sh'), '--cleanup', '-y'], {
    cwd: dir, encoding: 'utf8', input: '',
    env: { PATH: `${bin}:${BASE_PATH}`, FAKE_LOG: path.join(dir, 'docker.log'), FAKE_DIR: dir, LANG: 'C' },
  });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(fs.existsSync(kept), 'the only complete copy of .env (with HELFI_SECRET) must not be deleted');
  assert.ok(!fs.existsSync(same), 'a copy identical to .env is removed');
  fs.rmSync(dir, { recursive: true, force: true });
});

// --- 2: helfi-admin reset without --keep-2fa must also remove passkeys --------------------------------

async function cli(args, input = '') {
  let out = ''; let err = '';
  const sink = (fn) => new Writable({ write(c, _e, cb) { fn(String(c)); cb(); } });
  const code = await main(args, { stdin: Readable.from(input ? [input] : []), stdout: sink((s) => { out += s; }), stderr: sink((s) => { err += s; }) },
    { dbFile: paths.db, baseUrl: 'https://helfi.firma.local' });
  return { code, out, err };
}

test('helfi-admin reset without --keep-2fa removes the passkeys of the admin, --keep-2fa keeps them', async () => {
  S.db.prepare("INSERT INTO users(username,display_name,email,role,source,password_hash) VALUES('pkadmin','PK Admin','pkadmin@firma.local','admin','local','x')").run();
  const uid = S.db.prepare("SELECT id FROM users WHERE username='pkadmin'").get().id;
  const ins = S.db.prepare("INSERT INTO user_passkeys(user_id,credential_id,public_key,created_at) VALUES(?,?,?,?)");
  ins.run(uid, 'cred-lost-phone', Buffer.from('pk'), Date.now());
  let r = await cli(['reset', 'pkadmin', '--keep-2fa', '--password-stdin'], 'Notfall-Kennwort-2026\n');
  assert.equal(r.code, 0, r.err);
  assert.equal(S.db.prepare('SELECT COUNT(*) n FROM user_passkeys WHERE user_id=?').get(uid).n, 1, '--keep-2fa keeps the passkey');
  r = await cli(['reset', 'pkadmin', '--password-stdin'], 'Notfall-Kennwort-2027\n');
  assert.equal(r.code, 0, r.err);
  // Otherwise the lost/stolen passkey still signs in, and the 2FA step refuses enrolling an app (err.mfaUsePasskey)
  assert.equal(S.db.prepare('SELECT COUNT(*) n FROM user_passkeys WHERE user_id=?').get(uid).n, 0, 'passkeys removed with the second factor');
});

// --- 3: update check must understand security update versions (1.2.0-s1) ----------------------------

function store(init = {}) {
  const m = { 'update.check': true, 'update.skip': '', ...init };
  return { get: (k) => m[k], set: (k, v) => { m[k] = v; } };
}
const fakeFetch = (tag) => async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ tag_name: tag }) });

test('Update check: an installation on a security update (1.2.0-s1) still sees newer versions', async () => {
  const u = U.createUpdateCheck({ settings: store(), version: '1.36.0-s1', url: 'https://x.example/latest', fetchImpl: fakeFetch('v1.37.0'), env: { HELFI_VERSION: '1.36.0-s1' } });
  await u.check();
  const a = u.available();
  assert.ok(a, 'notice for 1.37.0');
  assert.equal(a.version, '1.37.0');
  assert.equal(a.pinned, '1.36.0-s1', 'the pinned security update version is recognised');
});

test('Update check: a security update marked latest on GitHub (v1.36.0-s1) is understood and offered', async () => {
  const u = U.createUpdateCheck({ settings: store(), version: '1.36.0', url: 'https://x.example/latest', fetchImpl: fakeFetch('v1.36.0-s1'), env: {} });
  await u.check();
  assert.equal(u.status().failed, false, 'no "no version in the answer" error');
  assert.equal(u.available()?.version, '1.36.0-s1');
  // Older installation: also gets the notice
  const old = U.createUpdateCheck({ settings: store(), version: '1.30.0', url: 'https://x.example/latest', fetchImpl: fakeFetch('v1.36.0-s1'), env: {} });
  await old.check();
  assert.equal(old.available()?.version, '1.36.0-s1');
  // Same security update installed: nothing; a newer program release beats any -sN of the older one
  const same = U.createUpdateCheck({ settings: store(), version: '1.36.0-s1', url: 'https://x.example/latest', fetchImpl: fakeFetch('v1.36.0-s1'), env: {} });
  await same.check();
  assert.equal(same.available(), null);
  assert.ok(U.newer('1.36.0-s2', '1.36.0-s1'));
  assert.ok(U.newer('1.37.0', '1.36.0-s9'));
  assert.ok(!U.newer('1.36.0', '1.36.0-s1'));
  for (const bad of ['1.36.0-s0', '1.36.0-s', '1.36.0-rc1']) assert.equal(U.parseVersion(bad), null, bad);
});
