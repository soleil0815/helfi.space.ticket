// Ticket view (two columns) and "Create ticket" dialog
import { rememberTicket } from '../userdata.js';
import { api } from '../api.js';
import {
  h, mount, icon, avatar, lozenge, typeIcon, priorityIcon, fmtDate, relTime, fmtSize,
  richText, toast, modal, dropdown, field, select, copyWithToast,
} from '../dom.js';
import { peoplePicker } from '../peoplepicker.js';
import { diffView, diffLegend } from '../diffview.js';
import { t } from '../i18n.js';
import { state, navigate, route, refreshQueueCounts } from '../app.js';
import { openTemplatePicker, templateDialog, fillPlaceholders } from './canned.js';
import { setPageShortcuts, openPalette } from '../shortcuts.js';
import { enableImagePaste, replacePending } from '../paste.js';
import { withEmoji } from '../emoji.js';
import { mailView } from '../mailview.js';
import { activityFieldLabel, activityValue, componentReason, resolutionDetail, historyActor } from '../activity.js';
import { openResolveDialog, openDoneDialog } from './resolve.js';
import { linksSection, linkLabel } from './links.js';
import { majorBanner } from './major.js';
import { slaChip } from './sla.js';
import { problemSection, problemHint, createProblemButton } from './problem.js';
import { changeSection, changeApprovalBox } from './change.js';
import { kbSuggestions, kbFromTicketButton } from './kb.js';
import { catalogApprovalBox } from './catalog.js';
import { ciSection } from './cmdb.js';
import { ratingBox } from './survey.js';
import { aiSummarySection, aiComposerTools, editorField, forgetSummary } from '../aiassist.js';
import { createCommentField, commentView } from '../commentfield.js';
import { toMarkdown } from '../kbdoc.js';

const STATUSES = ['open', 'in_progress', 'waiting', 'done'];
import { TYPES, typesFor } from '../types.js';
import { projectComponents, componentNames } from '../components.js';
const PRIOS = ['highest', 'high', 'medium', 'low'];
/** Agents who may get this ticket: those of its project (the ticket says which) */
const assignable = (tk) => (Array.isArray(tk.assignableIds) ? state.agents.filter((a) => tk.assignableIds.includes(a.id)) : state.agents);

export async function renderTicket(content, key) {
  let tk = (await api.ticket(key)).ticket;
  rememberTicket(tk); // suggestions of the search field
  // Opening the ticket marks my mentions as seen: update the "Mentions me" count
  if (tk.comments?.some((c) => c.mentionsMe)) setTimeout(() => refreshQueueCounts(), 300);
  let linksEl = null; // links section (agents) – its form also opens from the button in the side panel
  // Navigated away meanwhile (route() has rebuilt): no longer set shortcuts, title or URL
  if (!content.isConnected) return;
  if (tk.key !== key) history.replaceState({}, '', `/browse/${tk.key}`);
  document.title = `[${tk.key}] ${tk.title} – Helfi.Space`;
  // Agent tools only for tickets of the agent's projects (elsewhere: their own request, as a user)
  const agent = !!tk.agentView;
  // While a request waits for or holds an approval its text is fixed for the reporter (the server refuses too)
  const approvalLocked = !!tk.approval && ['pending', 'approved'].includes(tk.approval.state);
  // (also when the reporter is an agent: someone else corrects an approved text)
  const canEditText = tk.reporter?.id === state.user.id ? !approvalLocked : agent;
  let tab = 'comments';
  // Components of the ticket's project (agents; empty list = field hidden unless one is set)
  let comps = agent ? await projectComponents(tk.projectId) : [];
  if (!content.isConnected) return;
  // A new ticket may still be with the AI (component detection runs in the background): look once more
  if (agent && state.boot.aiFeatures?.classify && comps.length && !tk.components.length && !tk.componentSuggestion && Date.now() - new Date(tk.createdAt).getTime() < 120000) {
    setTimeout(() => { if (content.isConnected && !tk.components.length && !tk.componentSuggestion) refresh().catch(() => {}); }, 8000);
  }

  const save = async (patch) => {
    try {
      tk = { ...tk, ...(await api.updateTicket(tk.key, patch)).ticket };
      // Moved to a project the person does not work on: it is gone from their view – back to the list
      if (patch.projectId && !state.isAgentOf(tk.projectId)) {
        toast(t('ticket.movedAway', { key: tk.key, project: tk.projectName }), 'success');
        navigate('/issues');
        return;
      }
      // New key after project change → update URL
      if (content.isConnected && location.pathname !== `/browse/${tk.key}`) history.replaceState({}, '', `/browse/${tk.key}`);
      await refresh();
    } catch (e) { toast(e.message, 'error'); }
  };
  const refresh = async () => {
    tk = (await api.ticket(tk.key)).ticket;
    if (agent) comps = await projectComponents(tk.projectId); // project may have changed
    draw();
  };

  // ---------- Building blocks ----------
  function titleEl() {
    const el = h('h1.ticket-title', { tabindex: canEditText ? 0 : -1, class: canEditText ? 'editable' : '' }, tk.title);
    if (!canEditText) return el;
    const edit = () => {
      const input = h('input.title-input', { value: tk.title, maxLength: 255 });
      let finished = false; // Esc removes the field – the following “blur” must not save anymore
      const done = async (commit) => {
        if (finished) return;
        finished = true;
        if (commit && input.value.trim() && input.value.trim() !== tk.title) await save({ title: input.value.trim() });
        else draw();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
      input.addEventListener('blur', () => done(true));
      el.replaceWith(input);
      input.focus();
      input.select();
    };
    el.addEventListener('click', edit);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') edit(); });
    return el;
  }

  function descriptionEl() {
    // HTML email: toggle “Formatted | Text”; editing happens in the text version
    if (tk.descriptionHtml) return mailView(plainDescriptionEl, `/api/tickets/${encodeURIComponent(tk.key)}/mail-html`);
    return plainDescriptionEl();
  }

  function plainDescriptionEl() {
    const box = h('div.desc', { class: canEditText ? 'editable' : '', tabindex: canEditText ? 0 : -1 },
      tk.description ? richText(tk.description) : h('p.placeholder', canEditText ? t('ticket.noDescription') : t('app.emptyValue')));
    if (!canEditText) return box;
    const edit = () => {
      const ta = h('textarea.desc-input', { rows: Math.min(20, Math.max(6, tk.description.split('\n').length + 2)) }, tk.description);
      ta.value = tk.description;
      enableImagePaste(ta, { upload: (files) => api.upload(tk.key, files, { draft: true }) });
      const wrap = h('div.desc-edit', withEmoji(ta), h('div.actions',
        h('button.btn.btn-primary', { type: 'button', onclick: () => save({ description: ta.value }) }, t('app.save')),
        h('button.btn.btn-subtle', { type: 'button', onclick: () => draw() }, t('app.cancel'))));
      box.replaceWith(wrap);
      ta.focus();
    };
    box.addEventListener('click', (e) => { if (!e.target.closest('a')) edit(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === box) edit(); });
    return box;
  }

  function attachmentsEl() {
    const input = h('input', { type: 'file', multiple: true, hidden: true, onchange: () => uploadFiles(input.files) });
    const list = tk.attachments.map((a) => {
      const isImg = /^image\/(png|jpeg|gif|webp)$/.test(a.mime);
      return h('div.attachment',
        h('a.attachment-thumb', { href: `/api/attachments/${a.id}`, target: '_blank', rel: 'noopener' },
          isImg ? h('img', { src: `/api/attachments/${a.id}`, alt: a.filename, loading: 'lazy' }) : icon('file')),
        h('div.attachment-meta',
          h('a', { href: `/api/attachments/${a.id}?download=1`, title: a.filename }, a.filename),
          h('span.muted', `${fmtSize(a.size)} · ${relTime(a.createdAt)}`)),
        agent ? h('button.btn-icon.small', {
          type: 'button', title: t('app.delete'),
          onclick: async () => { if (confirm(t('app.confirmDelete'))) { await api.deleteAttachment(a.id); refresh(); } },
        }, icon('trash')) : null);
    });
    return h('section.ticket-section', { 'data-attachments-section': '' },
      h('div.section-head', h('h3', t('ticket.attachments'), tk.attachments.length ? h('span.count', tk.attachments.length) : null),
        h('button.btn.btn-subtle.small', { type: 'button', onclick: () => input.click() }, icon('paperclip'), t('ticket.addAttachment'))),
      input,
      list.length ? h('div.attachments', list) : null);
  }

  async function uploadFiles(files) {
    if (!files?.length) return;
    try { await api.upload(tk.key, [...files]); await refresh(); }
    catch (e) { toast(e.message, 'error'); }
  }

  function activityEl() {
    const tabs = h('div.tabs', [['comments', t('ticket.comments')], ...(agent ? [['history', t('ticket.history')], ['all', t('ticket.all')]] : [])]
      .map(([id, label]) => h('button.tab', { type: 'button', class: tab === id ? 'active' : '', onclick: () => { tab = id; draw(); } }, label)));

    const items = [];
    if (tab !== 'history') for (const c of tk.comments) items.push({ at: c.createdAt, el: commentEl(c) });
    if (tab !== 'comments') for (const a of tk.activity) items.push({ at: a.createdAt, el: historyEl(a) });
    // Order per person (profile or the switch here): newest first (default) or oldest first like a chat
    const oldest = () => state.user.activityOrder === 'oldest';
    items.sort((a, b) => (a.at < b.at ? 1 : -1));
    if (oldest()) items.reverse();

    const list = items.length ? h('div.activity', items.map((i) => i.el)) : h('p.muted', t('ticket.noComments'));
    const box = tab !== 'history' ? composer() : null;
    const orderBtn = h('button.btn.btn-subtle.small.activity-order', { type: 'button', 'data-activity-order': '' });
    const section = h('section.ticket-section', h('h3', t('ticket.activity')), h('div.activity-bar', tabs, orderBtn));
    // The reply box always stays on top, the entries below in the chosen order.
    // Switching only reorders the entries – a reply already being written stays as it is.
    if (box) section.append(box);
    section.append(list);
    const place = () => {
      const old = oldest();
      mount(orderBtn, icon('arrow-down', old ? '' : 'flip'), t(old ? 'ticket.order.oldest' : 'ticket.order.newest'));
      orderBtn.title = t('ticket.order.switch');
      // The visible text is the current state, the click reverses it: say both to screen readers
      orderBtn.setAttribute('aria-label', `${t(old ? 'ticket.order.oldest' : 'ticket.order.newest')} – ${t('ticket.order.switch')}`);
    };
    orderBtn.addEventListener('click', async () => {
      const prev = state.user.activityOrder;
      state.user.activityOrder = oldest() ? 'newest' : 'oldest';
      if (list.classList.contains('activity')) list.replaceChildren(...[...list.children].reverse());
      place();
      try { await api.updateMe({ activityOrder: state.user.activityOrder }); }
      catch (e) { state.user.activityOrder = prev; toast(e.message, 'error'); }
    });
    place();
    return section;
  }

  function commentEl(c) {
    const el = h('div.comment', { class: [c.internal ? 'internal' : '', c.mentionsMe ? 'mentions-me' : '', c.deleted ? 'deleted' : ''].filter(Boolean).join(' '), 'data-comment': String(c.id) },
      avatar(c.author, 'md'),
      h('div.comment-main',
        h('div.comment-head',
          h('strong', c.author.displayName),
          c.internal ? h('span.badge.badge-internal', icon('lock'), t('ticket.internal')) : null,
          c.source === 'email' && !c.deleted ? h('span.badge', icon('mail'), t('source.email')) : null,
          agent && c.author.automation ? h('span.badge.badge-automation', { 'data-automation-badge': '' }, icon('sliders'), t('auto.badge')) : null,
          h('span.muted', { title: fmtDate(c.createdAt) }, relTime(c.createdAt)),
          c.edited ? h('span.muted.comment-edited', { title: t('comment.editedAt', { when: fmtDate(c.edited) }), 'data-comment-edited': '' }, `· ${t('comment.edited')}`) : null,
          c.canEdit ? h('button.btn-icon.small.comment-edit', {
            type: 'button', title: t('comment.edit'), 'aria-label': t('comment.edit'), 'data-comment-edit': '', onclick: () => editComment(c, el),
          }, icon('pencil')) : null,
          c.canDelete ? h('button.btn-icon.small.comment-delete', {
            type: 'button', title: t('comment.delete'), 'aria-label': t('comment.delete'), onclick: () => deleteCommentDialog(c, el),
          }, icon('trash')) : null),
        c.deleted ? deletedNote(c)
          : c.hasHtml ? mailView(() => richText(c.body), `/api/tickets/${encodeURIComponent(tk.key)}/mail-html?comment=${c.id}`) : commentView(c)));
    return el;
  }

  /**
   * Edit an own comment in place: the text becomes the formatted field, Save replaces it on the
   * server (no mail goes out), Cancel or Escape brings the old view back. Only this comment changes –
   * a reply being written further up stays as it is.
   */
  function editComment(c, el) {
    if (el.querySelector('[data-comment-editor]')) return;
    const view = el.querySelector('.comment-main > :last-child');
    // Older comments were plain text: turned into the article format, so the field shows them as written
    const value = c.format === 'md' ? c.body : toMarkdown(richText(c.body));
    const field = createCommentField({
      value, label: t('comment.edit'),
      onSubmit: () => save(),
      uploadImage: (f) => api.upload(tk.key, [f], { draft: true }).then((r) => `/api/attachments/${r.ids[0]}`),
      mention: agent ? { getKey: () => tk.key, isInternal: () => c.internal } : null,
    });
    const saveBtn = h('button.btn.btn-primary', { type: 'button', onclick: () => save() }, t('app.save'));
    const box = h('div.comment-editor', { 'data-comment-editor': '', onkeydown: (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close(); } } },
      field.el,
      !c.internal ? h('p.muted.small.comment-edit-hint', t('comment.editMailHint')) : null,
      h('div.actions', saveBtn, h('button.btn.btn-subtle', { type: 'button', onclick: () => close() }, t('app.cancel'))));
    view.replaceWith(box);
    // While editing, the pencil and the bin are out of the way (Save/Cancel decide)
    el.querySelectorAll('.comment-head .btn-icon').forEach((b) => b.setAttribute('hidden', ''));
    setTimeout(() => field.focus(), 0);
    function close(fresh) {
      field.mentions?.close(); field.destroy();
      const next = commentEl(fresh || c);
      el.replaceWith(next);
      next.querySelector('[data-comment-edit]')?.focus();
    }
    let sending = false;
    async function save() {
      if (sending) return;
      if (field.isEmpty()) { toast(t('comment.editEmpty'), 'error'); return; }
      sending = true; saveBtn.disabled = true;
      try {
        const { comment } = await api.editComment(tk.key, c.id, field.getValue(), 'md');
        tk.comments = tk.comments.map((x) => (x.id === c.id ? comment : x));
        if (comment.edited && comment.edited !== c.edited) tk.activity?.push({ id: 0, action: 'commentEdited', createdAt: comment.edited, user: { id: state.user.id, displayName: state.user.displayName } });
        // Pictures removed from the text are gone from the file list too
        if (tk.attachments.some((a) => a.commentId === c.id)) { const fresh = await api.ticket(tk.key).catch(() => null); if (fresh) { tk.attachments = fresh.ticket.attachments; document.querySelector('[data-attachments-section]')?.replaceWith(attachmentsEl()); } }
        // A summary shown may quote the old text – the server dropped it, so does the page
        const ai = document.querySelector('.ai-summary');
        forgetSummary(tk.key);
        if (ai) ai.replaceWith(aiSummarySection(tk));
        close(comment);
        toast(t('comment.editSaved'), 'success');
      } catch (e) { sending = false; saveBtn.disabled = false; toast(e.message, 'error'); }
    }
  }

  /** Placeholder of a deleted comment: who deleted it and when */
  function deletedNote(c) {
    return h('p.comment-deleted', { tabindex: '-1' }, icon('trash'), t('comment.deletedBy', { who: c.deleted.by?.displayName || '—', when: fmtDate(c.deleted.at) }));
  }

  function deleteCommentDialog(c, el) {
    const files = tk.attachments.filter((a) => a.commentId === c.id).length;
    const btn = h('button.btn.btn-danger', {
      type: 'button',
      onclick: async () => {
        btn.disabled = true;
        try {
          const { comment } = await api.deleteComment(tk.key, c.id);
          dlg.close();
          // Only this comment and the file list change – a reply being written stays as it is
          tk.comments = tk.comments.map((x) => (x.id === c.id ? comment : x));
          tk.attachments = tk.attachments.filter((a) => a.commentId !== c.id);
          tk.activity?.push({ id: 0, action: 'commentDeleted', createdAt: comment.deleted.at, user: { id: state.user.id, displayName: state.user.displayName } });
          const fresh = commentEl(comment);
          el.replaceWith(fresh);
          if (files) document.querySelector('[data-attachments-section]')?.replaceWith(attachmentsEl());
          // A summary shown may quote the deleted text – the server dropped it, so does the page
          const ai = document.querySelector('.ai-summary');
          forgetSummary(tk.key);
          if (ai) ai.replaceWith(aiSummarySection(tk));
          fresh.querySelector('.comment-deleted')?.focus();
          toast(t('comment.deleted'));
        } catch (e) { btn.disabled = false; toast(e.message, 'error'); }
      },
    }, icon('trash'), t('comment.delete'));
    const dlg = modal(t(c.internal ? 'comment.deleteTitleInternal' : 'comment.deleteTitle'), h('div',
      h('p', t('comment.deleteText')),
      files ? h('p', t('comment.deleteFiles', { n: files })) : null,
      !c.internal ? h('p.muted.small', t('comment.deleteMailHint')) : null),
    { footer: [h('span.spacer'), h('button.btn.btn-subtle', { type: 'button', onclick: () => dlg.close() }, t('app.cancel')), btn] });
  }

  async function showDescriptionChange(a) {
    try {
      const v = await api.descriptionVersion(tk.key, a.id);
      const diff = diffView(v.old, v.new);
      const old = h('details.prev-version', h('summary', t('ticket.previousVersion')), h('div.prev-text', richText(v.old || '—')));
      modal(t('ticket.descriptionChangeTitle', { who: v.user?.displayName || '—', when: fmtDate(v.createdAt) }),
        h('div', diffLegend(), diff || h('p.muted', t('kb.ver.same')), old), { wide: true });
    } catch (e) { toast(e.message, 'error'); }
  }

  function historyEl(a) {
    const fieldLabel = activityFieldLabel(a);
    const show = (v) => activityValue(a, v);
    return h('div.history',
      avatar(a.user, 'sm'),
      h('div',
        h('strong', historyActor(a)), ' ',
        t(`act.${a.action}`, { field: fieldLabel }),
        a.action === 'changed' && a.field !== 'description' ? h('span.change', h('span.old', show(a.oldValue)), ' → ', h('span.new', show(a.newValue))) : null,
        a.action === 'changed' && a.field === 'description' && a.hasText ? h('button.link.small', { type: 'button', onclick: () => showDescriptionChange(a) }, t('ticket.showChange')) : null,
        a.action === 'attached' || a.action === 'detached' ? h('span.change', a.newValue || a.oldValue) : null,
        a.action === 'participantAdded' || a.action === 'participantRemoved' || a.action === 'createdFor' ? h('span.change', a.newValue || a.oldValue) : null,
        a.action === 'rated' ? h('span.change', a.oldValue ? h('span.old', '★'.repeat(Number(a.oldValue))) : null, a.oldValue ? ' → ' : null, h('span.new', '★'.repeat(Number(a.newValue)))) : null,
        a.action === 'ciLinked' || a.action === 'ciUnlinked' ? h('span.change', a.newValue || a.oldValue) : null,
        a.action === 'approvalRequested' ? h('span.change', a.newValue) : null,
        a.action === 'kbCreated' ? h('span.change', h('a', { href: `/kb/${String(a.newValue).replace('KB-', '')}`, 'data-link': '' }, a.newValue)) : null,
        a.action === 'approval' ? h('span.change', t(`change.decision.${a.field}`), a.newValue ? ` – ${t('app.quoted', { text: a.newValue })}` : '') : null,
        a.action === 'sla' ? h('span.change', t(`sla.kind.${a.field}`), ' ', t(`sla.state.${a.newValue}`)) : null,
        (a.action === 'linked' || a.action === 'unlinked') && a.field ? h('span.change', linkLabel(...a.field.split(':')), ' ', a.newValue || a.oldValue) : null,
        a.action === 'classified' ? h('span.change', h('span.new', a.newValue), ` (${componentReason(a)})`) : null,
        a.action === 'resolution' ? h('span.change', h('span.new', resolutionDetail(a))) : null,
        a.action === 'autoAssigned' ? h('span.change', h('span.new', a.newValue), ` (${t(`comp.role.${a.field}`, { name: a.oldValue })})`) : null,
        a.action === 'imported' ? h('span.change', a.oldValue, a.newValue ? ` · ${t('act.importedAssignee', { value: a.newValue })}` : '') : null,
        h('span.muted', { title: fmtDate(a.createdAt) }, ' · ', relTime(a.createdAt))));
  }

  function composer() {
    let internal = false;
    // Formatted field with one toolbar: AI · formatting · link · image · emoji · @ · canned responses
    const field = createCommentField({
      placeholder: t('ticket.addComment'), label: t('ticket.addComment'),
      onSubmit: () => submit(),
      // pasted/picked images: draft upload of this ticket, visible once the comment is saved
      uploadImage: (f) => api.upload(tk.key, [f], { draft: true }).then((r) => `/api/attachments/${r.ids[0]}`),
      mention: agent ? { getKey: () => tk.key, isInternal: () => internal } : null,
    });
    const hint = h('div.hint');
    const modeBtns = agent ? h('div.composer-modes',
      h('button.mode.active', { type: 'button', onclick: (e) => setMode(false, e.currentTarget) }, t('ticket.reply')),
      h('button.mode', { type: 'button', onclick: (e) => setMode(true, e.currentTarget) }, icon('lock'), t('ticket.internalNote'))) : null;
    // Canned responses (agents only): insert at the cursor position, replace placeholders
    const insertTemplate = (x) => field.insertMarkdown(fillPlaceholders(x.body, tk));
    const templateBtn = agent ? h('button.kb-tb-btn.cm-tb-text', {
      type: 'button', title: t('canned.insertHint'), 'data-shortcut': 'template',
      onmousedown: (e) => e.preventDefault(),
      onclick: (e) => {
        field.remember();
        openTemplatePicker(e.currentTarget, insertTemplate, {
          projectId: tk.projectId,
          footer: [{
            label: t('canned.saveAs'), icon: icon('plus'),
            onClick: () => { if (field.isEmpty()) { toast(t('canned.emptyText'), 'error'); return; } templateDialog({ body: field.getValue(), projectId: tk.projectId }); },
          }],
        });
      },
    }, icon('comment'), h('span.cm-tb-label', t('canned.toolbar')), icon('chevron-down')) : null;
    // AI suggestions (agents, only if set up in the administration)
    const ai = agent && (state.boot.aiFeatures?.reply || state.boot.aiFeatures?.rewrite)
      ? aiComposerTools(editorField(field), tk, { isInternal: () => internal, className: 'kb-tb-btn.cm-tb-text' }) : null;
    if (ai) field.slots.left.append(ai.button, h('span.kb-tb-sep'));
    if (templateBtn) field.slots.right.append(templateBtn);
    // A reply to the customer puts an open ticket on "Waiting" – untick for "I'll get back to you"
    const canWait = agent && (tk.status === 'open' || tk.status === 'in_progress') && tk.reporter?.id !== state.user.id;
    const waitBox = canWait ? h('input', { type: 'checkbox', checked: true, 'data-wait-for-customer': '' }) : null;
    const waitToggle = canWait ? h('label.check-inline.composer-wait', { title: t('ticket.waitForCustomerHint') }, waitBox, t('ticket.waitForCustomer')) : null;
    const box = h('div.composer', avatar(state.user, 'md'), h('div.composer-main', modeBtns, field.el, hint, ai?.note,
      h('div.actions',
        h('button.btn.btn-primary', { type: 'button', onclick: submit }, t('app.save')),
        waitToggle,
        h('span.muted.small', `${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'}+Enter · ${t('paste.hint')}${agent ? ` · ${t('mention.hint')}` : ''}`))));
    function setMode(isInternal, btn) {
      internal = isInternal;
      modeBtns.querySelectorAll('.mode').forEach((b) => b.classList.toggle('active', b === btn));
      box.classList.toggle('internal', internal);
      if (waitToggle) waitToggle.hidden = internal;
      hint.textContent = internal ? t('ticket.internalHint') : (tk.reporter?.email && tk.reporter.id !== state.user.id ? t('ticket.replyHint') : '');
    }
    let sending = false;
    async function submit() {
      if (field.isEmpty() || sending) return;
      sending = true;
      try {
        const { comment } = await api.comment(tk.key, field.getValue(), internal, [], 'md', { waitForCustomer: !waitBox || waitBox.checked });
        field.mentions?.close(); field.destroy(); await refresh();
        // Oldest first: the new entry lands at the end, far below the reply box – bring it into view
        if (state.user.activityOrder === 'oldest') document.querySelector(`[data-comment="${comment?.id}"]`)?.scrollIntoView({ block: 'center' });
      }
      catch (e) { toast(e.message, 'error'); }
      finally { sending = false; }
    }
    if (agent) setTimeout(() => setMode(false, modeBtns.querySelector('.mode')), 0);
    return box;
  }

  // ---------- Right column ----------
  function statusButton() {
    if (!agent) return lozenge(tk.status, tk.resolution);
    return h(`button.status-btn.status-${tk.status === 'done' && tk.resolution && tk.resolution !== 'done' ? tk.resolution : tk.status}`, {
      type: 'button',
      onclick: (e) => dropdown(e.currentTarget, [
        // "Done" opens a dialog for an optional closing comment (reply or internal note) – one step
        ...STATUSES.map((s) => ({ label: t(`status.${s}`), active: s === tk.status && !(s === 'done' && tk.resolution && tk.resolution !== 'done'), onClick: () => (s === 'done' && tk.status !== 'done' ? openDoneDialog({ keys: [tk.key], tk, onDone: refresh }) : save({ status: s })) })),
        '-',
        // Close with a resolution: reason / original ticket in a dialog
        { label: t('resolve.rejectMenu'), icon: icon('close'), active: tk.resolution === 'rejected', onClick: () => openResolveDialog({ kind: 'rejected', keys: [tk.key], tk, onDone: refresh }) },
        { label: t('resolve.duplicateMenu'), icon: icon('copy'), active: tk.resolution === 'duplicate', onClick: () => openResolveDialog({ kind: 'duplicate', keys: [tk.key], tk, onDone: refresh }) },
      ]),
    }, tk.status === 'done' && tk.resolution && tk.resolution !== 'done' ? t(`resolution.${tk.resolution}`) : t(`status.${tk.status}`), icon('chevron-down'));
  }

  // AI component suggestion (suggest mode): accept or dismiss
  function suggestionBox() {
    const sg = tk.componentSuggestion;
    const run = async (call) => { try { await call(); await refresh(); } catch (e) { toast(e.message, 'error'); } };
    return h('div.ai-suggest', { title: sg.reason || '' },
      h('span.ai-suggest-text', icon('sparkle'), ' ', t('ai.suggests'), ' ', h('strong', sg.name)),
      sg.reason ? h('span.muted.small.block', sg.reason) : null,
      h('span.ai-suggest-actions',
        h('button.btn.btn-primary.small', { type: 'button', onclick: () => run(() => api.acceptSuggestion(tk.key)) }, t('ai.accept')),
        h('button.btn.btn-subtle.small', { type: 'button', onclick: () => run(() => api.dismissSuggestion(tk.key)) }, t('ai.dismiss'))));
  }

  // AI: "possible duplicate of IT-12" – close as duplicate (dialog with the original filled in) or dismiss
  function duplicateHint() {
    const d = tk.duplicateSuggestion;
    return h('div.ai-duplicate', { role: 'note' },
      h('div.ai-duplicate-text',
        icon('sparkle'), ' ', t('aiDup.hint'), ' ',
        h('a', { href: `/browse/${d.key}`, 'data-link': '' }, d.key), ' – ', h('span', d.title), ' ', lozenge(d.status),
        d.reason ? h('span.muted.block.small', d.reason) : null),
      h('div.ai-suggest-actions',
        h('button.btn.btn-primary.small', { type: 'button', onclick: () => openResolveDialog({ kind: 'duplicate', keys: [tk.key], tk, original: d.key, onDone: refresh }) }, t('resolve.duplicateBtn')),
        h('button.btn.btn-subtle.small', { type: 'button', onclick: async () => { try { await api.dismissDuplicate(tk.key); await refresh(); } catch (e) { toast(e.message, 'error'); } } }, t('aiDup.dismiss'))));
  }

  function detailRow(label, valueEl) { return h('div.detail-row', h('div.detail-label', label), h('div.detail-value', valueEl)); }

  function pick(current, options, onPick, render) {
    if (!agent) return render(current);
    return h('button.detail-pick', {
      type: 'button',
      onclick: (e) => dropdown(e.currentTarget, options.map(([v, label, ic]) => ({ label, icon: ic, active: v === current, onClick: () => onPick(v) }))),
    }, render(current));
  }

  // Components (agents): any number, all equal – chips with ×, "Add component" offers the others
  const otherComponents = () => comps.filter((c) => !tk.components.some((x) => x.id === c.id));
  function componentsEl() {
    const rest = otherComponents();
    return h('div.participants', { 'data-components': '' },
      tk.components.length ? tk.components.map((c) => h('span.chip.chip-text', { title: comps.find((x) => x.id === c.id)?.description || c.name },
        h('span', c.name),
        h('button.chip-x', { type: 'button', title: t('ticket.removeComponent', { name: c.name }), 'aria-label': t('ticket.removeComponent', { name: c.name }), onclick: () => save({ removeComponentIds: [c.id] }) }, '×')))
        : h('span.muted', t('app.none')),
      rest.length ? h('button.link', {
        type: 'button', 'data-add-component': '',
        onclick: (e) => dropdown(e.currentTarget, rest.map((c) => ({ label: c.name, onClick: () => save({ addComponentIds: [c.id] }) }))),
      }, icon('plus'), t('ticket.addComponent')) : null);
  }

  // Request participants: see the ticket, can comment, get notified
  function participantsEl() {
    const list = tk.participants || [];
    const canRemove = (p) => agent || tk.reporter?.id === state.user.id || p.id === state.user.id;
    const chips = list.map((p) => h('span.chip', { title: p.email || p.displayName },
      avatar(p, 'xs'), h('span', p.displayName),
      p.contact && agent ? h('span.chip-mail', { title: t('ticket.contact') }, icon('mail')) : null,
      canRemove(p) ? h('button.chip-x', {
        type: 'button', title: t('ticket.removeParticipant'), 'aria-label': t('ticket.removeParticipant'),
        onclick: async () => {
          try {
            await api.removeParticipant(tk.key, p.id);
            if (p.id === state.user.id && !agent && tk.reporter?.id !== state.user.id) { navigate('/requests'); return; }
            await refresh();
          } catch (e) { toast(e.message, 'error'); }
        },
      }, '×') : null));
    const box = h('div.participants', chips.length ? chips : h('span.muted', t('app.none')));
    if (!tk.canManageParticipants) return box;

    const add = h('button.link', { type: 'button', onclick: () => openPicker() }, icon('plus'), t('ticket.addParticipant'));
    box.append(add);
    function openPicker() {
      const input = h('input.input-inline', { type: 'search', placeholder: agent ? t('ticket.participantSearchAgent') : t('ticket.participantSearch'), 'aria-label': t('ticket.addParticipant') });
      add.replaceWith(input);
      peoplePicker(input, {
        allowEmail: agent,
        ad: agent && !!state.boot?.adPeople,
        exclude: () => new Set([tk.reporter?.id, ...list.map((p) => p.id)]),
        onPick: async (choice) => {
          try { await api.addParticipant(tk.key, choice); await refresh(); }
          catch (e) { toast(e.message, 'error'); draw(); }
        },
        onClose: () => draw(),
      });
      input.focus();
    }
    return box;
  }

  // Reporter: agents can change it (e.g. ticket entered for oneself by mistake)
  function reporterRow() {
    const show = () => h('span.person', avatar(tk.reporter, 'sm'), h('span', tk.reporter?.displayName || '—', tk.reporter?.email && tk.reporter.email !== tk.reporter.displayName ? h('span.muted.block', tk.reporter.email) : null));
    const box = h('div.reporter-row', { 'data-shortcut': 'reporter' }, show());
    if (!agent) return box;
    const change = h('button.link', { type: 'button', onclick: () => openSearch() }, t('ticket.changeReporter'));
    box.append(change);
    function openSearch() {
      const input = h('input.input-inline', { type: 'search', placeholder: t('create.reporterSearch'), 'aria-label': t('ticket.changeReporter') });
      box.replaceChildren(input);
      peoplePicker(input, {
        allowEmail: true,
        ad: !!state.boot?.adPeople,
        exclude: () => new Set([tk.reporter?.id]),
        onPick: (choice, person) => confirmReporter(choice, person?.displayName || choice.email),
        onClose: () => box.replaceChildren(show(), change),
      });
      input.focus();
    }
    function confirmReporter(choice, name) {
      const notify = h('input', { type: 'checkbox', checked: true });
      const ok = h('button.btn.btn-primary', { type: 'button', onclick: async () => {
        ok.disabled = true;
        try {
          const r = await api.setReporter(tk.key, choice, notify.checked);
          dlg.close();
          toast(t('ticket.reporterChanged', { name: r.ticket.reporter?.displayName || name }), 'success');
          await refresh();
        } catch (e) { toast(e.message, 'error'); ok.disabled = false; }
      } }, t('ticket.changeReporter'));
      const dlg = modal(t('ticket.changeReporter'), h('div',
        h('p', t('ticket.changeReporterText', { name, key: tk.key })),
        h('p.muted', t('ticket.changeReporterKeep')),
        h('label.check-inline', notify, t('create.reporterNotify'))), {
        footer: [h('span.spacer'), h('button.btn.btn-subtle', { type: 'button', onclick: () => dlg.close() }, t('app.cancel')), ok],
        onClose: () => box.replaceChildren(show(), change),
      });
    }
    return box;
  }

  let detailsOpen = false;
  function sidePanel() {
    const assignee = h('div', { 'data-shortcut': 'assignee' },
      pick(tk.assignee?.id ?? null, [[null, t('app.unassigned'), avatar(null, 'sm')], ...assignable(tk).map((a) => [a.id, a.displayName, avatar(a, 'sm')])],
        (v) => save({ assigneeId: v }),
        () => h('span.person', avatar(tk.assignee, 'sm'), h('span', tk.assignee?.displayName || t('app.unassigned')))),
      agent && tk.assignee?.id !== state.user.id ? h('button.link', { type: 'button', onclick: () => save({ assigneeId: state.user.id }) }, t('ticket.assignToMe')) : null);

    const labels = (() => {
      const view = h('div.labels', tk.labels.length ? tk.labels.map((l) => h('a.label', { href: `/issues?label=${encodeURIComponent(l)}`, 'data-link': '' }, l)) : h('span.muted', t('app.none')));
      if (!agent) return view;
      const wrap = h('div.editable-inline', { tabindex: 0, 'data-shortcut': 'labels' }, view);
      const edit = () => {
        const input = h('input', { value: tk.labels.join(', '), placeholder: t('create.labelsHint') });
        let finished = false; // Esc = cancel, even if “blur” follows
        const done = (commit) => { if (finished) return; finished = true; if (commit) save({ labels: input.value }); else draw(); };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
        input.addEventListener('blur', () => done(true));
        wrap.replaceWith(input);
        input.focus();
      };
      wrap.addEventListener('click', (e) => { if (!e.target.closest('a')) edit(); });
      return wrap;
    })();

    const due = agent
      ? h('input.input-inline', { type: 'date', 'aria-label': t('ticket.dueDate'), value: tk.dueDate || '', onchange: (e) => save({ dueDate: e.target.value || null }) })
      : h('span', tk.dueDate ? fmtDate(tk.dueDate, false) : t('app.none'));

    return h('aside.ticket-side',
      h('div.side-top', statusButton(),
        // Duplicate: link to the original (users only if they may see it – the server says 404 otherwise)
        tk.duplicateOf ? h('a.dup-of', { href: `/browse/${tk.duplicateOf}`, 'data-link': '' }, t('resolution.duplicateOf', { key: tk.duplicateOf })) : null,
        h('button.btn-icon', {
          type: 'button', title: t('ticket.copyLink'),
          'aria-label': t('ticket.copyLink'), onclick: () => copyWithToast(location.href, t('ticket.linkCopied')),
        }, icon('link')),
        agent && (tk.type === 'incident' || tk.major) ? h('button.btn.btn-subtle.small', {
          type: 'button', class: tk.major ? 'major-on' : '', title: t('major.toggleHint'),
          onclick: async () => { await save({ major: !tk.major }); try { state.boot = await api.bootstrap(); } catch { /* ignore */ } route(); },
        }, icon('warning'), tk.major ? t('major.end') : t('major.mark')) : null,
        agent ? createProblemButton(tk) : null,
        agent ? kbFromTicketButton(tk) : null,
        // Quick access to links (the section itself is further down in the ticket)
        agent ? h('button.btn.btn-subtle.small', { type: 'button', 'data-shortcut': 'link', onclick: () => linksEl?.openLinkForm() }, icon('link'), t('link.addLink')) : null),
      h('div.details-box', { class: detailsOpen ? 'open' : '' },
        h('button.details-head', {
          type: 'button', 'aria-expanded': String(detailsOpen),
          onclick: (e) => {
            // collapsible only on smartphones; always open on large screens
            detailsOpen = !detailsOpen;
            const box = e.currentTarget.closest('.details-box');
            box.classList.toggle('open', detailsOpen);
            e.currentTarget.setAttribute('aria-expanded', String(detailsOpen));
          },
        }, h('span', t('ticket.details')),
        h('span.details-summary', [tk.assignee?.displayName || t('app.unassigned'), t(`priority.${tk.priority}`), t(`type.${tk.type}`), componentNames(tk)].filter(Boolean).join(' · ')),
        icon('chevron-down', 'details-chevron')),
        tk.sla ? detailRow(t('sla.kind.response'), slaChip(tk.sla.response)) : null,
        tk.sla ? detailRow(t('sla.kind.resolve'), slaChip(tk.sla.resolve)) : null,
        detailRow(agent ? t('ticket.assignee') : t('ticket.yourContact'), assignee),
        detailRow(t('ticket.reporter'), reporterRow()),
        detailRow(t('ticket.participants'), participantsEl()),
        agent ? detailRow(t('itil.impact'), pick(tk.impact, [[null, t('app.none')], ...['high', 'medium', 'low'].map((v) => [v, t(`level.${v}`)])], (v) => save({ impact: v }),
          (v) => h('span', v ? t(`level.${v}`) : h('span.muted', t('app.none'))))) : null,
        agent ? detailRow(t('itil.urgency'), pick(tk.urgency, [[null, t('app.none')], ...['high', 'medium', 'low'].map((v) => [v, t(`level.${v}`)])], (v) => save({ urgency: v }),
          (v) => h('span', v ? t(`level.${v}`) : h('span.muted', t('app.none'))))) : null,
        detailRow(t('ticket.priority'), pick(tk.priority, PRIOS.map((p) => [p, t(`priority.${p}`), priorityIcon(p)]), (v) => save({ priority: v }),
          (v) => h('span.person', priorityIcon(v), h('span', t(`priority.${v}`))))),
        detailRow(t('ticket.type'), pick(tk.type, TYPES.map((p) => [p, t(`type.${p}`), typeIcon(p)]), (v) => save({ type: v }),
          (v) => h('span.person', typeIcon(v), h('span', t(`type.${v}`))))),
        agent && (comps.length || tk.components.length) ? detailRow(t('ticket.components'), h('div', componentsEl(), tk.componentSuggestion ? suggestionBox() : null)) : null,
        detailRow(t('ticket.labels'), labels),
        detailRow(t('ticket.dueDate'), due),
        // Any project: a ticket in the wrong place goes where it belongs
        detailRow(t('ticket.project'), agent && state.projects.length > 1
          ? pick(tk.projectId, state.projects.map((p) => [p.id, `${p.name} (${p.key})`]), (v) => save({ projectId: v }), () => h('span', tk.projectName))
          : h('span', tk.projectName)),
        detailRow(t('ticket.source'), h('span.person', icon(tk.source === 'email' ? 'mail' : (tk.source === 'jira' || tk.source === 'import' ? 'download' : 'globe')), h('span', t(`source.${tk.source}`)))),
      ),
      h('div.timestamps',
        h('div', `${t('ticket.created')} ${fmtDate(tk.createdAt)}`),
        h('div', `${t('ticket.updated')} ${fmtDate(tk.updatedAt)}`),
        tk.resolvedAt ? h('div', `${t('ticket.resolved')} ${fmtDate(tk.resolvedAt)}`) : null));
  }

  function draw() {
    linksEl = agent ? linksSection(tk, refresh) : null;
    const page = h('div.ticket-page',
      h('div.ticket-main',
        h('div.breadcrumbs',
          h('a', { href: agent ? `/issues?project=${tk.projectKey}` : '/requests', 'data-link': '' }, tk.projectName), ' / ',
          h('span.crumb-key', typeIcon(tk.type), h('a', { href: `/browse/${tk.key}`, 'data-link': '' }, tk.key))),
        titleEl(),
        agent ? majorBanner(tk, refresh) : null,
        agent && tk.duplicateSuggestion ? duplicateHint() : null,
        agent ? problemHint(tk) : null,
        catalogApprovalBox(tk, refresh),
        ratingBox(tk, refresh, agent),
        h('section.ticket-section', h('h3', t('ticket.description')), descriptionEl()),
        agent && state.boot.aiFeatures?.summary ? aiSummarySection(tk) : null,
        agent && tk.type === 'problem' ? problemSection(tk, refresh) : null,
        agent && tk.type === 'change' ? changeSection(tk, refresh) : null,
        !agent && tk.type === 'change' ? changeApprovalBox(tk, refresh) : null,
        attachmentsEl(),
        linksEl,
        agent ? ciSection(tk, refresh) : null,
        activityEl()),
      sidePanel());
    // Files via drag & drop onto the page
    page.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); page.classList.add('file-drop'); } });
    page.addEventListener('dragleave', (e) => { if (!page.contains(e.relatedTarget)) page.classList.remove('file-drop'); });
    page.addEventListener('drop', (e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); page.classList.remove('file-drop'); uploadFiles(e.dataTransfer.files); } });
    mount(content, page);
  }

  draw();

  // ---------- Keyboard shortcuts ----------
  const focusComment = () => {
    if (tab === 'history') { tab = 'comments'; draw(); }
    const ta = document.querySelector('.composer textarea');
    ta?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    ta?.focus();
  };
  const click = (sel) => document.querySelector(sel)?.click();
  const keys = {
    m: focusComment,
    e: () => { if (canEditText) click('.ticket-title.editable'); },
  };
  if (agent) {
    Object.assign(keys, {
      i: () => { if (tk.assignee?.id !== state.user.id) save({ assigneeId: state.user.id }); },
      a: () => click('[data-shortcut=assignee] .detail-pick'),
      l: () => click('[data-shortcut=labels]'),
      '.': () => {
        const g = (k) => t(k);
        openPalette([
          ...STATUSES.filter((x) => x !== tk.status).map((x) => ({ group: g('list.status'), label: t(`status.${x}`), run: () => save({ status: x }) })),
          tk.assignee?.id !== state.user.id ? { group: g('ticket.assignee'), label: t('ticket.assignToMe'), hint: 'i', run: () => save({ assigneeId: state.user.id }) } : null,
          tk.assignee ? { group: g('ticket.assignee'), label: t('app.unassigned'), run: () => save({ assigneeId: null }) } : null,
          ...PRIOS.filter((x) => x !== tk.priority).map((x) => ({ group: g('ticket.priority'), label: t(`priority.${x}`), run: () => save({ priority: x }) })),
          ...TYPES.filter((x) => x !== tk.type).map((x) => ({ group: g('ticket.type'), label: t(`type.${x}`), run: () => save({ type: x }) })),
          ...otherComponents().map((c) => ({ group: g('ticket.addComponent'), label: c.name, run: () => save({ addComponentIds: [c.id] }) })),
          { group: g('ticket.comments'), label: t('ticket.addComment'), hint: 'm', run: focusComment },
          { group: g('ticket.comments'), label: t('canned.insertHint'), run: () => { focusComment(); setTimeout(() => click('[data-shortcut=template]'), 50); } },
          { group: g('ticket.labels'), label: t('keys.labels'), hint: 'l', run: () => click('[data-shortcut=labels]') },
          { group: g('link.title'), label: t('link.addLink'), run: () => linksEl?.openLinkForm() },
          { group: g('ticket.details'), label: t('ticket.copyLink'), run: () => copyWithToast(location.href, t('ticket.linkCopied')) },
        ].filter(Boolean));
      },
    });
  }
  if (content.isConnected) setPageShortcuts(keys);
}

// ---------- Create ticket ----------
/**
 * Reporter in the create dialog (agents): "Me" by default; search accounts, AD people or enter an
 * email address – e.g. to enter a request that came in by phone or another mailbox for that person.
 * value(): {} (me) or { reporter: choice, notifyReporter }
 */
function reporterField() {
  let choice = null; // null = me
  let person = null;
  const notify = h('input', { type: 'checkbox', checked: true });
  const notifyRow = h('label.check-inline.reporter-notify', { hidden: true }, notify, t('create.reporterNotify'));
  const box = h('div.reporter-field');
  const label = h('label', t('ticket.reporter'));
  function draw() {
    notifyRow.hidden = !choice;
    if (!choice) {
      mount(box, h('span.person', avatar(state.user, 'sm'), h('span', t('create.reporterMe', { name: state.user.displayName }))),
        h('button.link', { type: 'button', onclick: search }, t('create.reporterOther')));
      return;
    }
    const name = person?.displayName || choice.email;
    const sub = person?.email || (person?.source === 'ad' ? person.username : '') || '';
    mount(box, h('span.person', avatar(person || { displayName: name }, 'sm'),
      h('span', name, sub && sub !== name ? h('span.muted.block', sub) : null),
      person?.source === 'ad' ? h('span.badge.badge-ad', { title: t('ticket.fromAd') }, 'AD') : null),
    h('button.link', { type: 'button', onclick: search }, t('create.reporterChange')),
    h('button.link', { type: 'button', onclick: () => { choice = null; person = null; draw(); } }, t('create.reporterReset')));
  }
  function search() {
    const input = h('input', { type: 'search', placeholder: t('create.reporterSearch'), 'aria-label': t('ticket.reporter') });
    mount(box, input);
    // Enter without a match must not send the form (the ticket would be created for oneself)
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    peoplePicker(input, {
      allowEmail: true,
      ad: !!state.boot?.adPeople,
      onPick: (c, p) => {
        if (c.userId && c.userId === state.user.id) { choice = null; person = null; } else { choice = c; person = p; }
        draw();
      },
      onClose: () => draw(),
    });
    input.focus();
  }
  draw();
  return {
    el: h('div.field', label, box, notifyRow),
    value: () => (choice ? { reporter: choice, notifyReporter: notify.checked } : {}),
  };
}

/**
 * Request participants in the create dialog: chips with ×, "Add participant" opens the people
 * search. Agents of the chosen project may also add AD people and email addresses; for everyone
 * else only existing accounts (same rule as in the ticket).
 * value(): [] or [{ userId } | { adId } | { email }] · setAgent(on): drops agent-only picks when
 * the project changes to one the person does not work on.
 */
export function participantsField({ agent = () => false, reporterId = () => state.user.id } = {}) {
  let picks = []; // { choice, person, agentOnly }
  const list = h('div.participants.create-participants', { 'data-create-participants': '' });
  const add = h('button.link', { type: 'button', 'data-add-participant': '', onclick: () => open() }, icon('plus'), t('ticket.addParticipant'));
  const keyOf = (c) => (c.userId ? `u${c.userId}` : c.adId ? `a${c.adId}` : `e${String(c.email).toLowerCase()}`);
  function draw() {
    mount(list, ...picks.map((p, i) => {
      const name = p.person?.displayName || p.choice.email;
      const label = `${t('ticket.removeParticipant')}: ${name}`;
      return h('span.chip', { title: p.person?.email || p.choice.email || name }, avatar(p.person || { displayName: name }, 'xs'), h('span', name),
        p.person?.source === 'ad' ? h('span.badge.badge-ad', { title: t('ticket.fromAd') }, 'AD') : null,
        p.choice.email || p.person?.contact ? h('span.chip-mail', { title: t('ticket.contact') }, icon('mail')) : null,
        h('button.chip-x', { type: 'button', title: label, 'aria-label': label, onclick: () => { picks.splice(i, 1); draw(); add.focus(); } }, '×'));
    }), picks.length < MAX_CREATE_PARTICIPANTS ? add : null);
  }
  function open() {
    const input = h('input.input-inline', { type: 'search', placeholder: agent() ? t('ticket.participantSearchAgent') : t('ticket.participantSearch'), 'aria-label': t('ticket.addParticipant') });
    // Enter without a match must not send the form
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    add.replaceWith(input);
    peoplePicker(input, {
      allowEmail: agent(),
      ad: agent() && !!state.boot?.adPeople,
      exclude: () => new Set([reporterId(), ...picks.map((p) => p.choice.userId || p.person?.id).filter(Boolean)]),
      onPick: (choice, person) => {
        if (!picks.some((p) => keyOf(p.choice) === keyOf(choice))) picks.push({ choice, person, agentOnly: !choice.userId || !!person?.contact });
        draw();
        list.querySelector('[data-add-participant]')?.focus();
      },
      // Late close of a field already replaced (after a pick) must not wipe the next search
      onClose: () => { if (input.isConnected) draw(); },
    });
    input.focus();
  }
  draw();
  return {
    el: h('div.field', h('label', t('ticket.participants')), list),
    value: () => picks.map((p) => p.choice),
    setAgent: (on) => { if (!on && picks.some((p) => p.agentOnly)) { picks = picks.filter((p) => !p.agentOnly); draw(); } },
    clear: () => { picks = []; draw(); },
  };
}
const MAX_CREATE_PARTICIPANTS = 20;

export function openCreateDialog(defaults = {}) {
  if (!state.isAgent && !state.boot.allowSelfService) return;
  const current = state.project;
  const project = select(state.projects.map((p) => [p.id, `${p.name} (${p.key})`]), defaults.projectId || current?.id);
  // Agent fields only for projects the person works on – elsewhere it is their own request
  const agentFor = () => state.isAgentOf(Number(project.value));
  const agent = state.isAgent;
  const type = select(typesFor(agentFor()).map((x) => [x, t(`type.${x}`)]), defaults.type || (agentFor() ? 'task' : 'request'));
  const summary = h('input', { required: true, maxLength: 255, value: defaults.title || '' });
  const desc = h('textarea', { rows: 6, placeholder: t('create.descriptionHint') });
  const descPaste = enableImagePaste(desc); // no ticket yet: upload images after creation
  const prio = select(PRIOS.map((x) => [x, t(`priority.${x}`)]), 'medium');
  const assignee = select([['', t('app.unassigned')], ...state.agents.map((a) => [a.id, a.displayName])], '');
  const labels = h('input', { placeholder: t('create.labelsHint') });
  const due = h('input', { type: 'date' });
  // Components (agents): none chosen = "by rules" – keywords/sender decide after saving. Choosing one
  // adds it as a chip; the list then offers the others.
  const component = select([['', t('create.componentAuto')]], '');
  const componentChips = h('div.participants.comp-picked', { hidden: true });
  const componentField = field(t('create.component'), component);
  componentField.append(componentChips);
  componentField.hidden = true;
  let compList = [];
  let compPicked = []; // ids
  const drawComponents = () => {
    const picked = compPicked.map((id) => compList.find((c) => c.id === id));
    const rest = compList.filter((c) => !compPicked.includes(c.id));
    component.replaceChildren(...[['', t(picked.length ? 'create.componentMore' : 'create.componentAuto')], ...rest.map((c) => [c.id, c.name])].map(([v, l]) => h('option', { value: v }, l)));
    component.value = '';
    component.disabled = !rest.length;
    componentChips.hidden = !picked.length;
    componentChips.replaceChildren(...picked.map((c) => h('span.chip.chip-text', h('span', c.name),
      h('button.chip-x', { type: 'button', title: t('ticket.removeComponent', { name: c.name }), 'aria-label': t('ticket.removeComponent', { name: c.name }), onclick: () => { compPicked = compPicked.filter((x) => x !== c.id); drawComponents(); component.focus(); } }, '×'))));
  };
  component.addEventListener('change', () => { if (component.value) { compPicked.push(Number(component.value)); drawComponents(); } });
  const loadComponents = async () => {
    const pid = Number(project.value);
    const list = await projectComponents(pid);
    if (Number(project.value) !== pid) return; // project changed again meanwhile
    compList = list;
    compPicked = compPicked.filter((id) => list.some((c) => c.id === id)); // components belong to a project
    drawComponents();
    componentField.hidden = !list.length;
  };
  // Agents of the chosen project for the assignee field
  const loadAgents = async () => {
    const p = state.projects.find((x) => x.id === Number(project.value));
    let list = state.agents;
    try { if (p) list = (await api.projectAgentsFor(p.key)).users; } catch { /* keep all */ }
    assignee.replaceChildren(...[['', t('app.unassigned')], ...list.map((a) => [a.id, a.displayName])].map(([v, l]) => h('option', { value: v }, l)));
  };
  const reporter = agent ? reporterField() : null;
  const participants = participantsField({ agent: () => agentFor(), reporterId: () => (agentFor() && reporter?.value().reporter?.userId) || state.user.id });
  const agentOnly = [];
  const keep = (el) => { agentOnly.push(el); return el; };
  const applyProject = () => {
    const on = agentFor();
    for (const el of agentOnly) el.hidden = !on;
    const types = typesFor(on);
    const cur = type.value;
    type.replaceChildren(...types.map((x) => h('option', { value: x }, t(`type.${x}`))));
    type.value = types.includes(cur) ? cur : (on ? 'task' : 'request');
    if (on) { loadComponents(); loadAgents(); } else componentField.hidden = true;
    participants.setAgent(on);
  };
  if (agent) project.addEventListener('change', applyProject);
  const files = h('input', { type: 'file', multiple: true });
  const another = h('input', { type: 'checkbox' });
  const err = h('div.form-error', { role: 'alert', hidden: true });

  const form = h('form#create-form', {
    onsubmit: async (e) => {
      e.preventDefault();
      err.hidden = true;
      submitBtn.disabled = true;
      try {
        const body = { projectId: Number(project.value), type: type.value, title: summary.value.trim(), description: desc.value, priority: prio.value };
        if (agentFor()) Object.assign(body, { assigneeId: assignee.value ? Number(assignee.value) : null, labels: labels.value, dueDate: due.value || null, componentIds: componentField.hidden ? [] : compPicked, ...reporter.value() });
        const people = participants.value();
        if (people.length) body.participants = people;
        const pend = descPaste.takePending();
        if (pend.length) body.description = replacePending(body.description, new Map()); // replace placeholders only after uploading
        const r = await api.createTicket(body);
        if (files.files.length) await api.upload(r.ticket.key, [...files.files]);
        if (pend.length) {
          // upload pasted images and insert them into the description
          const { ids } = await api.upload(r.ticket.key, pend.map(([, f]) => f), { draft: true });
          const map = new Map(pend.map(([token], i) => [token, ids[i]]));
          await api.updateTicket(r.ticket.key, { description: replacePending(desc.value, map) });
        }
        toast(t('create.done', { key: r.ticket.key }), 'success');
        if (another.checked) { summary.value = ''; desc.value = ''; files.value = ''; participants.clear(); compPicked = []; drawComponents(); summary.focus(); }
        else { dlg.close(); navigate(`/browse/${r.ticket.key}`); }
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      } finally {
        submitBtn.disabled = false;
      }
    },
  },
  err,
  agent ? keep(reporter.el) : null,
  participants.el,
  // From a department in the portal the project is fixed – shown, not selectable
  defaults.lockProject ? h('p.create-dept', { 'data-locked-project': '' }, t('create.toProject', { name: state.projects.find((x) => x.id === Number(project.value))?.name || '' })) : null,
  state.projects.length > 1 && !defaults.lockProject ? h('div.grid-2', field(t('create.project'), project), field(t('create.type'), type)) : field(t('create.type'), type),
  field(t('create.summary'), summary),
  kbSuggestions(summary),
  field(t('create.description'), withEmoji(desc)),
  h('div.grid-2', field(t('create.priority'), prio), agent ? keep(field(t('create.assignee'), assignee)) : h('div')),
  agent ? keep(h('div.grid-2', field(t('create.labels'), labels), field(t('create.dueDate'), due))) : null,
  agent ? componentField : null,
  field(t('create.attachments'), files),
  );
  const submitBtn = h('button.btn.btn-primary', { type: 'submit', form: 'create-form' }, t('create.submit'));
  if (agent) applyProject();
  const dlg = modal(t('create.title'), form, {
    wide: true,
    footer: [h('label.check-inline', another, t('create.another')), h('span.spacer'),
      h('button.btn.btn-subtle', { type: 'button', onclick: () => dlg.close() }, t('app.cancel')), submitBtn],
    onClose: () => { if (location.pathname === '/board' || location.pathname === '/issues' || location.pathname === '/requests' || location.pathname === '/my') route(); },
  });
}
