// Search index in its own file: it belongs to exactly one state of the database. Missing file,
// a restored backup or a batch that broke off → rebuilt from scratch; otherwise kept.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-sidx-'));
process.env.HELFI_DATA_DIR = dir;
process.env.HELFI_LOG_LEVEL = 'error';
let db; let I; const indexFile = path.join(dir, 'search.sqlite');

before(async () => {
  const { openDatabase } = await import('../src/db.js');
  I = await import('../src/search-index.js');
  db = await openDatabase(path.join(dir, 'helfi.sqlite'), { backupDir: path.join(dir, 'b') });
  const p = db.prepare("INSERT INTO projects(key,name) VALUES('IT','IT')").run().lastInsertRowid;
  for (let i = 1; i <= 3; i++) db.prepare("INSERT INTO tickets(project_id,number,title,description) VALUES(?,?,?,?)").run(p, i, `Drucker ${i}`, `Text ${i}`);
});
after(() => { db?.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const ids = (ix, q) => I.runQuery(ix, I.buildQuery(q, true)).sort();
const seqMain = () => db.prepare("SELECT value FROM meta WHERE key='search_seq'").get()?.value;

test('A missing index is built from all tickets', () => {
  const { ix, rebuilt } = I.prepareIndex(db, indexFile);
  assert.equal(rebuilt, true);
  const n = I.createIndexer(db, ix).flush();
  assert.equal(n, 3);
  assert.deepEqual(ids(ix, 'drucker'), [1, 2, 3]);
  ix.close();
});

test('Kept as long as it belongs to the database; changes go in through search_dirty', () => {
  const { ix, rebuilt } = I.prepareIndex(db, indexFile);
  assert.equal(rebuilt, false);
  db.prepare("UPDATE tickets SET title='Scanner 2' WHERE id=2").run();
  const indexer = I.createIndexer(db, ix);
  assert.equal(indexer.pending(), 1);
  indexer.flush();
  assert.deepEqual(ids(ix, 'drucker'), [1, 3]);
  assert.deepEqual(ids(ix, 'scanner'), [2]);
  assert.equal(indexer.seq(), Number(seqMain()), 'both counters equal');
  ix.close();
});

test('A restored (older) database → index rebuilt', () => {
  const before = seqMain();
  db.prepare("UPDATE meta SET value='1' WHERE key='search_seq'").run(); // state of an earlier backup
  const { ix, rebuilt } = I.prepareIndex(db, indexFile);
  assert.equal(rebuilt, true);
  assert.deepEqual(ids(ix, 'drucker'), [], 'starts empty');
  I.createIndexer(db, ix).flush();
  assert.deepEqual(ids(ix, 'drucker'), [1, 3]);
  assert.deepEqual(ids(ix, 'scanner'), [2]);
  ix.close();
  assert.ok(before);
});

test('A batch that broke off after taking the tickets (crash) → rebuilt, no change lost', () => {
  let { ix } = I.prepareIndex(db, indexFile);
  db.prepare("UPDATE tickets SET title='Beamer 3' WHERE id=3").run();
  // Like a batch that stopped between the main database and the index: counter raised, ticket taken out
  db.transaction(() => {
    db.prepare("UPDATE meta SET value=CAST(value AS INTEGER)+1 WHERE key='search_seq'").run();
    db.prepare('DELETE FROM search_dirty').run();
  })();
  ix.close();
  let rebuilt;
  ({ ix, rebuilt } = I.prepareIndex(db, indexFile));
  assert.equal(rebuilt, true);
  I.createIndexer(db, ix).flush();
  assert.deepEqual(ids(ix, 'beamer'), [3], 'the change is in the rebuilt index');
  ix.close();
});

test('Deleted index file → rebuilt', () => {
  fs.rmSync(indexFile, { force: true });
  fs.rmSync(`${indexFile}-wal`, { force: true });
  fs.rmSync(`${indexFile}-shm`, { force: true });
  const { ix, rebuilt } = I.prepareIndex(db, indexFile);
  assert.equal(rebuilt, true);
  I.createIndexer(db, ix).flush();
  assert.deepEqual(ids(ix, 'beamer'), [3]);
  ix.close();
});

test('After moving the index the database is compacted once (only with enough free space)', async () => {
  const { openDatabase } = await import('../src/db.js');
  assert.equal(db.prepare("SELECT value FROM meta WHERE key='vacuum_due'").get(), undefined, 'done at the first start');
  const file = path.join(dir, 'gross.sqlite');
  let d = await openDatabase(file, { backupDir: path.join(dir, 'b2') });
  // space of an old index: 8 MB that are freed afterwards
  d.exec('CREATE TABLE alt(x BLOB)');
  const ins = d.prepare('INSERT INTO alt VALUES(randomblob(65536))');
  d.transaction(() => { for (let i = 0; i < 128; i++) ins.run(); })();
  d.exec("DROP TABLE alt; INSERT OR REPLACE INTO meta(key,value) VALUES('vacuum_due','1')");
  d.pragma('wal_checkpoint(TRUNCATE)');
  const big = fs.statSync(file).size;
  d.close();
  d = await openDatabase(file, { backupDir: path.join(dir, 'b2') });
  d.pragma('wal_checkpoint(TRUNCATE)');
  assert.ok(fs.statSync(file).size < big - 6 * 1024 * 1024, `${big} → ${fs.statSync(file).size}`);
  assert.equal(d.prepare("SELECT value FROM meta WHERE key='vacuum_due'").get(), undefined);
  d.close();
});
