// Privacy record (Administration → Privacy): the record of processing activities for the ticket
// system (Art. 30 GDPR). What the program knows – data, connected systems, measures – comes from the
// current settings; the organisation adds its own details in a form.
// "Keep version" freezes the document: number, time, person, content and checksum can no longer be
// changed (triggers in the database), older versions stay available for audits. The signed copy (scan)
// can be stored with a version. If something important changes later, the page says what.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config, paths } from './config.js';
import { HttpError, notFound, str } from './lib/http.js';
import { looksRemote } from './ai.js';
import { FORM_FIELDS, REQUIRED_FIELDS, TEXT_REVISION, buildDocument, suggestions } from './privacy-text.js';

const FIELD_MAX = 5000;
export const SCAN_MAX_BYTES = 20 * 1024 * 1024;
// Only what a scanner or phone produces – decided by the content, not by the name
const SCAN_TYPES = [
  ['pdf', 'application/pdf', (b) => b.subarray(0, 5).toString('latin1') === '%PDF-'],
  ['png', 'image/png', (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['jpg', 'image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
];

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hostOf = (url) => { try { return new URL(url).host; } catch { return String(url || ''); } };

export function createPrivacy({ db, settings, policy }) {
  const dir = path.join(path.dirname(paths.attachments), 'privacy');

  /** What this installation does with personal data – independent of the language, compared between versions */
  function readFacts() {
    const g = (k) => settings.get(k);
    const levels = policy.levels();
    const aiOn = g('ai.enabled');
    return {
      program: TEXT_REVISION,
      https: config.baseUrl.startsWith('https://'),
      secureCookies: !!config.secureCookies,
      ldap: { on: g('ldap.enabled'), host: g('ldap.enabled') ? g('ldap.host') : '' },
      oidc: { on: g('oidc.enabled'), host: g('oidc.enabled') ? hostOf(g('oidc.issuer')) : '' },
      imap: { on: g('imap.enabled'), host: g('imap.enabled') ? g('imap.host') : '', keepDays: g('imap.enabled') && g('imap.processedFolder') && g('imap.processedKeepDays') > 0 ? Math.max(7, g('imap.processedKeepDays')) : 0 },
      smtp: { on: g('smtp.enabled'), host: g('smtp.enabled') ? g('smtp.host') : '' },
      ai: {
        on: aiOn, host: aiOn ? hostOf(g('ai.baseUrl')) : '', remote: aiOn && looksRemote(g('ai.baseUrl'), g('ai.model')),
        internal: aiOn && g('ai.includeInternal') && g('ai.summary'), auto: aiOn && g('ai.classify') && g('ai.classifyMode') === 'auto',
      },
      mfa: { external: levels.external, internal: levels.internal },
      passkeys: g('passkeys.enabled'),
      idle: { all: g('session.idleMinutes'), hours: config.sessionHours, admin: g('session.adminIdleMinutes'), external: g('session.externalIdleMinutes') },
      register: g('register.enabled'),
      passwordReset: g('register.passwordReset') !== 'off',
      survey: g('survey.enabled'),
      backupKeep: g('backup.keep'),
      updateCheck: g('update.check'),
    };
  }

  const formRow = db.prepare('SELECT form, updated_at, updated_by FROM privacy_form WHERE id=1');
  /** The saved form – or, as long as nobody has saved one, the suggestions in this language */
  function getForm(lang) {
    const row = formRow.get();
    const base = Object.fromEntries(FORM_FIELDS.map((k) => [k, '']));
    if (!row) return { form: { ...base, ...suggestions(lang) }, saved: false, updatedAt: null, updatedBy: null };
    return { form: { ...base, ...JSON.parse(row.form) }, saved: true, updatedAt: row.updated_at, updatedBy: row.updated_by };
  }

  function saveForm(user, data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'err.badRequest', 'form');
    const form = {};
    for (const k of FORM_FIELDS) {
      const v = data[k] ?? '';
      if (typeof v !== 'string') throw new HttpError(400, 'err.badRequest', k);
      if (v.length > FIELD_MAX) throw new HttpError(400, 'err.privacyTooLong');
      form[k] = v.replace(/\r\n?/g, '\n').trim();
    }
    db.prepare(`INSERT INTO privacy_form(id, form, updated_at, updated_by) VALUES(1,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'),?)
      ON CONFLICT(id) DO UPDATE SET form=excluded.form, updated_at=excluded.updated_at, updated_by=excluded.updated_by`).run(JSON.stringify(form), user.display_name);
  }

  const versionOut = (v) => ({
    id: v.id, number: v.number, createdAt: v.created_at, createdBy: v.created_by, note: v.note, sha256: v.sha256, lang: v.lang,
    scan: v.scan_file ? { name: v.scan_name, size: v.scan_size, at: v.scan_at, by: v.scan_by } : null,
  });
  const latest = () => db.prepare('SELECT * FROM privacy_versions ORDER BY number DESC LIMIT 1').get();

  /** Topics that differ from the last kept version ([] = up to date or nothing kept yet) */
  function changes() {
    const last = latest();
    if (!last) return [];
    const before = JSON.parse(last.facts);
    const now = readFacts();
    const out = Object.keys(now).filter((k) => JSON.stringify(now[k]) !== JSON.stringify(before[k]));
    if (last.form_hash !== sha256(JSON.stringify(getForm(last.lang).form))) out.push('form');
    return out;
  }

  function overview(lang) {
    return {
      ...getForm(lang),
      required: REQUIRED_FIELDS,
      versions: db.prepare('SELECT * FROM privacy_versions ORDER BY number DESC').all().map(versionOut),
      changes: changes(),
    };
  }

  const build = (lang) => buildDocument({
    facts: readFacts(), form: getForm(lang).form, lang,
    meta: { title: settings.get('general.title') || 'Helfi.Space', version: config.version, baseUrl: config.baseUrl },
  });

  function keepVersion(user, { note, lang }) {
    const { form, saved } = getForm(lang);
    if (!saved || REQUIRED_FIELDS.some((k) => !form[k])) throw new HttpError(400, 'err.privacyIncomplete');
    const doc = JSON.stringify(build(lang));
    return db.transaction(() => {
      const number = (latest()?.number || 0) + 1;
      const info = db.prepare('INSERT INTO privacy_versions(number, created_by, note, lang, doc, facts, form_hash, sha256) VALUES(?,?,?,?,?,?,?,?)')
        .run(number, user.display_name, str(note, 300).trim(), lang, doc, JSON.stringify(readFacts()), sha256(JSON.stringify(form)), sha256(doc));
      return versionOut(row(info.lastInsertRowid));
    })();
  }

  function row(id) {
    const v = db.prepare('SELECT * FROM privacy_versions WHERE id=?').get(Number(id) || 0);
    if (!v) throw notFound();
    return v;
  }
  /** A kept version exactly as it was; intact = the content still matches its checksum */
  function version(id) {
    const v = row(id);
    return { version: versionOut(v), document: JSON.parse(v.doc), intact: sha256(v.doc) === v.sha256 };
  }

  const setScan = db.prepare("UPDATE privacy_versions SET scan_file=?, scan_name=?, scan_mime=?, scan_size=?, scan_by=?, scan_at=CASE WHEN ? IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ','now') END WHERE id=?");
  const removeFile = (v) => { if (v.scan_file) fs.rmSync(path.join(dir, path.basename(v.scan_file)), { force: true }); };

  /** Signed copy of a version; a second one must be preceded by removing the first (no silent swap) */
  function addScan(user, id, buffer, name) {
    const v = row(id);
    if (v.scan_file) throw new HttpError(409, 'err.privacyScanExists');
    const type = SCAN_TYPES.find(([, , test]) => test(buffer));
    if (!type) throw new HttpError(400, 'err.privacyScanType');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = `${crypto.randomBytes(16).toString('hex')}.${type[0]}`;
    fs.writeFileSync(path.join(dir, file), buffer, { mode: 0o600 });
    setScan.run(file, str(name, 200).trim() || `scan.${type[0]}`, type[1], buffer.length, user.display_name, file, v.id);
    return versionOut(row(v.id));
  }
  function scanFile(id) {
    const v = row(id);
    const file = v.scan_file ? path.join(dir, path.basename(v.scan_file)) : null;
    if (!file || !fs.existsSync(file)) throw notFound();
    return { path: file, name: v.scan_name, mime: v.scan_mime };
  }
  function removeScan(id) {
    const v = row(id);
    if (!v.scan_file) throw notFound();
    setScan.run(null, null, null, null, null, null, v.id);
    removeFile(v);
    return versionOut(row(v.id));
  }

  return { readFacts, overview, saveForm, build, keepVersion, version, addScan, scanFile, removeScan, changes };
}
