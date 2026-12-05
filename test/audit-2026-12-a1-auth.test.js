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

before(async () => { S = await startServer('audit-a1-auth'); });
after(() => S?.stop());

test('SSO via the AD identifier without service account and without an SSO admin group: an AD-derived admin role is not kept', async () => {
  const { accountForSso } = await import('../src/routes/oidc.js');
  const { claimsToUser } = await import('../src/auth/oidc.js');
  // Role came from the AD admin group at an earlier password sign-in (not locked by hand)
  const ad = S.ctx.users.upsertExternal({ source: 'ldap', username: 'h.admin', displayName: 'H', email: 'h.admin@firma.local', externalId: 'e0'.repeat(16), sid: 'S-1-5-21-1-2-3-4001', role: 'admin' });
  assert.equal(S.db.prepare('SELECT role_locked FROM users WHERE id=?').get(ad.id).role_locked, 0);
  S.ctx.settings.set('ldap.enabled', true);
  S.ctx.settings.set('ldap.adminGroup', 'Helfi-Admins');
  S.ctx.settings.set('ldap.bindDn', ''); // no service account
  // SSO set up for sign-in only: groups claim present (project groups), no admin group mapped for SSO
  const cfg = { adminGroup: '', groupsClaim: 'groups', adIdClaim: 'onprem_sid', allowCreate: true, projectGroups: [] };
  const info = claimsToUser({ iss: 'https://idp.firma.local', sub: 'h1', name: 'H', onprem_sid: 'S-1-5-21-1-2-3-4001', groups: ['Staff'] }, cfg);
  const r = await accountForSso(S.ctx, info, cfg);
  // Either the sign-in is refused (no proof of any role) or the role is not admin – never the stale admin role
  if (!r.error) assert.notEqual(S.db.prepare('SELECT role FROM users WHERE id=?').get(ad.id).role, 'admin', 'stale admin role kept on SSO sign-in');
});

test('Passkey-only account signing in with the password from outside can confirm the 2FA step with the passkey', async () => {
  await S.user('pia', 'user');
  const first = await jar().login('pia');
  const o = await first('POST', '/api/me/passkeys/options');
  assert.equal(o.status, 200, JSON.stringify(o.body));
  const pk = softPasskey();
  assert.equal((await first('POST', '/api/me/passkeys', { response: pk.register(o.body), name: 'Laptop' })).status, 200);
  // now "outside": 127.0.0.1 is no longer internal, 2FA required for everyone outside, no enrollment from outside
  S.ctx.settings.set('mfa.internalNetworks', '10.0.10.0/24');
  S.ctx.settings.set('mfa.external', 'all');
  try {
    const c = jar();
    const r = await c('POST', '/api/auth/login', { username: 'pia', password: 'Sehrgeheim123' });
    assert.equal(r.status, 200, `password step refused: ${JSON.stringify(r.body)}`);
    assert.equal(r.body.passkey, true);
    // no app can be enrolled from outside with the password alone
    assert.equal((await c('POST', '/api/auth/mfa/enroll')).status, 403);
    assert.equal((await c('POST', '/api/auth/mfa', { code: '123456' })).status, 403);
    // the passkey confirms the step
    const po = await c('POST', '/api/auth/passkey/options');
    const done = await c('POST', '/api/auth/passkey/login', { response: pk.signIn(po.body), confirm: true });
    assert.equal(done.status, 200, JSON.stringify(done.body));
    assert.equal((await c('GET', '/api/me')).status, 200);
  } finally {
    S.ctx.settings.set('mfa.internalNetworks', '127.0.0.1, ::1');
  }
});

test('SSO merged by name (mergeDomain) into an AD admin account without an SSO admin group: the AD-derived admin role is not kept', async () => {
  const { accountForSso } = await import('../src/routes/oidc.js');
  const { claimsToUser } = await import('../src/auth/oidc.js');
  const ad = S.ctx.users.upsertExternal({ source: 'ldap', username: 'm.merge', displayName: 'M', email: 'm.merge@firma.local', externalId: 'f0'.repeat(16), sid: 'S-1-5-21-1-2-3-5001', role: 'admin' });
  S.ctx.settings.set('ldap.enabled', true);
  S.ctx.settings.set('ldap.adminGroup', 'Helfi-Admins');
  const cfg = { adminGroup: '', groupsClaim: 'groups', mergeDomain: 'firma.local', allowCreate: true, projectGroups: [] };
  const info = claimsToUser({ iss: 'https://idp.firma.local', sub: 'm1', name: 'M', preferred_username: 'm.merge@firma.local', groups: ['Staff'] }, cfg);
  const r = await accountForSso(S.ctx, info, cfg);
  if (!r.error) {
    assert.equal(r.user.id, ad.id, 'merged into the AD account');
    assert.notEqual(S.db.prepare('SELECT role FROM users WHERE id=?').get(ad.id).role, 'admin', 'stale admin role kept on SSO sign-in');
  }
});

test('SSO via the AD identifier with AD sign-in switched off: an admin is not refused (no password sign-in to fall back on)', async () => {
  const { accountForSso } = await import('../src/routes/oidc.js');
  const { claimsToUser } = await import('../src/auth/oidc.js');
  const ad = S.ctx.users.upsertExternal({ source: 'ldap', username: 'o.admin', displayName: 'O', email: 'o.admin@firma.local', externalId: 'f1'.repeat(16), sid: 'S-1-5-21-1-2-3-4011', role: 'admin' });
  S.ctx.settings.set('ldap.enabled', false);
  S.ctx.settings.set('ldap.adminGroup', 'Helfi-Admins'); // left over from when AD sign-in was on
  const cfg = { adminGroup: '', groupsClaim: 'groups', adIdClaim: 'onprem_sid', allowCreate: true, projectGroups: [] };
  const info = claimsToUser({ iss: 'https://idp.firma.local', sub: 'o1', name: 'O', onprem_sid: 'S-1-5-21-1-2-3-4011', groups: ['Staff'] }, cfg);
  const r = await accountForSso(S.ctx, info, cfg);
  S.ctx.settings.set('ldap.enabled', true);
  assert.equal(r.error, undefined);
  assert.equal(r.user?.id, ad.id);
});
