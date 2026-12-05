// Audit 2026-12 (area 1, sign-in): SSO via the AD identifier without service account must re-derive the role
// on every sign-in; a passkey-only account must be able to confirm the 2FA step from outside.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';
import { softPasskey } from './helpers/webauthn.js';

let S;
function jar() {
  const cookies = new Map();
  const call = async (method, url, body) => {
    const r = await fetch(S.base + url, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Helfi-Request': '1', cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of r.headers.getSetCookie()) {
      const [kv, ...attrs] = c.split(';');
      const i = kv.indexOf('=');
      const k = kv.slice(0, i).trim(); const v = kv.slice(i + 1).trim();
      if (!v || attrs.some((a) => /expires=Thu, 01 Jan 1970/i.test(a))) cookies.delete(k); else cookies.set(k, v);
    }
    const ct = r.headers.get('content-type') || '';
    return { status: r.status, body: ct.includes('json') ? await r.json() : await r.text() };
  };
  call.login = async (username, password = 'Sehrgeheim123') => {
    const r = await call('POST', '/api/auth/login', { username, password });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return call;
  };
  return call;
}

before(async () => { S = await startServer('audit-2026-12-rv-auth'); });
after(() => S?.stop());

test('Passkey-only account from outside: password alone cannot enroll an app even if the passkey is removed while the 2FA step is pending', async () => {
  const { totpAt, currentStep } = await import('../src/auth/totp.js');
  await S.user('rosa', 'user');
  const first = await jar().login('rosa');
  const o = await first('POST', '/api/me/passkeys/options');
  assert.equal(o.status, 200, JSON.stringify(o.body));
  const pk = softPasskey();
  assert.equal((await first('POST', '/api/me/passkeys', { response: pk.register(o.body), name: 'Laptop' })).status, 200);
  S.ctx.settings.set('mfa.internalNetworks', '10.0.10.0/24');
  S.ctx.settings.set('mfa.external', 'all');
  try {
    // someone with the password only, from outside
    const c = jar();
    const r = await c('POST', '/api/auth/login', { username: 'rosa', password: 'Sehrgeheim123' });
    if (r.status !== 200) return; // the password step itself refused (before the passkey-only fix)
    // meanwhile the passkey is removed (lost device, admin reset, the owner removes it)
    S.db.prepare('DELETE FROM user_passkeys WHERE user_id=(SELECT id FROM users WHERE username=?)').run('rosa');
    const en = await c('POST', '/api/auth/mfa/enroll');
    if (en.status === 200) {
      const v = await c('POST', '/api/auth/mfa', { code: totpAt(en.body.secret, currentStep()) });
      assert.notEqual(v.status, 200, 'an app was enrolled from outside with the password alone');
    }
    assert.equal(en.status, 403, 'enrollment from outside offered');
  } finally {
    S.ctx.settings.set('mfa.internalNetworks', '127.0.0.1, ::1');
  }
});

test('SSO into an existing separate SSO account is not refused because an AD admin account has the same name', async () => {
  const { accountForSso } = await import('../src/routes/oidc.js');
  const { claimsToUser } = await import('../src/auth/oidc.js');
  S.ctx.users.upsertExternal({ source: 'ldap', username: 'k.sep', displayName: 'K', email: 'k.sep@firma.local', externalId: 'a1'.repeat(16), sid: 'S-1-5-21-1-2-3-6001', role: 'admin' });
  S.ctx.settings.set('ldap.enabled', true);
  S.ctx.settings.set('ldap.adminGroup', 'Helfi-Admins');
  // separate SSO account from before the merge domain was set (untrusted name)
  const sep = S.ctx.users.upsertExternal({ source: 'oidc', username: 'oidc:k.sep@firma.local', displayName: 'K', email: '', externalId: 'https://idp.firma.local|k1', role: null, allowCreate: true });
  const cfg = { adminGroup: '', groupsClaim: 'groups', mergeDomain: 'firma.local', allowCreate: true, projectGroups: [] };
  const info = claimsToUser({ iss: 'https://idp.firma.local', sub: 'k1', name: 'K', preferred_username: 'k.sep@firma.local', groups: ['Staff'] }, cfg);
  const r = await accountForSso(S.ctx, info, cfg);
  assert.equal(r.error, undefined, 'sign-in into the separate (non-admin) SSO account refused');
  assert.equal(r.user.id, sep.id);
  assert.notEqual(r.user.role, 'admin');
});
