// "database is locked": the index thread of the search writes to the main database now and then. A
// transaction of the server that reads first and then writes must not fail because of that.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { startServer } from './helpers/server.js';

let S; let other;
before(async () => { S = await startServer('writelock'); other = new Database(S.db.name); other.pragma('busy_timeout = 0'); });
after(async () => { other?.close(); await S?.stop(); });

test('A transaction holds the write lock from the start: nobody writes between its read and its write', async () => {
  await S.ctx.tickets.search.whenIndexed();
  S.db.transaction(() => {
    S.db.prepare('SELECT COUNT(*) FROM tickets').get(); // reads first …
    assert.throws(() => other.prepare("INSERT OR REPLACE INTO meta(key,value) VALUES('lock_test','x')").run(), /locked/, 'the other connection waits');
    S.db.prepare("INSERT OR REPLACE INTO meta(key,value) VALUES('lock_test','server')").run(); // … then writes
  })();
  assert.equal(other.prepare("SELECT value FROM meta WHERE key='lock_test'").get().value, 'server');
});

test('Nested transactions, arguments, return values and rollback work as before', () => {
  const set = S.db.prepare("INSERT OR REPLACE INTO meta(key,value) VALUES('lock_test',?)");
  const value = () => S.db.prepare("SELECT value FROM meta WHERE key='lock_test'").get().value;
  const inner = S.db.transaction((v) => { set.run(v); return `${v}!`; });
  assert.equal(S.db.transaction((v) => inner(v))('a'), 'a!');
  assert.equal(value(), 'a');
  assert.throws(() => S.db.transaction(() => { inner('b'); throw new Error('stop'); })(), /stop/);
  assert.equal(value(), 'a', 'rolled back including the inner one');
  S.db.transaction(() => { assert.throws(() => S.db.transaction(() => { set.run('c'); throw new Error('inner'); })()); })();
  assert.equal(value(), 'a', 'only the inner one rolled back');
});
