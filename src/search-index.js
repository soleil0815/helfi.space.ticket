// Full-text index of the tickets in its own file (search.sqlite next to helfi.sqlite).
//
// Why its own file: with many tickets, keeping an FTS5 index current means now and then reorganizing
// large parts of it ("merge") – with 100,000 tickets that took 1 to 8 seconds. In the main database
// that held up every other request of the server. In its own file, the index thread (search-worker.js)
// does all of it, and the server never waits for it.
//
// What is in the main database: the table search_dirty (filled by triggers whenever a ticket, reply,
// attachment or name changes) and the counter meta.search_seq. The index stores the same counter.
// Every batch raises the counter in the main database BEFORE it takes the tickets out of search_dirty,
// and in the index only together with the new entries. If the two do not match at startup (index
// missing, a backup was restored, a batch broke off), the index is rebuilt from scratch.
//
// The index is derived from the tickets – it is not part of a backup and can always be rebuilt.
// Used by search-worker.js (helper threads) and search.js (in the server, only without the threads).
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { mentionsAsText } from './mentions.js';

export const MAX_HITS = 5000;
const BATCH = 500;
const INDEX_VERSION = '1'; // raise when the columns change: the index is then built anew

/** Open (and create) the index file. memory: for a database without a file (tests) */
export function openIndex(file) {
  const ix = new Database(file);
  if (file !== ':memory:') {
    // Holds ticket texts including internal notes: readable by the owner only (SQLite gives its
    // -wal and -shm files the same permissions)
    try { fs.chmodSync(file, 0o600); } catch { /* e.g. file system without permissions */ }
    ix.pragma('journal_mode = WAL');
  }
  ix.pragma('busy_timeout = 5000');
  ix.exec(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
    CREATE VIRTUAL TABLE IF NOT EXISTS ticket_fts USING fts5(title, public_text, internal_text, people, people_public, tokenize='trigram');`);
  return ix;
}

const getMeta = (d, key) => d.prepare('SELECT value FROM meta WHERE key=?').get(key)?.value ?? null;
const setMeta = (d, key, value) => d.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, String(value));

/**
 * At startup (in the server, before the threads): open the index and check that it belongs to this
 * database. If not (missing, from before a restored backup, a batch broke off, other version), the
 * file is replaced by an empty one and every ticket is marked – the index thread then builds it in
 * the background. Returns { ix, rebuilt }.
 */
export function prepareIndex(db, file) {
  const seq = getMeta(db, 'search_seq') ?? '0';
  let ix = openIndex(file);
  if (getMeta(ix, 'seq') === seq && getMeta(ix, 'version') === INDEX_VERSION) return { ix, rebuilt: false };
  if (file !== ':memory:') {
    // A fresh file is quicker than deleting every entry of a large index
    ix.close();
    for (const f of [file, `${file}-wal`, `${file}-shm`]) fs.rmSync(f, { force: true });
    ix = openIndex(file);
  }
  ix.transaction(() => {
    ix.exec('DELETE FROM ticket_fts');
    setMeta(ix, 'version', INDEX_VERSION);
    setMeta(ix, 'seq', seq);
  })();
  db.exec('INSERT OR IGNORE INTO search_dirty SELECT id FROM tickets');
  return { ix, rebuilt: true };
}

/**
 * Keeps the index current: takes changed tickets out of search_dirty (main database) and writes
 * their text into the index. db: connection to the main database (read and the small writes to
 * search_dirty/meta), ix: index.
 */
export function createIndexer(db, ix) {
  const getTicket = db.prepare(`SELECT t.id, t.title, t.description, t.labels, t.reporter_email, t.reporter_name,
      r.display_name r_name, r.email r_email, r.username r_user, a.display_name a_name, a.email a_email, a.username a_user
    FROM tickets t LEFT JOIN users r ON r.id=t.reporter_id LEFT JOIN users a ON a.id=t.assignee_id WHERE t.id=?`);
  const getComments = db.prepare(`SELECT c.body, c.internal, c.author_name, c.author_email, u.display_name u_name FROM comments c
    LEFT JOIN users u ON u.id=c.author_id WHERE c.ticket_id=? ORDER BY c.id`);
  const getFiles = db.prepare(`SELECT a.filename, COALESCE(c.internal, 0) internal FROM attachments a LEFT JOIN comments c ON c.id=a.comment_id
    WHERE a.ticket_id=? AND a.draft=0`);
  const pending = db.prepare('SELECT EXISTS(SELECT 1 FROM search_dirty) n');
  const countPending = db.prepare('SELECT COUNT(*) n FROM search_dirty');
  const take = db.prepare(`DELETE FROM search_dirty WHERE ticket_id IN (SELECT ticket_id FROM search_dirty LIMIT ${BATCH}) RETURNING ticket_id`);
  const del = ix.prepare('DELETE FROM ticket_fts WHERE rowid=?');
  const ins = ix.prepare('INSERT INTO ticket_fts(rowid, title, public_text, internal_text, people, people_public) VALUES(?,?,?,?,?,?)');
  const join = (xs) => xs.filter(Boolean).join('\n');

  function reindex(id) {
    del.run(id);
    const t = getTicket.get(id);
    if (!t) return;
    const comments = getComments.all(id);
    const files = getFiles.all(id);
    ins.run(id, t.title,
      join([t.description, ...comments.filter((c) => !c.internal).map((c) => mentionsAsText(c.body)), ...files.filter((f) => !f.internal).map((f) => f.filename), t.labels.replace(/,/g, ' ')]),
      join([...comments.filter((c) => c.internal).map((c) => mentionsAsText(c.body)), ...files.filter((f) => f.internal).map((f) => f.filename)]),
      join([t.r_name, t.r_email, t.r_user, t.reporter_name, t.reporter_email, t.a_name, t.a_email, t.a_user,
        ...new Set(comments.filter((c) => !c.internal).flatMap((c) => [c.u_name, c.author_name, c.author_email]))]),
      // What users see in the ticket: display names of reporter, assignee and repliers – no addresses
      join([...new Set([t.r_name || t.reporter_name, t.a_name, ...comments.filter((c) => !c.internal).map((c) => c.u_name || c.author_name)])]
        .filter((n) => n && !String(n).includes('@'))));
  }

  /** One batch: number of tickets brought up to date (0 = nothing to do) */
  function batch() {
    if (!pending.get().n) return 0;
    // Counter up first, then take the tickets out: if the index is not written after this (crash),
    // the counters differ and the next start rebuilds the index – no change is ever lost
    const { ids, seq } = db.transaction(() => {
      const next = Number(getMeta(db, 'search_seq') || 0) + 1;
      setMeta(db, 'search_seq', next);
      return { ids: take.all().map((r) => r.ticket_id), seq: next };
    }).immediate(); // reads, then writes: take the write lock first (see writeLockFirst, db.js)
    // A change made from here on marks the ticket again (trigger) – it comes in the next batch
    ix.transaction(() => {
      for (const id of ids) reindex(id);
      setMeta(ix, 'seq', seq);
    })();
    return ids.length;
  }

  /** Everything up to date (in batches). Returns the number of tickets. */
  function flush() {
    let n = 0;
    for (let k = batch(); k; k = batch()) n += k;
    return n;
  }

  return { batch, flush, reindex, pending: () => countPending.get().n, seq: () => Number(getMeta(ix, 'seq') || 0) };
}

// ---------- Queries ----------

/** Split search text: words, "exact phrase", -exclude */
export function parseQuery(q) {
  const terms = [];
  // Control characters (e.g. NUL) break the FTS query → treat as whitespace
  for (const m of String(q || '').replace(/[\u0000-\u001f\u007f]/g, ' ').matchAll(/(-?)"([^"]*)"|(-?)([^\s"]+)/g)) {
    const neg = !!(m[1] || m[3]);
    const text = (m[2] ?? m[4] ?? '').replace(/\s+/g, ' ').trim();
    if (!text || (text === '-' && !m[2])) continue;
    terms.push({ text, neg, phrase: m[2] !== undefined });
    if (terms.length >= 12) break;
  }
  return terms;
}

const ftsQuote = (s) => `"${s.replace(/"/g, '""')}"`;
const likeEsc = (s) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * The FTS query for a search text (null = nothing searchable). internal: also internal notes and
 * people (including addresses and login names) – agents only. Users search title, public text and
 * the visible names (people_public); the column "people" also contains email addresses and login
 * names that are not shown to users.
 */
export function buildQuery(q, internal) {
  const terms = parseQuery(q);
  const pos = terms.filter((x) => !x.neg);
  if (!pos.length) return null;
  const long = (x) => x.text.length >= 3; // trigrams need at least three characters
  const cols = internal ? 'title, public_text, internal_text, people, people_public' : 'title, public_text, people_public';
  const all = `(${cols.split(', ').map((c) => `f.${c}`).join(" || ' ' || ")})`;
  const where = []; const args = [];
  const ftsPos = pos.filter(long).map((x) => ftsQuote(x.text));
  const ftsNeg = terms.filter((x) => x.neg && long(x)).map((x) => ftsQuote(x.text));
  if (ftsPos.length) {
    let expr = ftsPos.join(' AND ');
    for (const n of ftsNeg) expr = `(${expr}) NOT ${n}`;
    where.push('ticket_fts MATCH ?');
    args.push(internal ? expr : `{title public_text people_public} : (${expr})`);
  } else {
    for (const n of ftsNeg) { where.push(`${all} NOT LIKE ? ESCAPE '\\'`); args.push(likeEsc(n.slice(1, -1).replace(/""/g, '"'))); }
  }
  // short terms (e.g. "2") as substring
  for (const x of terms.filter((y) => !long(y))) { where.push(`${all} ${x.neg ? 'NOT ' : ''}LIKE ? ESCAPE '\\'`); args.push(likeEsc(x.text)); }
  const order = ftsPos.length ? `ORDER BY bm25(ticket_fts, 10.0, 2.0, ${internal ? '1.5, 3.0' : '0.0, 0.0'}, 3.0)` : 'ORDER BY f.rowid DESC';
  return {
    memo: `${internal ? 1 : 0}\u0000${JSON.stringify(terms)}`,
    sql: `SELECT f.rowid id FROM ticket_fts f WHERE ${where.join(' AND ')} ${order} LIMIT ${MAX_HITS}`,
    args,
    terms: pos.map((x) => x.text),
  };
}

/** Run a query from buildQuery on the index → ids by relevance. Input FTS5 does not understand: no matches. */
export function runQuery(ix, query) {
  try {
    return ix.prepare(query.sql).all(...query.args).map((r) => r.id);
  } catch (e) {
    if (e?.code?.startsWith?.('SQLITE_') || e?.name === 'SqliteError') return [];
    throw e;
  }
}

/**
 * Tickets that share words with a text ("similar tickets"): any of the words, best matches first
 * (title counts most). Only public text – the same for every agent. Conditions on the ticket
 * (project, open, created between) are checked in the main database for the best matches of the
 * index, before the limit – so the fitting ones are found even if the very best are elsewhere.
 */
export function similarIds(db, ix, words, { limit = 30, projectId = null, openOnly = false, createdFrom = null, createdTo = null } = {}) {
  const ws = [...new Set(words.map((w) => String(w).trim()).filter((w) => w.length >= 3))].slice(0, 12);
  if (!ws.length) return [];
  let ids;
  try {
    ids = ix.prepare(`SELECT rowid id FROM ticket_fts WHERE ticket_fts MATCH ? ORDER BY bm25(ticket_fts, 10.0, 2.0, 0.0, 0.0, 0.0) LIMIT ${MAX_HITS}`)
      .all(`{title public_text} : (${ws.map(ftsQuote).join(' OR ')})`).map((r) => r.id);
  } catch (e) {
    if (e?.code?.startsWith?.('SQLITE_') || e?.name === 'SqliteError') return [];
    throw e;
  }
  const max = Math.min(200, limit);
  if (projectId == null && !openOnly && !createdFrom && !createdTo) return ids.slice(0, max);
  const where = ['t.id IN (SELECT value FROM json_each(?))']; const args = [JSON.stringify(ids)];
  if (projectId != null) { where.push('t.project_id=?'); args.push(projectId); }
  if (openOnly) where.push("t.status<>'done'");
  if (createdFrom) { where.push('t.created_at>=?'); args.push(createdFrom); }
  if (createdTo) { where.push('t.created_at<=?'); args.push(createdTo); }
  const ok = new Set(db.prepare(`SELECT t.id FROM tickets t WHERE ${where.join(' AND ')}`).all(...args).map((r) => r.id));
  return ids.filter((id) => ok.has(id)).slice(0, max);
}
