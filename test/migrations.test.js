// Migration list: numbers unique and ascending (1.48.0 shipped two migrations numbered 47 by mistake);
// databases of 1.48.0 continue without trouble.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.HELFI_DATA_DIR ||= fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-migrations-'));
const { MIGRATIONS, SCHEMA_VERSION, openDatabase } = await import('../src/db.js');

test('Migration numbers are unique and strictly ascending, each with a name', () => {
  let last = 0;
  for (const m of MIGRATIONS) {
    assert.ok(m.id > last, `migration ${m.id} after ${last}`);
    assert.ok(String(m.name || '').trim(), `migration ${m.id} without name`);
    last = m.id;
  }
  assert.equal(SCHEMA_VERSION, last);
});

test('Migration 63: the one component of a ticket is kept, several are possible', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-mig63-'));
  try {
    const file = path.join(dir, 'h.sqlite');
    let d = await openDatabase(file, { appVersion: '1.63.0', backupDir: path.join(dir, 'b') });
    d.exec(`DROP TABLE ticket_components;
      ALTER TABLE tickets ADD COLUMN component_id INTEGER REFERENCES components(id) ON DELETE SET NULL;
      CREATE INDEX idx_tickets_component ON tickets(component_id);
      INSERT INTO projects(id, key, name) VALUES(70, 'MX', 'M');
      INSERT INTO components(id, project_id, name) VALUES(5, 70, 'VPN');
      INSERT INTO tickets(id, project_id, number, title, component_id) VALUES(1, 70, 1, 'mit', 5), (2, 70, 2, 'ohne', NULL);`);
    d.prepare("UPDATE meta SET value='62' WHERE key='schema_version'").run();
    d.close();
    d = await openDatabase(file, { appVersion: '1.64.0', backupDir: path.join(dir, 'b') });
    assert.deepEqual(d.prepare('SELECT ticket_id, component_id FROM ticket_components').all(), [{ ticket_id: 1, component_id: 5 }]);
    assert.ok(!d.prepare("SELECT 1 FROM pragma_table_info('tickets') WHERE name='component_id'").get());
    assert.equal(d.prepare('SELECT COUNT(*) n FROM tickets').get().n, 2);
    assert.deepEqual(d.pragma('foreign_key_check'), []);
    assert.ok(fs.readdirSync(path.join(dir, 'b')).length, 'backup before the migration');
    d.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const hasColumn = (d) => !!d.prepare("SELECT 1 FROM pragma_table_info('users') WHERE name='passkey_prompt_until'").get();

test('Database of 1.48.0 (schema 47 incl. passkey hint): only the number moves on, data stays', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-mig48-'));
  try {
    const file = path.join(dir, 'h.sqlite');
    let d = await openDatabase(file, { appVersion: '1.48.0', backupDir: path.join(dir, 'b') });
    d.prepare("INSERT INTO users(username, display_name, role, source, passkey_prompt_until) VALUES('karl','Karl','user','local',-1)").run();
    d.prepare("UPDATE meta SET value='47' WHERE key='schema_version'").run();
    d.close();
    d = await openDatabase(file, { appVersion: '1.48.1', backupDir: path.join(dir, 'b') });
    assert.equal(d.prepare("SELECT value FROM meta WHERE key='schema_version'").get().value, String(SCHEMA_VERSION));
    assert.equal(d.prepare("SELECT passkey_prompt_until v FROM users WHERE username='karl'").get().v, -1);
    d.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Schema 47 without the hint column (start interrupted between the two): column is added', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-mig48b-'));
  try {
    const file = path.join(dir, 'h.sqlite');
    let d = await openDatabase(file, { appVersion: '1.48.0', backupDir: path.join(dir, 'b') });
    d.exec('ALTER TABLE users DROP COLUMN passkey_prompt_until');
    d.prepare("UPDATE meta SET value='47' WHERE key='schema_version'").run();
    assert.equal(hasColumn(d), false);
    d.close();
    d = await openDatabase(file, { appVersion: '1.48.1', backupDir: path.join(dir, 'b') });
    assert.equal(hasColumn(d), true);
    d.close();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
