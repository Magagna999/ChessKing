import test from 'node:test';
import assert from 'node:assert/strict';
import { createAutoAnalyzer, BURST, SLOW_MS, BACKOFF_MAX } from '../extension/watcher.js';

// Scheduler finto: accumula i timer e li esegue a mano.
function harness(over = {}) {
  const q = []; let seq = 0; const statuses = []; const found = [];
  const st = { info: { gameId: '111' }, me: 'me', enabled: true, games: [], fail: null };
  const w = createAutoAnalyzer({
    getInfo: async () => st.info, getMe: () => st.me, isEnabled: () => st.enabled,
    fetchGames: async () => { if (st.fail) throw st.fail; return st.games; },
    gameIdOf: (g) => g.id, onFound: async (g) => { found.push(g.id); }, onStatus: (s) => statuses.push(s.state),
    schedule: (fn, ms) => { const id = ++seq; q.push({ id, fn, ms }); return id; },
    cancel: (id) => { const i = q.findIndex((t) => t.id === id); if (i >= 0) q.splice(i, 1); },
    ...over,
  });
  const run = async () => { const t = q.shift(); await t.fn(); };
  return { w, q, st, statuses, found, run };
}

test('partita già finita: trovata al primo controllo e analizzata una sola volta', async () => {
  const h = harness(); h.st.games = [{ id: '111' }];
  await h.w.pageChanged();
  assert.equal(h.q.length, 1); assert.equal(h.q[0].ms, 3000);
  await h.run();
  assert.deepEqual(h.found, ['111']); assert.equal(h.q.length, 0);
  await h.w.pageChanged();                    // stessa pagina: nessun nuovo controllo
  assert.equal(h.q.length, 0); assert.deepEqual(h.found, ['111']);
});

test('partita in corso: attende, poi la trova quando compare', async () => {
  const h = harness();
  await h.w.pageChanged(); await h.run();
  assert.deepEqual(h.found, []); assert.equal(h.q[0].ms, SLOW_MS);
  h.st.games = [{ id: '111' }];
  await h.run();
  assert.deepEqual(h.found, ['111']); assert.equal(h.q.length, 0);
});

test('indizio di fine partita avvia controlli ravvicinati', async () => {
  const h = harness();
  await h.w.pageChanged();
  h.w.hint('111');
  assert.equal(h.q.length, 1); assert.equal(h.q[0].ms, BURST[0]);
  await h.run(); assert.equal(h.q[0].ms, BURST[1]);
  h.w.hint('999');                              // indizio di un'altra partita: ignorato
  assert.equal(h.q[0].ms, BURST[1]);
});

test('non analizza se disattivato o senza username (nessun timer)', async () => {
  const h = harness(); h.st.games = [{ id: '111' }]; h.st.enabled = false;
  await h.w.pageChanged();
  assert.equal(h.q.length, 0); assert.deepEqual(h.found, []); assert.equal(h.statuses.at(-1), 'off');
  const h2 = harness(); h2.st.games = [{ id: '111' }]; h2.st.me = '';
  await h2.w.pageChanged();
  assert.equal(h2.q.length, 0); assert.equal(h2.statuses.at(-1), 'need-me');
  h2.st.me = 'me'; await h2.w.reset();           // dopo aver inserito lo username riparte
  assert.equal(h2.q.length, 1);
});

test('errore 403/429: backoff crescente con tetto', async () => {
  const h = harness(); h.st.fail = Object.assign(new Error('x'), { status: 429 });
  await h.w.pageChanged();
  await h.run(); assert.ok(h.q[0].ms >= 30000);
  const a = h.q[0].ms; await h.run(); assert.ok(h.q[0].ms >= a);
  for (let i = 0; i < 6; i++) await h.run();
  assert.ok(h.q[0].ms <= BACKOFF_MAX);
  h.st.fail = null; h.st.games = [{ id: '111' }]; await h.run();
  assert.deepEqual(h.found, ['111']);
});

test('cambio partita: i controlli della precedente vengono annullati', async () => {
  const h = harness();
  await h.w.pageChanged(); assert.equal(h.q.length, 1);
  h.st.info = { gameId: '222' }; await h.w.pageChanged();
  assert.equal(h.q.length, 1);                   // solo il timer della nuova partita
  h.st.games = [{ id: '111' }, { id: '222' }]; await h.run();
  assert.deepEqual(h.found, ['222']);
});

test('pagina senza partita: nessun controllo', async () => {
  const h = harness(); h.st.info = { gameId: null };
  await h.w.pageChanged(); assert.equal(h.q.length, 0); assert.equal(h.statuses.at(-1), 'none');
});

test('termina dopo il numero massimo di controlli lenti', async () => {
  const h = harness();
  await h.w.pageChanged();
  let n = 0; while (h.q.length && n < 50) { await h.run(); n++; }
  assert.ok(n <= 12); assert.equal(h.statuses.at(-1), 'idle'); assert.deepEqual(h.found, []);
});
