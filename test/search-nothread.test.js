// Search without helper threads (HELFI_SEARCH_THREAD=0, or the threads cannot start): everything runs
// in the server as before – same matches, changes found right away.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';

let S; let anna; let karl;
const keys = async (who, q) => (await who('GET', `/api/tickets?q=${encodeURIComponent(q)}`)).body.tickets.map((x) => x.key).sort();
before(async () => {
  process.env.HELFI_SEARCH_THREAD = '0';
  S = await startServer('nothread');
  delete process.env.HELFI_SEARCH_THREAD;
  anna = await S.user('anna', 'agent');
  karl = await S.user('karl', 'user');
});
after(() => S?.stop());

test('Searching in the server: same matches, changes found at once', async () => {
  assert.equal(S.ctx.tickets.search.threads(), false);
  const a = (await karl('POST', '/api/tickets', { title: 'Scanner streikt' })).body.ticket.key;
  assert.deepEqual(await keys(anna, 'scanner'), [a]);
  await anna('POST', `/api/tickets/${a}/comments`, { body: 'Treiber Ohnethreadqq neu', internal: true });
  assert.deepEqual(await keys(anna, 'Ohnethreadqq'), [a], 'internal note found by the agent');
  assert.deepEqual(await keys(karl, 'Ohnethreadqq'), [], 'not by the user');
  await anna('PATCH', `/api/tickets/${a}`, { title: 'Kopierer streikt' });
  assert.deepEqual(await keys(anna, 'scanner'), [], 'old title no longer found');
  assert.deepEqual(await keys(anna, 'kopierer'), [a]);
});

test('Similar tickets without threads', async () => {
  const b = (await karl('POST', '/api/tickets', { title: 'Beamer flackert im Saal' })).body.ticket;
  const ids = await S.ctx.tickets.search.similar(['Beamer', 'flackert']);
  assert.ok(ids.includes(b.id));
});
