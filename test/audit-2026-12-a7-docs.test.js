// Audit 2026-12 (documentation vs. behaviour): what the manual promises must actually happen.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';

let S; let karl;
const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));
before(async () => {
  S = await startServer('a7-docs');
  karl = await S.user('karl', 'user');
});
after(() => S.stop());

const pid = () => S.db.prepare("SELECT id FROM projects WHERE key='IT'").get().id;

// Manual 8.x "Automatisierungsregeln": "Eine spätere KI-Zuordnung löst „Komponente ändert sich“ aus."
test('a component set by the AI (auto mode or accepted suggestion) triggers the rule "component changes"', async () => {
  const vpn = (await S.admin('POST', `/api/projects/${pid()}/components`, { name: 'VPN', keywords: 'forticlient' })).body.component;
  const r = await S.admin('POST', '/api/automation/rules', {
    projectId: pid(), enabled: true, name: 'Komponente gesetzt',
    trigger: { type: 'fieldChanged', field: 'component' },
    actions: [{ type: 'note', text: 'Komponente wurde gesetzt' }],
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const key = (await karl('POST', '/api/tickets', { projectId: pid(), title: 'Kein Zugang von zu Hause', description: 'Geht nicht' })).body.ticket.key;
  const id = S.db.prepare("SELECT t.id FROM tickets t JOIN projects p ON p.id=t.project_id WHERE p.key || '-' || t.number=?").get(key).id;
  await wait();
  // What src/ai-classify.js does in the mode "assign automatically"
  S.ctx.tickets.applyComponent(id, vpn.id, { kind: 'ai', detail: 'test-model' });
  await wait();
  const notes = S.db.prepare("SELECT COUNT(*) n FROM comments WHERE ticket_id=? AND source='automation'").get(id).n;
  assert.equal(notes, 1, 'the rule ran once after the AI set the component');
});
