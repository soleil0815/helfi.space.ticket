// Import from other ticket systems as a background job – the part that is the same for every source.
// Each source (Jira, Zammad, Znuny/OTRS, CSV …) provides an adapter that delivers projects,
// statuses/types for the mapping and the tickets in a common shape (see importTicket).
// - Projects are created (or merged into existing ones), ticket numbers stay the same where possible
// - Comments (internal ones stay internal) and attachments
// - Importing again updates already imported tickets instead of creating duplicates
// - NO emails are sent during the import
import { normalizeLabels, AGENT_OF_PROJECT } from '../tickets.js';
import { MAX_COMPONENTS, MAX_TICKET_COMPONENTS } from '../components.js';
import { log } from '../lib/log.js';
import { HttpError } from '../lib/http.js';
import { SourceError } from './http.js';
import { createKbWriter } from './kb-import.js';

export const STATUS_TARGETS = ['open', 'in_progress', 'waiting', 'done'];
export const TYPE_TARGETS = ['incident', 'request', 'task', 'question'];
// Numbers above this (e.g. date-based ticket numbers like 20261106100001) are not kept
export const MAX_KEPT_NUMBER = 9_999_999;

/** Suggested status mapping from status name and category (new | indeterminate | done | waiting) */
export function suggestStatus(name, category) {
  if (category === 'waiting') return 'waiting';
  if (/wait|warte|pending|hold|feedback|rückmeldung|blocked|blockiert|kunde|customer/i.test(name || '')) return 'waiting';
  if (category === 'done') return 'done';
  if (category === 'new') return 'open';
  if (category === 'indeterminate') return 'in_progress';
  return 'open';
}

/**
 * Resolution of a done ticket from the source: "Won't Do", "Declined", "Abgelehnt" … → rejected,
 * "Duplicate", "Duplikat" → duplicate, everything else → done. Also looks at the status name
 * (workflows with a status "Rejected"/"Abgelehnt").
 */
export function suggestResolution(resolutionName, statusName) {
  const n = `${resolutionName || ''} ${statusName || ''}`;
  if (/duplic|duplikat|doppelt/i.test(n)) return 'duplicate';
  if (/won'?t|declin|reject|abgelehnt|ablehn|not do|nicht umsetz|nicht durchf|cancel|abgebrochen|storn|invalid|ungültig/i.test(n)) return 'rejected';
  return 'done';
}

export function suggestType(name) {
  const n = String(name || '');
  if (/bug|incident|störung|fehler|problem|defect|outage|ausfall/i.test(n)) return 'incident';
  if (/question|frage/i.test(n)) return 'question';
  if (/task|aufgabe|story|epic|sub-?task|teilaufgabe|change|änderung|improvement|verbesserung/i.test(n)) return 'task';
  return 'request';
}

export function mapPriority(name) {
  // Words only: numbers mean different things (Zammad "2 normal", Znuny "2 low")
  const n = String(name || '').toLowerCase();
  if (/very high|sehr hoch|highest|blocker|critical|kritisch|höchste|urgent|dringend/.test(n)) return 'highest';
  if (/normal|medium|mittel/.test(n)) return 'medium';
  if (/high|major|hoch/.test(n)) return 'high';
  if (/lowest|low|minor|trivial|niedrig|gering/.test(n)) return 'low';
  return 'medium';
}

/** "IT-123" / "Service Desk" → target project key (uppercase letters/digits, starts with a letter, 2–10 characters) */
export function sanitizeProjectKey(key, prefix = 'J') {
  let k = String(key || '').toUpperCase()
    .replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß/g, 'SS')
    .replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z]/.test(k)) k = `${prefix}${k}`;
  return k.slice(0, 10).padEnd(2, 'X');
}

/** Date → ISO; invalid values → null (instead of aborting the whole ticket) */
export const iso = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/** "IT-123", "#31001", "4711" → wanted number (or null) */
export function wantedNumber(key) {
  const n = Number(String(key ?? '').split('-').pop().replace(/^#/, ''));
  return Number.isInteger(n) && n > 0 && n <= MAX_KEPT_NUMBER ? n : null;
}

/**
 * Ticket in the common shape (from an adapter):
 * { extId, extKey, number?, title, description, typeName, statusName, statusCategory, priorityName, labels[], component?, due,
 *   created, updated, resolved, reporter: {email, name}, assignee: {email, name, username, ref},
 *   comments?: async () => [{ extId, author: {email, name}, body, internal, created }],
 *   attachments?: async () => [{ extId, filename, mime, size, created, author, commentExtId?, internal?, load: async (maxBytes) => Buffer }] }
 *
 * Adapter: { sourceId, host, ticketSource ('jira' | 'import'), label,
 *   info() → { title, version, user }, projects() → [{ key, name }], inspect(keys) → { statuses: [{name, category}], types: [name], counts },
 *   count(key) → n | null, tickets(key) → async iterator }
 */
export function createImportCore({ db, tickets, users, kb = null }) {
  let job = null;

  const mapGet = db.prepare('SELECT local_id, imported_at FROM import_map WHERE source=? AND kind=? AND external_id=?');
  const mapSet = db.prepare(`INSERT INTO import_map(source,kind,external_id,local_id,external_key) VALUES(?,?,?,?,?)
    ON CONFLICT(source,kind,external_id) DO UPDATE SET local_id=excluded.local_id, external_key=excluded.external_key, imported_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')`);
  const mapDel = db.prepare('DELETE FROM import_map WHERE source=? AND kind=? AND external_id=?');

  function publicStatus() {
    if (!job) return null;
    const { adapter, promise, ...rest } = job;
    return rest;
  }

  /** Person → local mapping. With email: find an account or create an email contact. */
  function person(p) {
    if (!p) return null;
    const email = String(p.email || '').trim().toLowerCase();
    const name = p.name || email || '?';
    let u = email ? users.byEmail(email) : null;
    if (!u && email && /^[^\s@]+@[^\s@]+$/.test(email)) u = users.contactForEmail(email, name);
    return { id: u?.id ?? null, email: email || null, name };
  }

  /** Component by name in the project; created (without lead) if missing. Null if none given or the limit is reached. */
  function componentFor(projectId, name) {
    const n = String(name ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!n) return null;
    const found = db.prepare('SELECT id FROM components WHERE project_id=? AND name=?').get(projectId, n);
    if (found) return found.id;
    if (db.prepare('SELECT COUNT(*) c FROM components WHERE project_id=?').get(projectId).c >= MAX_COMPONENTS) return null;
    const pos = db.prepare('SELECT COALESCE(MAX(position),0)+1 n FROM components WHERE project_id=?').get(projectId).n;
    return db.prepare('INSERT INTO components(project_id,name,position) VALUES(?,?,?)').run(projectId, n, pos).lastInsertRowid;
  }

  /** Components by name (see componentFor), each once */
  const componentsFor = (projectId, names) => [...new Set((names || []).slice(0, MAX_TICKET_COMPONENTS).map((n) => componentFor(projectId, n)).filter(Boolean).map(Number))];
  const logComponents = (ticketId, userId, old, next) => db.prepare("INSERT INTO activity(ticket_id,user_id,action,field,old_value,new_value) VALUES(?,?,'changed','component',?,?)")
    .run(ticketId, userId, tickets.components.namesOf(old), tickets.components.namesOf(next));
  const inProject = (ticketId, projectId) => db.prepare('SELECT project_id FROM tickets WHERE id=?').pluck().get(ticketId) === projectId;
  /**
   * Up to 1.63 only the first component of a ticket was taken over. A later run adds the others, also
   * to tickets that did not change in the source – but never where the components were changed here
   * (history) or the ticket was moved to another project. Returns true if something was added.
   */
  function addMissingComponents(ticketId, projectId, names, userId) {
    if (!names || names.length < 2 || !inProject(ticketId, projectId)) return false;
    if (db.prepare("SELECT 1 FROM activity WHERE ticket_id=? AND (action='classified' OR (action='changed' AND field='component'))").get(ticketId)) return false;
    const old = tickets.components.idsOf(ticketId);
    const next = [...new Set([...old, ...componentsFor(projectId, names)])];
    if (next.length === old.length) return false;
    logComponents(ticketId, userId, old, next);
    tickets.components.setFor(ticketId, next);
    return true;
  }

  const agentCache = new Map();
  /** Assignee: an active account that works on the target project (admins, or the project's people) */
  function agentFor(p, projectId) {
    if (!p) return null;
    const cacheKey = `${projectId}\n${p.ref || p.username || p.email || p.name}`;
    if (agentCache.has(cacheKey)) return agentCache.get(cacheKey);
    let id = null;
    const email = String(p.email || '').toLowerCase();
    const agents = db.prepare(`SELECT * FROM users u WHERE u.active=1 AND ${AGENT_OF_PROJECT}`).all(projectId);
    const byMail = email && agents.find((a) => String(a.email || '').toLowerCase() === email);
    if (byMail) id = byMail.id;
    else {
      // Without email (some systems hide it): unique display name or username
      const candidates = agents.filter((a) => (p.name && a.display_name === p.name) || (p.username && a.username.toLowerCase() === String(p.username).toLowerCase()));
      if (candidates.length === 1) id = candidates[0].id;
    }
    agentCache.set(cacheKey, id);
    return id;
  }

  /** Numbers that tickets of this project had before and gave up when moved (determined once per import) */
  const movedCache = new Map();
  function movedAway(project) {
    if (!movedCache.has(project.id)) {
      const prefix = `${project.key}-`;
      const nums = db.prepare("SELECT old_value v FROM activity WHERE field='project' AND substr(old_value, 1, ?)=?").all(prefix.length, prefix)
        .map((r) => Number(r.v.slice(prefix.length))).filter((n) => Number.isInteger(n) && n > 0);
      movedCache.set(project.id, new Set(nums));
    }
    return movedCache.get(project.id);
  }

  async function importTicket(it, project, cfg) {
    const { adapter, statusMap, typeMap, options } = cfg;
    const source = adapter.sourceId;
    const extId = String(it.extId);
    const mapped = mapGet.get(source, 'issue', extId);
    let ticketId = mapped?.local_id ?? null;
    if (ticketId && !db.prepare('SELECT 1 FROM tickets WHERE id=?').get(ticketId)) {
      mapDel.run(source, 'issue', extId); // gone locally → create again
      ticketId = null;
    }

    const reporter = person(it.reporter);
    const assigneeId = agentFor(it.assignee, project.id);
    const statusName = it.statusName || '';
    const typeName = it.typeName || '';
    const values = {
      title: String(it.title || it.extKey || '—').slice(0, 255),
      description: String(it.description || '').slice(0, 100000),
      type: (Object.hasOwn(typeMap, typeName) && typeMap[typeName]) || suggestType(typeName),
      status: (Object.hasOwn(statusMap, statusName) && statusMap[statusName]) || suggestStatus(statusName, it.statusCategory),
      priority: mapPriority(it.priorityName),
      labels: normalizeLabels(it.labels || []),
      due: it.due ? String(it.due).slice(0, 10) : null,
      created: iso(it.created) || new Date().toISOString(),
      updated: iso(it.updated) || iso(it.created) || new Date().toISOString(),
      resolved: iso(it.resolved),
    };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.due || '')) values.due = null;
    if (values.status === 'done' && !values.resolved) values.resolved = values.updated;
    if (values.status !== 'done') values.resolved = null;
    values.resolution = values.status === 'done' ? suggestResolution(it.resolutionName, statusName) : null;

    const created = !ticketId;
    // Already imported and unchanged in the source since → do NOT overwrite local changes.
    // Without a change date from the source (e.g. a CSV without "updated" column) nothing shows a
    // change either: an already imported ticket stays as it is.
    const srcUpdated = iso(it.updated);
    const unchanged = !!ticketId && !!mapped?.imported_at && (!srcUpdated || srcUpdated <= mapped.imported_at);
    let caughtUp = false;
    db.transaction(() => {
      if (unchanged) { caughtUp = addMissingComponents(ticketId, project.id, it.components, cfg.userId); return; }
      // Components by name in the target project (created if missing, without lead – the admin adds that)
      const componentIds = componentsFor(project.id, it.components);
      if (ticketId) {
        // Record changed fields in the history (like a manual change) so nothing is overwritten without a trace
        const old = db.prepare('SELECT title, description, type, status, resolution, priority, labels, due_date, assignee_id, duplicate_of FROM tickets WHERE id=?').get(ticketId);
        const next = { title: values.title, description: values.description, type: values.type, status: values.status, resolution: values.resolution, priority: values.priority,
          labels: values.labels, due_date: values.due, assignee_id: assigneeId ?? old.assignee_id };
        const field = { due_date: 'dueDate', assignee_id: 'assignee' };
        const show = (col, v) => (col === 'assignee_id' ? (v ? db.prepare('SELECT display_name n FROM users WHERE id=?').get(v)?.n ?? null : null) : v);
        for (const col of Object.keys(next)) {
          if (String(old[col] ?? '') === String(next[col] ?? '')) continue;
          // Description: old and new text in the history, like a manual edit (can be restored from there)
          const [o, n] = col === 'description' ? [old[col] ?? '', next[col] ?? ''] : [show(col, old[col]), show(col, next[col])];
          db.prepare("INSERT INTO activity(ticket_id,user_id,action,field,old_value,new_value) VALUES(?,?,'changed',?,?,?)")
            .run(ticketId, cfg.userId, field[col] || col, o === null ? null : String(o), n === null ? null : String(n));
        }
        // Components as in the source (none there: the ones set here stay)
        const oldComps = tickets.components.idsOf(ticketId);
        if (componentIds.length && inProject(ticketId, project.id) && (componentIds.length !== oldComps.length || componentIds.some((x) => !oldComps.includes(x)))) {
          logComponents(ticketId, cfg.userId, oldComps, componentIds);
          tickets.components.setFor(ticketId, componentIds);
        }
        // Closed differently in the source (e.g. rejected) instead of as a duplicate: also remove the
        // "duplicates" link to the previous original, as when re-resolving in Helfi.Space (on reopening
        // – resolution NULL – the link stays, as for a manual reopen)
        if (old.duplicate_of && values.resolution && values.resolution !== 'duplicate') {
          const gone = db.prepare("DELETE FROM ticket_links WHERE kind='duplicates' AND from_id=? AND to_id=?").run(ticketId, old.duplicate_of);
          if (gone.changes) {
            const keyOf = (id) => db.prepare("SELECT p.key || '-' || t.number k FROM tickets t JOIN projects p ON p.id=t.project_id WHERE t.id=?").get(id)?.k ?? null;
            const unlinked = db.prepare("INSERT INTO activity(ticket_id,user_id,action,field,old_value,new_value) VALUES(?,?,'unlinked',?,?,NULL)");
            unlinked.run(ticketId, cfg.userId, 'duplicates:out', keyOf(old.duplicate_of));
            unlinked.run(old.duplicate_of, cfg.userId, 'duplicates:in', keyOf(ticketId));
          }
        }
        db.prepare(`UPDATE tickets SET title=?, description=?, type=?, status=?, resolution=?,
          -- a local duplicate link only stays while the ticket is still closed as a duplicate
          duplicate_of=CASE WHEN ?='duplicate' THEN duplicate_of END, priority=?, labels=?, due_date=?, assignee_id=COALESCE(?,assignee_id),
          updated_at=MAX(updated_at, ?), resolved_at=? WHERE id=?`).run(
          values.title, values.description, values.type, values.status, values.resolution, values.resolution ?? null, values.priority, values.labels, values.due,
          assigneeId, values.updated, values.resolved, ticketId);
      } else {
        // Keep the number if it is free and never used in the target project: do not reuse numbers of
        // moved tickets (history "IT-11 → OPS-3"), otherwise old references would point to a different ticket
        const wanted = it.number !== undefined ? (Number.isInteger(it.number) && it.number > 0 && it.number <= MAX_KEPT_NUMBER ? it.number : null) : wantedNumber(it.extKey);
        let number = wanted && !movedAway(project).has(wanted)
          && !db.prepare('SELECT 1 FROM tickets WHERE project_id=? AND number=?').get(project.id, wanted) ? wanted : null;
        if (number === null) number = db.prepare('UPDATE projects SET next_number=next_number+1 WHERE id=? RETURNING next_number-1 n').get(project.id).n;
        db.prepare('UPDATE projects SET next_number=MAX(next_number, ?) WHERE id=?').run(number + 1, project.id);
        const info = db.prepare(`INSERT INTO tickets(project_id,number,title,description,type,status,resolution,priority,reporter_id,reporter_email,reporter_name,
          assignee_id,labels,due_date,source,rank,created_at,updated_at,resolved_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
          project.id, number, values.title, values.description, values.type, values.status, values.resolution, values.priority,
          reporter?.id ?? null, reporter?.email ?? null, reporter?.name ?? null, assigneeId, values.labels, values.due, adapter.ticketSource || 'import',
          new Date(values.created).getTime() / 1e6, values.created, values.updated, values.resolved);
        ticketId = info.lastInsertRowid;
        tickets.components.setFor(ticketId, componentIds);
        const unmapped = it.assignee && !assigneeId ? (it.assignee.name || it.assignee.username || '') : null;
        db.prepare("INSERT INTO activity(ticket_id,user_id,action,old_value,new_value,created_at) VALUES(?,?,'imported',?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))")
          .run(ticketId, cfg.userId, String(it.extKey || extId), unmapped);
      }
      mapSet.run(source, 'issue', extId, ticketId, String(it.extKey || extId));
    })();
    job.counts[unchanged && !caughtUp ? 'unchanged' : created ? 'created' : 'updated']++;
    const label = it.extKey || extId;

    if (options.comments && it.comments) {
      for (const c of await it.comments()) {
        if (mapGet.get(source, 'comment', String(c.extId))) continue;
        const author = person(c.author);
        const body = String(c.body || '').slice(0, 100000).trim() || '(leer)';
        db.transaction(() => {
          const info = db.prepare(`INSERT INTO comments(ticket_id,author_id,author_email,author_name,body,internal,source,created_at)
            VALUES(?,?,?,?,?,?,?,?)`).run(ticketId, author?.id ?? null, author?.email ?? null, author?.name ?? null, body,
            c.internal ? 1 : 0, adapter.ticketSource || 'import', iso(c.created) || values.created);
          mapSet.run(source, 'comment', String(c.extId), info.lastInsertRowid, label);
        })();
        job.counts.comments++;
      }
    }

    if (options.attachments && it.attachments) {
      const maxBytes = (options.maxAttachmentMb || 50) * 1024 * 1024;
      for (const a of await it.attachments()) {
        if (mapGet.get(source, 'attachment', String(a.extId))) continue;
        if (a.size > maxBytes) { job.counts.skippedAttachments++; addError(`${label}: Anhang „${a.filename}“ zu groß (${Math.round(a.size / 1048576)} MB)`); continue; }
        // Files of a comment belong to it – those of internal notes stay internal (no comment → skip)
        const commentId = a.commentExtId ? (mapGet.get(source, 'comment', String(a.commentExtId))?.local_id ?? null) : null;
        if (a.internal && !commentId) { job.counts.skippedAttachments++; continue; }
        try {
          const buffer = await a.load(maxBytes);
          if (buffer.length > maxBytes) throw new SourceError('zu groß', 413);
          const author = person(a.author);
          const attId = tickets.addAttachment(ticketId, { filename: String(a.filename || 'datei').slice(0, 255), mime: a.mime, buffer, createdAt: iso(a.created) }, author?.id ?? null, commentId, { silent: true });
          mapSet.run(source, 'attachment', String(a.extId), attId, label);
          job.counts.attachments++;
        } catch (e) {
          job.counts.skippedAttachments++;
          addError(`${label}: Anhang „${a.filename}“: ${e.message}`);
        }
      }
    }
  }

  function addError(msg) {
    job.errors.push(msg);
    if (job.errors.length > 200) job.errors.shift();
    log.warn(`Import: ${msg}`);
  }

  async function run(cfg) {
    const { adapter, projects } = cfg;
    try {
      for (const p of projects) {
        if (job.cancelRequested) break;
        const entry = job.projects.find((x) => x.key === p.key);
        entry.state = 'running';
        let project = tickets.projects.get(p.targetKey);
        if (!project) {
          tickets.projects.create({ key: p.targetKey, name: p.name || p.targetKey, description: `Importiert von ${adapter.host} (${p.name || p.key})` });
          project = tickets.projects.get(p.targetKey);
        }
        try { entry.total = await adapter.count(p.key); } catch { entry.total = null; }
        for await (const it of adapter.tickets(p.key, cfg.options)) {
          if (job.cancelRequested) break;
          job.current = String(it.extKey || it.extId);
          // The adapter could not read this ticket (e.g. HTTP 500 for its articles): count it, go on
          if (it.fetchError) {
            job.counts.failed++;
            addError(`${job.current}: ${it.fetchError.message}`);
            entry.done++;
            continue;
          }
          try {
            await importTicket(it, project, cfg);
          } catch (e) {
            job.counts.failed++;
            addError(`${job.current}: ${e.message}`);
            if (e instanceof SourceError && (e.status === 401 || e.status === 403)) throw e;
          }
          entry.done++;
        }
        entry.state = job.cancelRequested ? 'cancelled' : 'done';
      }
      job.state = job.cancelRequested ? 'cancelled' : 'done';
    } catch (e) {
      job.state = 'failed';
      // The project that was being imported must not stay "running"
      for (const x of job.projects) if (x.state === 'running') x.state = 'failed';
      addError(e.message);
    } finally {
      job.current = null;
      job.adapter = null; // do not keep credentials in memory any longer
      job.finishedAt = new Date().toISOString();
      log.info(`Import finished (${job.state})`, job.counts);
    }
  }

  /** Knowledge import: the chosen spaces/categories of the source, each into a project of the knowledge base */
  async function runKb(cfg) {
    const { adapter, spaces, options, userId } = cfg;
    const user = users.byId(userId);
    const writer = createKbWriter({ db, kb, user, adapter, options, counts: job.counts, error: addError });
    try {
      for (const sp of spaces) {
        if (job.cancelRequested) break;
        const entry = job.projects.find((x) => x.key === sp.key);
        entry.state = 'running';
        entry.total = sp.count ?? null;
        try {
          for await (const it of adapter.kb.articles(sp.key, { ...options, language: sp.language || options.language })) {
            if (job.cancelRequested) break;
            job.current = String(it.title || it.extId).slice(0, 120);
            if (it.fetchError) { job.counts.failed++; addError(`${job.current}: ${it.fetchError.message}`); entry.done++; continue; }
            try {
              await writer.article(it, { projectId: sp.projectId });
            } catch (e) {
              job.counts.failed++;
              addError(`${job.current}: ${e.message}`);
              if (e instanceof SourceError && (e.status === 401 || e.status === 403)) throw e;
            }
            entry.done++;
          }
          entry.state = job.cancelRequested ? 'cancelled' : 'done';
        } catch (e) {
          entry.state = 'failed';
          if (e instanceof SourceError && (e.status === 401 || e.status === 403)) throw e;
          job.counts.failed++;
          addError(`${sp.name || sp.key}: ${e.message}`);
        }
      }
      // links and the page tree also for what was imported before a cancel
      writer.finish();
      job.state = job.cancelRequested ? 'cancelled' : 'done';
    } catch (e) {
      try { writer.finish(); } catch { /* keep the first error */ }
      job.state = 'failed';
      for (const x of job.projects) if (x.state === 'running') x.state = 'failed';
      addError(e.message);
    } finally {
      job.current = null;
      job.adapter = null;
      job.finishedAt = new Date().toISOString();
      log.info(`Knowledge import finished (${job.state})`, job.counts);
    }
  }

  return {
    status: publicStatus,
    running: () => job?.state === 'running',

    /** Test the connection and list projects */
    async connect(adapter, extra = {}) {
      const [info, projects] = await Promise.all([adapter.info(), adapter.projects()]);
      const prefix = adapter.keyPrefix || 'J';
      return {
        ...extra,
        server: { title: info?.title || '', version: info?.version || '', ...(info?.deploymentType ? { deploymentType: info.deploymentType } : {}) },
        user: info?.user || '',
        projects: projects.map((p) => {
          const suggestedKey = sanitizeProjectKey(p.suggestKey || p.key, prefix);
          return { key: String(p.key), name: p.name, count: p.count ?? undefined, suggestedKey, exists: !!tickets.projects.get(suggestedKey) };
        }),
      };
    },

    /** Statuses/types of the selected projects with mapping suggestions */
    async inspect(adapter, projectKeys) {
      const r = await adapter.inspect(projectKeys);
      return {
        statuses: r.statuses.map((s) => ({ name: s.name, category: s.category, suggested: suggestStatus(s.name, s.category) })),
        types: r.types.map((name) => ({ name, suggested: suggestType(name) })),
        counts: r.counts,
      };
    },

    start(adapter, { projects, statusMap = {}, typeMap = {}, options = {} }, userId) {
      if (job && job.state === 'running') throw new HttpError(409, 'err.importRunning');
      if (!Array.isArray(projects) || !projects.length) throw new HttpError(400, 'err.badRequest', 'projects');
      const prefix = adapter.keyPrefix || 'J';
      const clean = projects.slice(0, 500).map((p) => ({ key: String(p.key).slice(0, 200), name: String(p.name || p.key).slice(0, 120), targetKey: sanitizeProjectKey(p.targetKey || p.key, prefix) }));
      const sMap = Object.fromEntries(Object.entries(statusMap).filter(([, v]) => STATUS_TARGETS.includes(v)));
      const tMap = Object.fromEntries(Object.entries(typeMap).filter(([, v]) => TYPE_TARGETS.includes(v)));
      agentCache.clear();
      movedCache.clear();
      job = {
        id: Date.now().toString(36),
        state: 'running',
        source: adapter.sourceId,
        kind: adapter.kind || 'jira',
        startedAt: new Date().toISOString(),
        finishedAt: null,
        current: null,
        cancelRequested: false,
        projects: clean.map((p) => ({ key: p.key, name: p.name, targetKey: p.targetKey, total: null, done: 0, state: 'waiting' })),
        counts: { created: 0, updated: 0, unchanged: 0, comments: 0, attachments: 0, skippedAttachments: 0, failed: 0 },
        errors: [],
        adapter,
      };
      const opts = { comments: options.comments !== false, attachments: options.attachments !== false, maxAttachmentMb: Math.min(1024, Math.max(1, Number(options.maxAttachmentMb) || 50)) };
      const done = run({ adapter, projects: clean, statusMap: sMap, typeMap: tMap, options: opts, userId });
      job.promise = done;
      return publicStatus();
    },

    /** Knowledge import: spaces/categories of the source with the languages it offers */
    async kbConnect(adapter, extra = {}) {
      if (!adapter.kb) throw new HttpError(400, 'err.badRequest', 'kb');
      const [info, spaces] = await Promise.all([adapter.kb.info ? adapter.kb.info() : adapter.info(), adapter.kb.spaces()]);
      const projects = db.prepare('SELECT id, key, name FROM projects WHERE archived=0 ORDER BY name').all();
      let defKey = '';
      try { defKey = JSON.parse(db.prepare("SELECT value FROM settings WHERE key='general.defaultProject'").get()?.value || '""'); } catch { /* not set */ }
      const defaultProjectId = projects.find((p) => p.key === defKey)?.id ?? db.prepare('SELECT MIN(id) id FROM projects WHERE archived=0').get()?.id ?? null;
      return {
        ...extra,
        server: { title: info?.title || '', version: info?.version || '' },
        user: info?.user || '',
        spaces: spaces.map((s) => ({ key: String(s.key), name: String(s.name || s.key), count: s.count ?? null, languages: s.languages || [], note: s.note || undefined })),
        projects,
        defaultProjectId,
      };
    },

    startKb(adapter, { spaces, options = {} }, userId) {
      if (job && job.state === 'running') throw new HttpError(409, 'err.importRunning');
      if (!adapter.kb || !kb) throw new HttpError(400, 'err.badRequest', 'kb');
      if (!Array.isArray(spaces) || !spaces.length) throw new HttpError(400, 'err.badRequest', 'spaces');
      const projectById = (id) => db.prepare('SELECT id, key FROM projects WHERE id=? AND archived=0').get(Number(id) || 0);
      const clean = spaces.slice(0, 500).map((s) => {
        const p = projectById(s.projectId);
        if (!p) throw new HttpError(400, 'err.kbProject');
        return { key: String(s.key).slice(0, 200), name: String(s.name || s.key).slice(0, 120), projectId: p.id, targetKey: p.key, count: Number.isFinite(s.count) ? s.count : null, language: s.language ? String(s.language).slice(0, 20) : null };
      });
      job = {
        id: Date.now().toString(36),
        state: 'running',
        what: 'kb',
        source: adapter.sourceId,
        kind: adapter.kind,
        startedAt: new Date().toISOString(),
        finishedAt: null,
        current: null,
        cancelRequested: false,
        projects: clean.map((s) => ({ key: s.key, name: s.name, targetKey: s.targetKey, total: s.count, done: 0, state: 'waiting' })),
        counts: { created: 0, updated: 0, unchanged: 0, skipped: 0, images: 0, skippedImages: 0, files: 0, skippedFiles: 0, failed: 0 },
        errors: [],
        adapter,
      };
      const opts = {
        drafts: options.drafts === true,
        attachments: options.attachments !== false,
        maxAttachmentMb: Math.min(1024, Math.max(1, Number(options.maxAttachmentMb) || 50)),
        lang: options.lang === 'en' ? 'en' : 'de',
        language: options.language ? String(options.language).slice(0, 20) : null,
      };
      job.promise = runKb({ adapter, spaces: clean, options: opts, userId });
      return publicStatus();
    },

    cancel() { if (job?.state === 'running') job.cancelRequested = true; return publicStatus(); },

    /** For tests: wait for completion */
    async wait() { if (job?.promise) await job.promise; return publicStatus(); },
  };
}
