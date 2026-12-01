// Saved filters: an agent saves the current list filters under a name (personal); admins can
// share one with all agents as a queue, the lead and deputy of a project with the agents of that project. Shown in the sidebar with a count, on phones as chips.
import { HttpError, notFound, forbidden, str, int } from './lib/http.js';
import { agentOn } from './auth/access.js';

// Only filters of the ticket list – nothing else gets stored or replayed
export const FILTER_KEYS = ['project', 'status', 'type', 'priority', 'assignee', 'reporter', 'participant', 'mentioned', 'waitingFor', 'label', 'overdue', 'resolvedDays', 'resolution', 'component', 'q', 'sort'];
export const MAX_PER_OWNER = 50;

/** "?status=open&x=1" or object → canonical query string with allowed keys only (sorted) */
export function normalizeQuery(q) {
  let params;
  if (q && typeof q === 'object' && !Array.isArray(q)) params = new URLSearchParams(Object.entries(q).map(([k, v]) => [k, str(v, 300)]));
  else params = new URLSearchParams(str(q, 2000).replace(/^\?/, ''));
  const out = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = (params.get(k) || '').trim().slice(0, 300);
    if (v) out.set(k, v);
  }
  return out.toString();
}

export function createSavedFilters(db, tickets) {
  const isAdmin = (u) => u.role === 'admin';
  // Three kinds: own (owner_id), shared with everyone (no owner, no project, admins) and shared with
  // one project (no owner, project_id: its lead and deputy decide, its agents see it)
  const project = (id) => db.prepare('SELECT id, key, name, lead_id, deputy_id, archived FROM projects WHERE id=?').get(int(id) || 0);
  const leads = (user, p) => !!p && !p.archived && (isAdmin(user) || p.lead_id === user.id || p.deputy_id === user.id);
  const kindOf = (r) => (r.owner_id !== null ? 'own' : r.project_id ? 'project' : 'all');
  /** The query of a project filter always names its project (with the current key) */
  const projectQuery = (query, p) => {
    const q = new URLSearchParams(normalizeQuery(query));
    q.set('project', p.key);
    return normalizeQuery(q.toString());
  };
  const out = (r, user) => {
    const p = r.project_id ? project(r.project_id) : null;
    const kind = kindOf(r);
    return {
      id: r.id, name: r.name, query: p ? projectQuery(r.query, p) : r.query, shared: r.owner_id === null, kind,
      project: p ? { id: p.id, key: p.key, name: p.name } : null, position: r.position,
      canEdit: kind === 'own' ? r.owner_id === user.id : kind === 'all' ? isAdmin(user) : leads(user, p),
    };
  };
  /** Shared with everyone, then project filters (projects the person works on, not archived), then own */
  const rows = (user) => db.prepare(`SELECT f.* FROM saved_filters f LEFT JOIN projects p ON p.id=f.project_id
    WHERE f.owner_id=? OR (f.owner_id IS NULL AND (f.project_id IS NULL OR p.archived=0))
    ORDER BY f.owner_id IS NOT NULL, f.project_id IS NOT NULL, lower(p.name), f.position, f.id`).all(user.id)
    .filter((r) => !r.project_id || agentOn(user, r.project_id));

  // Group of a filter for limits and order: [where, args]
  const group = (r) => (r.owner_id !== null ? ['owner_id=?', [r.owner_id]]
    : r.project_id ? ['owner_id IS NULL AND project_id=?', [r.project_id]] : ['owner_id IS NULL AND project_id IS NULL', []]);

  function own(user, id) {
    const r = db.prepare('SELECT * FROM saved_filters WHERE id=?').get(int(id) || 0);
    if (!r) throw notFound();
    const kind = kindOf(r);
    if (kind === 'own' && r.owner_id !== user.id) throw notFound();
    if (kind === 'project' && !agentOn(user, r.project_id)) throw notFound();
    if (kind === 'all' && !isAdmin(user)) throw forbidden();
    if (kind === 'project' && !leads(user, project(r.project_id))) throw forbidden();
    return r;
  }
  const cleanName = (v) => {
    const n = str(v, 60).trim().replace(/\s+/g, ' ');
    if (!n) throw new HttpError(400, 'err.filterName');
    return n;
  };

  /** Shared queues first, then project filters, then own filters – each with the current number of tickets */
  function list(user, { counts = true } = {}) {
    return rows(user).map((r) => {
      const f = out(r, user);
      if (counts) {
        try { f.count = tickets.count(user, Object.fromEntries(new URLSearchParams(f.query))); } catch { f.count = null; }
      }
      return f;
    });
  }

  /** shared: for everyone (admins); projectId: for the agents of one project (its lead/deputy, admins) */
  function create(user, { name, query, shared = false, projectId = null }) {
    let r = { owner_id: user.id, project_id: null };
    let q = normalizeQuery(query);
    if (projectId) {
      const p = project(projectId);
      if (!p || p.archived) throw new HttpError(400, 'err.filterProject');
      if (!leads(user, p)) throw forbidden();
      r = { owner_id: null, project_id: p.id };
      q = projectQuery(q, p);
    } else if (shared) {
      if (!isAdmin(user)) throw forbidden();
      r = { owner_id: null, project_id: null };
    }
    const [where, args] = group(r);
    if (db.prepare(`SELECT COUNT(*) n FROM saved_filters WHERE ${where}`).get(...args).n >= MAX_PER_OWNER) throw new HttpError(400, 'err.tooManyFilters');
    const pos = db.prepare(`SELECT COALESCE(MAX(position),0)+1 p FROM saved_filters WHERE ${where}`).get(...args).p;
    const info = db.prepare('INSERT INTO saved_filters(owner_id,project_id,name,query,position,created_by) VALUES(?,?,?,?,?,?)')
      .run(r.owner_id, r.project_id, cleanName(name), q, pos, user.id);
    return out(db.prepare('SELECT * FROM saved_filters WHERE id=?').get(info.lastInsertRowid), user);
  }

  function update(user, id, { name, query }) {
    const r = own(user, id);
    let q = query !== undefined ? normalizeQuery(query) : r.query;
    if (r.project_id && query !== undefined) q = projectQuery(q, project(r.project_id));
    db.prepare('UPDATE saved_filters SET name=?, query=? WHERE id=?').run(name !== undefined ? cleanName(name) : r.name, q, r.id);
    return out(db.prepare('SELECT * FROM saved_filters WHERE id=?').get(r.id), user);
  }

  function remove(user, id) {
    const r = own(user, id);
    db.prepare('DELETE FROM saved_filters WHERE id=?').run(r.id);
    return { ok: true };
  }

  /** New order within one group: own filters, shared ones (admins) or those of a project (its lead/deputy) */
  function reorder(user, ids, shared = false, projectId = null) {
    let r;
    if (projectId) {
      const p = project(projectId);
      if (!p || !agentOn(user, p.id)) throw notFound();
      if (!leads(user, p)) throw forbidden();
      r = { owner_id: null, project_id: p.id };
    } else if (shared) {
      if (!isAdmin(user)) throw forbidden();
      r = { owner_id: null, project_id: null };
    } else r = { owner_id: user.id, project_id: null };
    if (!Array.isArray(ids)) throw new HttpError(400, 'err.badRequest', 'ids');
    const [where, args] = group(r);
    const mine = db.prepare(`SELECT id FROM saved_filters WHERE ${where} ORDER BY position, id`).all(...args).map((x) => x.id);
    const wanted = [...new Set(ids.map((x) => int(x)).filter((x) => mine.includes(x)))];
    const order = [...wanted, ...mine.filter((x) => !wanted.includes(x))];
    const stmt = db.prepare('UPDATE saved_filters SET position=? WHERE id=?');
    db.transaction(() => order.forEach((fid, i) => stmt.run(i + 1, fid)))();
    return list(user, { counts: false });
  }

  /** Projects for which this person may share filters (lead/deputy; admins: all active ones) */
  function shareProjects(user) {
    return isAdmin(user)
      ? db.prepare('SELECT id, key, name FROM projects WHERE archived=0 ORDER BY lower(name)').all()
      : db.prepare('SELECT id, key, name FROM projects WHERE archived=0 AND (lead_id=? OR deputy_id=?) ORDER BY lower(name)').all(user.id, user.id);
  }

  return { list, create, update, remove, reorder, shareProjects };
}
