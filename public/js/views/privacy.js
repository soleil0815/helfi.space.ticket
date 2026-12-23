// Administration → Privacy: record of processing activities (Art. 30 GDPR). The server fills in what
// the program knows (src/privacy.js); here the organisation adds its details, keeps versions for
// audits and prints the document. Blocks are plain text – always inserted as text, never as HTML.
import { api } from '../api.js';
import { h, mount, icon, field, toast, modal, fmtDate, fmtSize } from '../dom.js';
import { t } from '../i18n.js';
import { setLeaveGuard } from '../app.js';

const ONE_LINE = new Set(['head', 'dpo', 'owner']);
const ROWS = { controller: 3, purposes: 5, legalBasis: 6, retention: 7 };
const HINTS = new Set(['processors', 'retention', 'measuresExtra', 'dpia']);
const FIELDS = ['controller', 'head', 'dpo', 'owner', 'purposes', 'legalBasis', 'retention', 'dataExtra', 'processors', 'thirdCountries', 'measuresExtra', 'dpia', 'remarks'];

export async function privacyPage(body) {
  draw(body, await api.admin.privacy());
}

function draw(body, data) {
  const last = data.versions[0];
  const inputs = {};
  const dirty = () => FIELDS.some((k) => inputs[k].value !== (data.form[k] || ''));
  setLeaveGuard(() => inputs.controller?.isConnected && dirty());
  const save = async () => {
    try {
      const fresh = await api.admin.savePrivacy(Object.fromEntries(FIELDS.map((k) => [k, inputs[k].value])));
      toast(t('app.saved'), 'success');
      draw(body, fresh);
    } catch (e) { toast(e.message, 'error'); }
  };
  const needSaved = () => { if (!data.saved || dirty()) { toast(t('priv.unsaved'), 'error'); return true; } return false; };
  const state = !last ? h('p.muted', { 'data-priv-state': 'none' }, t('priv.none'))
    : data.changes.length
      ? h('div.banner.banner-warn', { 'data-priv-state': 'outdated' }, icon('warning'), t('priv.outdated', { n: last.number, what: data.changes.map((c) => t(`priv.c.${c}`)).join(', ') }))
      : h('p', { 'data-priv-state': 'current' }, t('priv.current', { n: last.number, date: fmtDate(last.createdAt) }));

  mount(body,
    h('section.panel',
      h('h2', t('priv.title')),
      h('p.muted', t('priv.intro')),
      h('p.muted.small', t('priv.legalHint')),
      state,
      h('div.btn-row', h('a.btn', { href: '/admin/privacy?view=draft', 'data-link': '', 'data-priv-view': '', onclick: (e) => { if (dirty()) { e.preventDefault(); e.stopPropagation(); toast(t('priv.unsaved'), 'error'); } } }, icon('download'), t('priv.view')))),
    h('section.panel.privacy-form', { 'data-priv-form': '' },
      h('h2', t('priv.form')),
      !data.saved ? h('p.muted', t('priv.suggested')) : h('p.muted.small', t('priv.savedBy', { date: fmtDate(data.updatedAt), who: data.updatedBy })),
      FIELDS.map((k) => {
        const attrs = { name: k, maxlength: 5000, required: data.required.includes(k) };
        inputs[k] = ONE_LINE.has(k) ? h('input', { type: 'text', ...attrs }) : h('textarea', { rows: ROWS[k] || 2, ...attrs });
        inputs[k].value = data.form[k] || '';
        return field(`${t(`priv.f.${k}`)}${attrs.required ? ' *' : ''}`, inputs[k], HINTS.has(k) ? t(`priv.f.${k}Hint`) : null);
      }),
      h('div.form-actions', h('button.btn.btn-primary', { type: 'button', 'data-priv-save': '', onclick: save }, t('app.save')))),
    h('section.panel',
      h('div.section-head', h('h2', t('priv.versions')),
        h('button.btn', { type: 'button', 'data-priv-keep': '', onclick: () => { if (!needSaved()) keepDialog(body, (last?.number || 0) + 1); } }, icon('lock'), t('priv.keep'))),
      h('p.muted', t('priv.versionsHint')),
      data.versions.length ? h('div.table-wrap', h('table.data',
        h('thead', h('tr', ['version', 'date', 'note', 'scan'].map((c) => h('th', t(`priv.col.${c}`))), h('th', ''))),
        h('tbody', data.versions.map((v) => h('tr', { 'data-priv-version': v.number },
          h('td', String(v.number)),
          h('td', fmtDate(v.createdAt), h('div.muted.small', v.createdBy)),
          h('td', v.note || '–'),
          h('td', scanCell(body, v)),
          h('td.row-actions', h('a.btn.btn-subtle', { href: `/admin/privacy?view=${v.id}`, 'data-link': '' }, t('priv.view')))))))) : null));
}

function scanCell(body, v) {
  const reload = async () => draw(body, await api.admin.privacy());
  if (v.scan) {
    return h('div',
      h('a', { href: `/api/admin/privacy/versions/${v.id}/scan`, download: v.scan.name, 'data-priv-scan': '' }, v.scan.name), h('span.muted', ` (${fmtSize(v.scan.size)}) `),
      h('button.btn-icon.small', {
        type: 'button', title: t('priv.scanRemove'), 'aria-label': t('priv.scanRemove'),
        onclick: async () => {
          if (!confirm(t('priv.scanRemoveConfirm', { n: v.number }))) return;
          try { await api.admin.removePrivacyScan(v.id); toast(t('priv.scanRemoved'), 'success'); await reload(); } catch (e) { toast(e.message, 'error'); }
        },
      }, icon('trash')),
      h('div.muted.small', t('priv.scanBy', { date: fmtDate(v.scan.at), who: v.scan.by })));
  }
  const file = h('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png', hidden: true, 'aria-label': t('priv.scanAdd') });
  const btn = h('button.btn.btn-subtle', { type: 'button', onclick: () => file.click() }, icon('plus'), t('priv.scanAdd'));
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    btn.disabled = true;
    try { await api.admin.addPrivacyScan(v.id, file.files[0]); toast(t('priv.scanAdded'), 'success'); await reload(); }
    catch (e) { toast(e.message, 'error'); btn.disabled = false; file.value = ''; }
  });
  return [file, btn];
}

function keepDialog(body, n) {
  const note = h('input', { type: 'text', maxlength: 300, placeholder: t('priv.noteExample') });
  let busy = false;
  const keep = async () => {
    if (busy) return;
    busy = true;
    try {
      const { version } = await api.admin.keepPrivacy(note.value);
      m.close();
      toast(t('priv.kept', { n: version.number }), 'success');
      draw(body, await api.admin.privacy());
    } catch (e) { busy = false; toast(e.message, 'error'); }
  };
  note.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); keep(); } });
  const m = modal(t('priv.keep'), h('div', h('p', t('priv.keepText', { n })), field(t('priv.note'), note)), {
    footer: [h('button.btn.btn-subtle', { type: 'button', onclick: () => m.close() }, t('app.cancel')), h('button.btn.btn-primary', { type: 'button', 'data-priv-keep-ok': '', onclick: keep }, t('priv.keep'))],
  });
}

const lines = (text) => String(text).split('\n').map((l, i) => (i ? [h('br'), l] : l));
function blockEl(b) {
  if (b.type === 'missing') return h('p.privacy-missing', t('priv.missing'));
  if (b.type === 'list') return h('ul', b.items.map((x) => h('li', x)));
  if (b.type === 'table') {
    return h('table', { class: b.head.length ? '' : 'privacy-kv' },
      b.head.length ? h('thead', h('tr', b.head.map((x) => h('th', { scope: 'col' }, x)))) : null,
      h('tbody', b.rows.map((r) => h('tr', r.map((c, i) => (i ? h('td', lines(c)) : h('th', { scope: 'row' }, lines(c))))))));
  }
  return h('p', lines(b.text));
}

/** The document alone (draft or a kept version), made for paper: A4, signature fields at the end */
export async function privacyPrint(content, id) {
  const draft = id === 'draft';
  const { document: doc, version, intact } = draft ? await api.admin.privacyDocument() : await api.admin.privacyVersion(id);
  mount(content,
    h('div.kb-print-bar', icon('info'), h('span', t('priv.printHint')), h('span.spacer'),
      h('a.btn.btn-subtle', { href: '/admin/privacy', 'data-link': '' }, t('priv.back')),
      h('button.btn.btn-primary', { type: 'button', 'data-priv-print': '', onclick: () => window.print() }, icon('download'), t('priv.print'))),
    h('article.privacy-doc', { lang: doc.lang },
      h('header',
        h('h1', doc.title), h('p.privacy-sub', doc.subtitle), h('p', h('strong', doc.activity)),
        h('p.privacy-meta', draft ? `${t('priv.draft')} · ${t('priv.stand', { date: fmtDate(new Date().toISOString()) })}` : t('priv.versionLine', { n: version.number, date: fmtDate(version.createdAt), who: version.createdBy }), h('br'), doc.system),
        !draft && version.note ? h('p.privacy-meta', `${t('priv.col.note')}: ${version.note}`) : null,
        !draft && !intact ? h('p.privacy-missing', t('priv.notIntact')) : null),
      doc.sections.map((s) => h('section', { 'data-priv-section': s.id }, h('h2', s.title), s.blocks.map(blockEl))),
      h('section.privacy-sign', h('h2', t('priv.signatures')),
        h('div.privacy-sign-grid', doc.signatures.map((role) => h('div', h('strong', role),
          ['priv.signName', 'priv.signDate', 'priv.sign'].map((k) => h('div.privacy-line', h('span', t(k)))))))),
      draft ? null : h('p.privacy-meta.privacy-sum', t('priv.checksum', { sum: version.sha256 }))));
}
