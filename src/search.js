// Full-text search for tickets (SQLite FTS5, trigrams: also finds parts of words).
// Columns: title · public_text (description, public replies, attachments, tags)
//          internal_text (internal notes – agents only) · people (reporter, assignee, repliers with
//          addresses and login names – agents only) · people_public (only the names users can see too)
//
// The index lives in its own file (search.sqlite, see search-index.js) and is kept current by a
// helper thread; a second helper thread answers searches. So neither keeping the index current nor
// a search of a large database holds up the server. Without threads (database in memory, or
// HELFI_SEARCH_THREAD=0, or a thread fails) everything runs here as before.
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { mentionsAsText } from './mentions.js';
import { prepareIndex, createIndexer, buildQuery, runQuery, similarIds } from './search-index.js';
import { log } from './lib/log.js';

export { parseQuery } from './search-index.js';

const SNIPPET = 160;
const SYNC_WAIT_MS = 1500; // longest wait for the index thread before a search (it may be reorganizing)

export function createSearch(db) {
  const getTicket = db.prepare(`SELECT t.id, t.title, t.description, t.labels, t.reporter_email, t.reporter_name,
      r.display_name r_name, r.email r_email, r.username r_user, a.display_name a_name, a.email a_email, a.username a_user
    FROM tickets t LEFT JOIN users r ON r.id=t.reporter_id LEFT JOIN users a ON a.id=t.assignee_id WHERE t.id=?`);
  const getComments = db.prepare(`SELECT c.body, c.internal, c.author_name, c.author_email, u.display_name u_name FROM comments c
    LEFT JOIN users u ON u.id=c.author_id WHERE c.ticket_id=? ORDER BY c.id`);
  const getFiles = db.prepare(`SELECT a.filename, COALESCE(c.internal, 0) internal FROM attachments a LEFT JOIN comments c ON c.id=a.comment_id
    WHERE a.ticket_id=? AND a.draft=0`);

  const mainFile = db.memory || !db.name ? null : db.name;
  const indexFile = mainFile ? path.join(path.dirname(mainFile), 'search.sqlite') : ':memory:';
  const { ix, rebuilt } = prepareIndex(db, indexFile);
  if (rebuilt && db.prepare('SELECT EXISTS(SELECT 1 FROM tickets) n').get().n) log.info('Search index is being built in the background');
  const local = createIndexer(db, ix);

  // Recent results (search text + internal → matches). A list request asks twice (count and page), an
  // agent of some projects even for internal and public matches – the same query must not run several
  // times. Dropped as soon as the index changes.
  const recent = new Map();
  const RECENT_MAX = 50;
  // Results fetched by prefetch() for the request running right now (count and page pick them up)
  const handoff = new Map();
  const remember = (memo, ids, terms) => {
    const result = Object.freeze({ ids: Object.freeze(ids), terms: Object.freeze(terms), capped: ids.length >= 5000 });
    recent.set(memo, result);
    if (recent.size > RECENT_MAX) recent.delete(recent.keys().next().value);
    return result;
  };
  const recall = (memo) => {
    const hit = handoff.get(memo) || recent.get(memo);
    if (hit && recent.has(memo)) { recent.delete(memo); recent.set(memo, hit); } // most recently used at the end
    return hit;
  };
  let seq = local.seq(); // state of the index the remembered results belong to
  const indexChanged = (s) => { if (s !== seq) { seq = s; recent.clear(); } };

  // ---------- Helper threads ----------
  let threads = !!mainFile && process.env.HELFI_SEARCH_THREAD !== '0';
  const workers = {};
  const waiting = new Map();
  let nextId = 1;
  function start(role) {
    const w = new Worker(new URL('./search-worker.js', import.meta.url), { workerData: { role, mainFile, indexFile } });
    w.on('message', (m) => {
      if (m.type === 'changed') return indexChanged(m.seq);
      if (m.type === 'built') return log.info(`Search index built: ${m.n} tickets in ${m.ms} ms`);
      if (m.type === 'error') return log.warn('Search index could not be updated', { error: m.error });
      const p = waiting.get(m.id);
      if (!p) return;
      waiting.delete(m.id);
      if (m.error) p.reject(new Error(m.error)); else p.resolve(m);
    });
    const broken = (e) => {
      if (!threads) return;
      log.warn('Search thread stopped – searching in the server again', { role, error: e?.message || String(e) });
      threads = false;
      for (const p of waiting.values()) p.reject(e instanceof Error ? e : new Error(String(e)));
      waiting.clear();
      for (const x of Object.values(workers)) x.terminate().catch(() => {});
    };
    w.on('error', broken);
    w.on('exit', (code) => broken(new Error(`exit ${code}`)));
    // Never keeps the process alive – only after the listeners (adding a listener refs it again)
    w.unref();
    return w;
  }
  if (threads) {
    try {
      workers.index = start('index');
      workers.query = start('query');
    } catch (e) {
      log.warn('Search threads could not start – searching in the server', { error: e.message });
      threads = false;
    }
  }
  const ask = (role, msg) => new Promise((resolve, reject) => {
    if (!threads) { reject(new Error('no thread')); return; }
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    workers[role].postMessage({ id, ...msg });
  });
  /**
   * Have the index thread take in every change made so far. Waits at most SYNC_WAIT_MS (a search
   * someone is waiting for), with wait: true until it is done (work in the background).
   */
  async function sync({ wait = false } = {}) {
    let timer;
    const done = ask('index', { type: 'sync' }).catch(() => null);
    const r = wait ? await done : await Promise.race([done, new Promise((res) => { timer = setTimeout(res, SYNC_WAIT_MS); })]);
    clearTimeout(timer);
    if (r?.seq != null) indexChanged(r.seq);
  }

  /** Without threads: apply pending changes here (at startup: all tickets). Returns the number. */
  function flush() {
    if (threads) return 0;
    const n = local.flush();
    if (n) indexChanged(local.seq());
    return n;
  }

  /**
   * Matches for a search text → { ids: [id …] by relevance, terms: positive search terms } or null
   * (nothing searchable). Usually prefetch() has already done the search in the helper thread; then
   * this only picks up the result.
   */
  function find(q, { internal = false } = {}) {
    const query = buildQuery(q, internal);
    if (!query) return null;
    flush();
    return recall(query.memo) || remember(query.memo, runQuery(ix, query), query.terms);
  }

  /**
   * Do the search for q in the helper thread, so that find() in the same request no longer holds up
   * the server. The index thread takes in every change made before this request first. Never fails:
   * without threads find() simply searches here.
   */
  async function prefetch(q, { internal = false } = {}) {
    const query = buildQuery(q, internal);
    if (!query || !threads) return;
    await sync();
    let result = recall(query.memo);
    if (!result) {
      const at = seq;
      let ids;
      try { ids = (await ask('query', { type: 'find', query: { sql: query.sql, args: query.args } })).ids; } catch { return; }
      result = Object.freeze({ ids: Object.freeze(ids), terms: Object.freeze(query.terms), capped: ids.length >= 5000 });
      if (at === seq) remember(query.memo, ids, query.terms);
    }
    // For count and page of this request, even if the index changed meanwhile
    handoff.set(query.memo, result);
    setImmediate(() => handoff.delete(query.memo));
  }

  /**
   * Tickets that share words with a text ("similar tickets"): any of the words, best matches first.
   * Only public text. See similarIds (search-index.js). wait: the index must hold every change made
   * so far, however long that takes (duplicate detection in the background).
   */
  async function similar(words, opts = {}, { wait = false } = {}) {
    if (threads) {
      await sync({ wait });
      try { return (await ask('query', { type: 'similar', words, opts })).ids; } catch { /* below */ }
    }
    flush();
    return similarIds(db, ix, words, opts);
  }

  /** Resolves once every change so far is in the index (e.g. after the first build; load test) */
  async function whenIndexed() {
    const pending = db.prepare('SELECT EXISTS(SELECT 1 FROM search_dirty) n');
    for (;;) {
      if (!threads) { flush(); return; }
      try { indexChanged((await ask('index', { type: 'sync' })).seq); } catch { /* thread gone: flush above */ }
      if (!pending.get().n) return;
    }
  }

  /** Stop the helper threads (closing the database) */
  function close() {
    threads = false;
    for (const w of Object.values(workers)) w.terminate().catch(() => {});
    try { ix.close(); } catch { /* already closed */ }
  }

  /** Where is the match? Excerpt from description, reply or attachment if the title does not explain it */
  function snippet(ticketId, terms, { internal = false } = {}) {
    const low = terms.map((x) => x.toLowerCase());
    const t = getTicket.get(ticketId);
    if (!t || low.every((x) => t.title.toLowerCase().includes(x))) return null;
    // Excerpt around the first match (whitespace collapsed)
    const cut = (text) => {
      const sx = String(text).replace(/\s+/g, ' ').trim();
      const l = sx.toLowerCase();
      const at = Math.min(...low.map((x) => { const k = l.indexOf(x); return k < 0 ? Infinity : k; }));
      const from = Number.isFinite(at) ? Math.max(0, at - 50) : 0;
      return `${from > 0 ? '…' : ''}${sx.slice(from, from + SNIPPET).trim()}${from + SNIPPET < sx.length ? '…' : ''}`;
    };
    const hit = (text) => { const l = String(text || '').replace(/\s+/g, ' ').toLowerCase(); return low.some((x) => l.includes(x)); };
    if (hit(t.description)) return { source: 'description', text: cut(t.description) };
    for (const c of getComments.all(ticketId)) {
      if (c.internal && !internal) continue;
      if (hit(mentionsAsText(c.body))) return { source: c.internal ? 'internal' : 'comment', author: c.u_name || c.author_name || c.author_email || null, text: cut(mentionsAsText(c.body)) };
    }
    for (const f of getFiles.all(ticketId)) {
      if (f.internal && !internal) continue;
      if (hit(f.filename)) return { source: 'attachment', text: f.filename };
    }
    return null;
  }

  return { flush, find, prefetch, similar, snippet, whenIndexed, close, threads: () => threads, indexFile };
}
