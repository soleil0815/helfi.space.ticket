// Helper threads of the full-text search (see search-index.js):
//   role 'index' – keeps search.sqlite current: takes changed tickets from the main database and
//                  writes them into the index, including FTS5's occasional reorganizing, which can
//                  take seconds with many tickets – here it holds up nobody but this thread.
//   role 'query' – answers searches on its own read-only connections, next to the server's.
// Both only ever run what search.js asks for; they never change tickets.
import { parentPort, workerData } from 'node:worker_threads';
import Database from 'better-sqlite3';
import { openIndex, createIndexer, runQuery, similarIds } from './search-index.js';

const { role, mainFile, indexFile } = workerData;
const fail = (id, e) => parentPort.postMessage({ id, error: String(e?.message || e) });

if (role === 'index') {
  const db = new Database(mainFile, { fileMustExist: true });
  db.pragma('busy_timeout = 5000');
  const ix = openIndex(indexFile);
  const indexer = createIndexer(db, ix);
  let busy = false;
  // Bring the index up to date; reports changes, so the server drops remembered results
  const catchUp = () => {
    if (busy) return 0;
    busy = true;
    const t0 = Date.now();
    try {
      let n = 0;
      for (let k = indexer.batch(); k; k = indexer.batch()) {
        n += k;
        parentPort.postMessage({ type: 'changed', seq: indexer.seq() });
      }
      if (n > 500) parentPort.postMessage({ type: 'built', n, ms: Date.now() - t0 });
      return n;
    } finally { busy = false; }
  };
  parentPort.on('message', ({ id, type }) => {
    if (type !== 'sync') return;
    try {
      catchUp();
      parentPort.postMessage({ id, seq: indexer.seq() });
    } catch (e) { fail(id, e); }
  });
  // Also on its own, so other readers (similar tickets) see changes within about a second
  setInterval(() => {
    try { catchUp(); } catch (e) { parentPort.postMessage({ type: 'error', error: String(e?.message || e) }); }
  }, 1000);
  catchUp();
} else {
  const db = new Database(mainFile, { readonly: true, fileMustExist: true });
  db.pragma('busy_timeout = 5000');
  const ix = new Database(indexFile, { readonly: true, fileMustExist: true });
  ix.pragma('busy_timeout = 5000');
  parentPort.on('message', ({ id, type, query, words, opts }) => {
    try {
      if (type === 'find') parentPort.postMessage({ id, ids: runQuery(ix, query) });
      else if (type === 'similar') parentPort.postMessage({ id, ids: similarIds(db, ix, words, opts) });
    } catch (e) { fail(id, e); }
  });
}
