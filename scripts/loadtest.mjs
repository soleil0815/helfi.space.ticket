#!/usr/bin/env node
// Load test: how does Helfi.Space behave with many tickets and many agents at once?
//
//   node scripts/loadtest.mjs [options]
//
//   --tickets=100000   generated tickets (spread over five years, five projects)
//   --comments=3       replies per ticket on average
//   --agents=40        agent accounts (the first 20 are signed in for the test)
//   --levels=50,100,200  agents working at once in the "working day" phases
//   --think=10         average pause between two clicks of an agent, in seconds
//   --seconds=60       length of each phase
//   --clients=50       agents clicking without any pause in the final stress phase (0 = none)
//   --slow             list every database call of the server over 200 ms
//   --keep             keep the temporary folder (its path is printed)
//   --json             also print the results as JSON
//
// Builds a throwaway instance in a temporary folder (never touches a real installation), fills it with
// generated tickets, comments and history spread over five years, then measures over HTTP:
//   1. single requests one after another (median and 95th percentile) – what one agent feels,
//   2. many agents at once (--clients virtual agents, each clicking without pause, about 1 in 10 a reply)
//      – throughput and response times under load.
// Load runs in its own thread, so the server and the load generator do not share one core.
// The folder is removed at the end. Numbers depend on the machine – the script prints CPU and memory.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { performance } from 'node:perf_hooks';

const arg = (name, def) => {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  const n = a ? Number(a.split('=')[1]) : def;
  if (!Number.isInteger(n) || n < 0) throw new Error(`--${name} must be a whole number`);
  return n;
};

// ---------- Load generator (worker thread) ----------
if (!isMainThread) {
  const { base, cookies, keys, words, midWords, seconds, clients, levels, think } = workerData;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const get = async (cookie, url) => {
    const t = performance.now();
    const r = await fetch(base + url, { headers: { cookie, 'X-Helfi-Request': '1' } });
    await r.arrayBuffer();
    if (r.status !== 200) throw new Error(`${url.replace(/\?.*/, '')}: ${r.status}`);
    return performance.now() - t;
  };
  const post = async (cookie, url, body) => {
    const t = performance.now();
    const r = await fetch(base + url, { method: 'POST', headers: { cookie, 'X-Helfi-Request': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    await r.arrayBuffer();
    if (r.status !== 201 && r.status !== 200) throw new Error(`${url}: ${r.status}`);
    return performance.now() - t;
  };
  // What an agent does during the day (share in %)
  const actions = [
    ['queue', 25, (c) => get(c, `/api/tickets?project=${pick(['IT', 'HR', 'FAC', 'FIN', 'LAB'])}&status=unresolved&sort=updated&page=1&pageSize=50`)],
    ['mine', 10, (c) => get(c, '/api/tickets?assignee=me&status=unresolved&sort=priority&page=1&pageSize=50')],
    ['open', 30, (c, k) => get(c, `/api/tickets/${pick(k)}`)],
    ['search', 15, (c) => get(c, `/api/tickets?q=${encodeURIComponent(`${pick(words)} ${pick(midWords)}`)}&page=1&pageSize=50`)],
    ['counts', 10, (c) => get(c, '/api/queues?project=IT')],
    ['reply', 10, (c, k) => post(c, `/api/tickets/${pick(k)}/comments`, { body: `Rückmeldung: ${pick(words)} geprüft, ${pick(midWords)} neu gestartet.`, internal: true })],
  ];
  // Only measured one at a time: a single very common word (finds a large share of all tickets)
  const extra = [['searchCommon', 0, (c) => get(c, `/api/tickets?q=${encodeURIComponent(pick(words))}&page=1&pageSize=50`)]];
  const wheel = actions.flatMap((a) => Array(a[1]).fill(a));
  const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p / 100 * s.length))]; };
  const sum = (a) => ({ n: a.length, median: pct(a, 50), p95: pct(a, 95), max: a.length ? Math.max(...a) : 0 });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // agents doing their work for `secs` seconds; pause = mean time between two clicks (0 = no pause)
  async function run(n, secs, pause) {
    const times = Object.fromEntries(actions.map((a) => [a[0], []]));
    let errors = 0; const errorKinds = {};
    const end = performance.now() + secs * 1000;
    const started = performance.now();
    await Promise.all(Array.from({ length: n }, async (_, i) => {
      const cookie = cookies[i % cookies.length];
      const own = keys[i % cookies.length];
      // spread the start, so not everyone clicks in the same second
      if (pause) await sleep(Math.random() * pause);
      while (performance.now() < end) {
        const [name, , fn] = pick(wheel);
        try { times[name].push(await fn(cookie, own)); } catch (e) { errors++; errorKinds[e.message] = (errorKinds[e.message] || 0) + 1; }
        // exponentially distributed pause (people do not click in a fixed rhythm)
        if (pause) await sleep(-Math.log(1 - Math.random()) * pause);
      }
    }));
    const elapsed = (performance.now() - started) / 1000;
    const all = Object.values(times).flat();
    return { agents: n, pauseMs: pause, seconds: elapsed, requests: all.length, perSecond: all.length / elapsed, errors, errorKinds, all: sum(all), byAction: Object.fromEntries(Object.entries(times).map(([k, v]) => [k, sum(v)])) };
  }

  // 1. one after another
  const single = {};
  for (const [name, , fn] of [...actions, ...extra]) {
    const times = [];
    for (let i = 0; i < 30; i++) times.push(await fn(cookies[0], keys[0]));
    single[name] = sum(times);
  }
  // 2. working day: many agents, each with a pause between clicks
  const day = [];
  for (const n of levels) day.push(await run(n, seconds, think));
  // 3. stress: agents clicking without any pause – the most the server manages per second
  const stress = clients ? await run(clients, seconds, 0) : null;
  parentPort.postMessage({ single, day, stress });
} else {
  await main();
}

async function main() {
  const T = arg('tickets', 100000);
  const C = arg('comments', 3);
  const AGENTS = Math.max(1, arg('agents', 40));
  const CLIENTS = arg('clients', 50);
  const SECONDS = Math.max(1, arg('seconds', 60));
  const THINK = Math.max(1, arg('think', 10)) * 1000;
  const levelsArg = process.argv.find((x) => x.startsWith('--levels='));
  const LEVELS = (levelsArg ? levelsArg.split('=')[1] : '50,100,200').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'helfi-loadtest-'));
  process.env.HELFI_DATA_DIR = dataDir;
  process.env.HELFI_SETUP_TOKEN = 'loadtest';
  process.env.HELFI_LOG_LEVEL = 'error';
  const log = (...a) => console.log(...a);
  const t0 = performance.now();
  const secs = (from) => ((performance.now() - from) / 1000).toFixed(1);
  let server; let db;
  try {
    const { openDatabase, optimizeDatabase } = await import('../src/db.js');
    const { initMasterKey } = await import('../src/lib/crypto.js');
    const { createApp } = await import('../src/app.js');
    const { paths } = await import('../src/config.js');
    initMasterKey();
    db = await openDatabase(paths.db);
    // --slow: note every database call of the server that takes longer than 200 ms (what blocks it)
    const slowSql = [];
    const watchSql = process.argv.includes('--slow');
    if (watchSql) {
      const proto = Object.getPrototypeOf(db.prepare('SELECT 1'));
      for (const m of ['run', 'get', 'all', 'iterate']) {
        const orig = proto[m];
        proto[m] = function (...a) {
          const t = performance.now();
          try { return orig.apply(this, a); } finally {
            const d = performance.now() - t;
            if (d > 200) slowSql.push({ ms: Math.round(d), at: new Date().toISOString().slice(11, 19), sql: this.source.replace(/\s+/g, ' ').slice(0, 160) });
          }
        };
      }
      for (const m of ['pragma', 'exec']) {
        const orig = db[m].bind(db);
        db[m] = (...a) => {
          const t = performance.now();
          try { return orig(...a); } finally {
            const d = performance.now() - t;
            if (d > 200) slowSql.push({ ms: Math.round(d), at: new Date().toISOString().slice(11, 19), sql: `${m} ${String(a[0]).slice(0, 150)}` });
          }
        };
      }
    }
    const { app, ctx } = createApp(db);
    // Requests come from this machine: counts as internal network (no second factor for the test agents)
    ctx.settings.set('mfa.internalNetworks', '127.0.0.1, ::1');
    server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (cookie, method, url, body, retry = true) => {
      // A keep-alive connection that sat idle while the data was generated may be closed: try once more
      const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', 'X-Helfi-Request': '1', cookie }, body: body === undefined ? undefined : JSON.stringify(body) })
        .catch((e) => { if (retry && e.cause?.code === 'ECONNRESET') return null; throw e; });
      if (!r) return call(cookie, method, url, body, false);
      const sc = r.headers.get('set-cookie');
      return { status: r.status, body: await r.json().catch(() => ({})), cookie: sc ? sc.split(';')[0] : cookie };
    };
    const pw = 'Lasttest-Passwort-2026';
    const setup = await call('', 'POST', '/api/setup', { token: 'loadtest', username: 'admin', password: pw, projectKey: 'IT', projectName: 'IT' });
    if (setup.status !== 200) throw new Error(`setup: ${setup.status}`);
    const admin = setup.cookie;

    // ---------- Projects, agents, reporters ----------
    const projects = [['IT', 'IT'], ['HR', 'Personal'], ['FAC', 'Haustechnik'], ['FIN', 'Finanzen'], ['LAB', 'Labore']];
    for (const [key, name] of projects.slice(1)) {
      const r = await call(admin, 'POST', '/api/projects', { key, name });
      if (r.status !== 201 && r.status !== 200) throw new Error(`project ${key}: ${r.status}`);
    }
    const proj = db.prepare('SELECT id, key FROM projects ORDER BY id').all();
    const agentIds = [];
    for (let i = 1; i <= AGENTS; i++) {
      const r = await call(admin, 'POST', '/api/users', { username: `agent${i}`, displayName: `Bearbeiter ${i}`, email: `agent${i}@firma.local`, role: 'user', password: pw });
      if (!r.body.user) throw new Error(`agent ${i}: ${r.status}`);
      agentIds.push(r.body.user.id);
    }
    // Every agent works on 1–2 projects; agent1 on all of them (the one measured one after another)
    const agentsOf = new Map(proj.map((p) => [p.id, []]));
    const addAgent = db.prepare("INSERT OR IGNORE INTO project_agents(project_id,user_id,source) VALUES(?,?,'manual')");
    agentIds.forEach((id, i) => {
      const own = i === 0 ? proj : [proj[i % proj.length], proj[(i * 3 + 1) % proj.length]];
      for (const p of own) { addAgent.run(p.id, id); if (!agentsOf.get(p.id).includes(id)) agentsOf.get(p.id).push(id); }
    });
    const REPORTERS = 2000;
    const addUser = db.prepare("INSERT INTO users(username,display_name,email,role,source) VALUES(?,?,?,'user','local')");
    const reporters = db.transaction(() => Array.from({ length: REPORTERS }, (_, i) => Number(addUser.run(`mitarbeiter${i + 1}`, `Mitarbeiter ${i + 1}`, `mitarbeiter${i + 1}@firma.local`).lastInsertRowid)))();

    // ---------- Tickets, comments, history (generated, spread over five years) ----------
    const words = ['Drucker', 'Laptop', 'VPN', 'Passwort', 'Outlook', 'Monitor', 'Netzwerk', 'Zugang', 'Software', 'Lizenz', 'Telefon', 'Freigabe', 'Server', 'Backup', 'Scanner', 'Beamer', 'Konto', 'Postfach', 'Teams', 'WLAN',
      'Heizung', 'Schlüssel', 'Raum', 'Bestellung', 'Rechnung', 'Urlaub', 'Vertrag', 'Labor', 'Gerät', 'Zentrifuge', 'Kühlschrank', 'Messung', 'Termin', 'Dienstreise', 'Antrag', 'Fehler', 'Update', 'Anmeldung', 'Zertifikat', 'Datenbank'];
    const verbs = ['funktioniert nicht', 'ist langsam', 'meldet einen Fehler', 'fehlt', 'muss eingerichtet werden', 'wird benötigt', 'startet nicht', 'ist gesperrt', 'zeigt nichts an', 'bitte prüfen'];
    const filler = 'seit heute morgen bitte dringend im Büro im zweiten Stock mehrere Kollegen betroffen nach dem Neustart weiterhin auch am Nachmittag kein Zugriff auf die Ablage Fehlermeldung siehe Anhang danke für die Hilfe Rückfrage zum Stand'.split(' ');
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    // Real texts use thousands of words, a few very often and most rarely (Zipf). Generated from syllables,
    // so that a search finds a realistic share of the tickets and not nearly all of them.
    const syl = ['ab', 'ber', 'chen', 'da', 'ein', 'fel', 'ge', 'hal', 'in', 'ka', 'lan', 'mer', 'nor', 'ost', 'pro', 'ra', 'sch', 'ter', 'um', 'ver', 'wal', 'zug', 'stel', 'tung', 'keit', 'ung', 'heit', 'lich', 'mann', 'dorf'];
    const vocab = [...new Set([...filler, ...words, ...Array.from({ length: 12000 }, (_, i) => {
      let x = i + 7; let w = '';
      for (let k = 0; k < 2 + (i % 3); k++) { w += syl[x % syl.length]; x = Math.floor(x / syl.length) + k * 11 + i; }
      return w;
    })])];
    // Zipf: weight 1/rank – cumulative table, drawn by binary search
    const cum = []; let tot = 0;
    for (let r = 1; r <= vocab.length; r++) { tot += 1 / r; cum.push(tot); }
    const zipf = () => { const x = Math.random() * tot; let lo = 0; let hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; } return vocab[lo]; };
    const sentence = (n) => Array.from({ length: n }, () => (Math.random() < 0.06 ? pick(words) : zipf())).join(' ');
    const PRIOS = ['low', 'medium', 'medium', 'medium', 'high', 'highest'];
    const insTicket = db.prepare(`INSERT INTO tickets(project_id,number,title,description,type,status,priority,reporter_id,assignee_id,source,rank,created_at,updated_at,resolved_at,resolution)
      VALUES(?,?,?,?,'request',?,?,?,?,?,?,?,?,?,?)`);
    const insComment = db.prepare('INSERT INTO comments(ticket_id,author_id,body,internal,source,format,created_at) VALUES(?,?,?,?,?,?,?)');
    const insAct = db.prepare('INSERT INTO activity(ticket_id,user_id,action,field,old_value,new_value,created_at) VALUES(?,?,?,?,?,?,?)');
    const numbers = new Map(proj.map((p) => [p.id, 0]));
    const now = Date.now();
    const span = 5 * 365 * 86400000;
    const iso = (ms) => new Date(ms).toISOString();
    // Search terms of medium frequency (ranks 100–3000): typical words of a ticket text
    const midWords = vocab.slice(100, 3000).filter((w) => w.length >= 4);
    const tSeed = performance.now();
    let comments = 0;
    const BATCH = 5000;
    for (let start = 0; start < T; start += BATCH) {
      db.transaction(() => {
        for (let i = start; i < Math.min(T, start + BATCH); i++) {
          // IT gets the most tickets
          const p = Math.random() < 0.5 ? proj[0] : pick(proj.slice(1));
          const number = numbers.get(p.id) + 1; numbers.set(p.id, number);
          const created = now - span + Math.floor((i / T) * span) + Math.floor(Math.random() * 3600000);
          const age = now - created;
          // Older tickets are almost all done; the open ones are mostly from the last weeks
          const open = age < 30 * 86400000 ? Math.random() < 0.6 : Math.random() < 0.003;
          const status = open ? pick(['open', 'open', 'in_progress', 'waiting']) : 'done';
          const agents = agentsOf.get(p.id);
          const assignee = !open || Math.random() < 0.8 ? pick(agents) : null;
          const reporter = pick(reporters);
          let last = created;
          const n = Math.max(0, Math.round(C + (Math.random() - 0.5) * 2 * Math.min(C, 3)));
          const resolved = status === 'done' ? created + Math.floor(Math.random() * 10 * 86400000) + 3600000 : null;
          const info = insTicket.run(p.id, number, `${pick(words)} ${pick(verbs)}`, `${sentence(40 + Math.floor(Math.random() * 60))}.`, status, pick(PRIOS), reporter, assignee, Math.random() < 0.4 ? 'email' : 'web', -i, iso(created), iso(resolved || created), resolved ? iso(resolved) : null, resolved ? 'done' : null);
          const id = Number(info.lastInsertRowid);
          insAct.run(id, reporter, 'created', null, null, null, iso(created));
          for (let k = 0; k < n; k++) {
            last += Math.floor(Math.random() * 86400000) + 60000;
            const fromAgent = k % 2 === 0;
            insComment.run(id, fromAgent ? (assignee || pick(agents)) : reporter, sentence(15 + Math.floor(Math.random() * 50)), fromAgent && Math.random() < 0.15 ? 1 : 0, fromAgent ? 'web' : pick(['web', 'email']), 'md', iso(last));
            comments++;
          }
          if (resolved) insAct.run(id, assignee, 'status', 'status', 'open', 'done', iso(Math.max(resolved, last)));
        }
      })();
      process.stdout.write(`\r  Tickets: ${Math.min(T, start + BATCH).toLocaleString('de-DE')} / ${T.toLocaleString('de-DE')}`);
    }
    for (const [pid, n] of numbers) db.prepare('UPDATE projects SET next_number=? WHERE id=?').run(n + 1, pid);
    process.stdout.write('\n');
    db.pragma('wal_checkpoint(TRUNCATE)');
    // Statistics as a running installation has them (at startup and daily, src/db.js optimizeDatabase)
    optimizeDatabase(db, { initial: true });
    const seeded = secs(tSeed);

    // ---------- Sessions for the virtual agents ----------
    const cookies = [];
    for (let i = 1; i <= Math.min(AGENTS, 20); i++) {
      const r = await call('', 'POST', '/api/auth/login', { username: `agent${i}`, password: pw });
      if (r.status !== 200) throw new Error(`login agent${i}: ${r.status}`);
      cookies.push(r.cookie);
    }
    // Each virtual agent opens and answers tickets of its own projects
    const keyStmt = db.prepare("SELECT p.key || '-' || t.number k FROM tickets t JOIN projects p ON p.id=t.project_id JOIN project_agents a ON a.project_id=t.project_id AND a.user_id=? ORDER BY random() LIMIT 2000");
    const keys = agentIds.slice(0, cookies.length).map((id) => keyStmt.all(id).map((r) => r.k));

    // ---------- Measure ----------
    // Search index: built before measuring (a real installation keeps it current all the time)
    const tIdx = performance.now();
    // Search index: built in the background by its helper thread – wait for it before measuring
    await ctx.tickets.search.whenIndexed();
    const indexed = secs(tIdx);
    log(`  Measuring: single requests, then ${LEVELS.join(', ')} agents with pauses${CLIENTS ? `, then ${CLIENTS} without pause` : ''} (${SECONDS} s each) …`);
    // How long the server could not answer at all (event loop blocked), per phase in the worker's order
    const { monitorEventLoopDelay } = await import('node:perf_hooks');
    const lag = monitorEventLoopDelay({ resolution: 10 }); lag.enable();
    const result = await new Promise((resolve, reject) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { base, cookies, keys, words, midWords, seconds: SECONDS, clients: CLIENTS, levels: LEVELS, think: THINK } });
      w.once('message', resolve); w.once('error', reject);
    });
    lag.disable();
    const blocked = { p99: lag.percentile(99) / 1e6, max: lag.max / 1e6 };
    const fileSize = (f) => ['', '-wal'].map((x) => { try { return fs.statSync(f + x).size; } catch { return 0; } }).reduce((a, b) => a + b, 0);
    const size = fileSize(paths.db);
    const indexSize = fileSize(ctx.tickets.search.indexFile);
    const counts = db.prepare('SELECT (SELECT COUNT(*) FROM tickets) t, (SELECT COUNT(*) FROM comments) c, (SELECT COUNT(*) FROM activity) a, (SELECT COUNT(*) FROM users) u').get();

    // ---------- Report ----------
    const ms = (x) => `${x < 10 ? x.toFixed(1) : Math.round(x)} ms`;
    const label = { queue: 'Queue of a project (50 per page)', mine: 'My open tickets', open: 'Open a ticket', search: 'Search: topic word + ordinary word', searchCommon: 'Search: one very common word', counts: 'Queue counters (sidebar)', reply: 'Write a reply' };
    const row = (k, v) => log(`    ${label[k].padEnd(40)} ${ms(v.median).padStart(8)} ${ms(v.p95).padStart(8)}`);
    log('');
    log('Helfi.Space load test');
    log(`  Machine:  ${os.cpus().length} CPU cores (${os.cpus()[0]?.model?.trim() || 'unknown'}), ${Math.round(os.totalmem() / 2 ** 30)} GB RAM, Node ${process.versions.node}`);
    log(`  Data:     ${counts.t.toLocaleString('de-DE')} tickets, ${counts.c.toLocaleString('de-DE')} comments, ${counts.a.toLocaleString('de-DE')} history entries, ${counts.u.toLocaleString('de-DE')} users, 5 projects`);
    log(`  Database: ${(size / 2 ** 20).toFixed(0)} MB, search index ${(indexSize / 2 ** 20).toFixed(0)} MB (generated in ${seeded} s, index built in ${indexed} s)`);
    log(`  Server blocked: 99 % of the time under ${ms(blocked.p99)}, longest ${ms(blocked.max)}`);
    if (watchSql) {
      log(`  Database calls over 200 ms in the server: ${slowSql.length}`);
      for (const x of slowSql.sort((a, b) => b.ms - a.ms).slice(0, 15)) log(`    ${String(x.ms).padStart(6)} ms  ${x.at}  ${x.sql}`);
    }
    log('');
    log('  One request at a time (30 each)            median     95 %');
    for (const [k, v] of Object.entries(result.single)) row(k, v);
    for (const L of result.day) {
      log('');
      log(`  ${L.agents} agents at once, on average ${(L.pauseMs / 1000).toFixed(0)} s between two clicks, ${L.seconds.toFixed(0)} s`);
      log(`    ${L.requests.toLocaleString('de-DE')} requests (${L.perSecond.toFixed(1)} per second), errors: ${L.errors}${L.errors ? ` ${JSON.stringify(L.errorKinds)}` : ''}`);
      log(`    all requests                             ${ms(L.all.median).padStart(8)} ${ms(L.all.p95).padStart(8)}`);
      for (const [k, v] of Object.entries(L.byAction)) row(k, v);
    }
    if (result.stress) {
      const L = result.stress;
      log('');
      log(`  Stress: ${L.agents} agents clicking without any pause, ${L.seconds.toFixed(0)} s`);
      log(`    ${L.requests.toLocaleString('de-DE')} requests (${L.perSecond.toFixed(1)} per second – the most this machine manages), errors: ${L.errors}${L.errors ? ` ${JSON.stringify(L.errorKinds)}` : ''}`);
      log(`    all requests                             ${ms(L.all.median).padStart(8)} ${ms(L.all.p95).padStart(8)}`);
    }
    log('');
    log(`  Total time ${secs(t0)} s.`);
    if (process.argv.includes('--json')) log(JSON.stringify({ counts, sizeBytes: size, indexBytes: indexSize, ...result }));
  } finally {
    await new Promise((r) => (server ? server.close(() => r()) : r()));
    try { db?.close(); } catch { /* already closed */ }
    // --keep: leave the folder for further measurements (path is printed)
    if (process.argv.includes('--keep')) console.log(`  Kept: ${dataDir}`);
    else fs.rmSync(dataDir, { recursive: true, force: true });
  }
}
