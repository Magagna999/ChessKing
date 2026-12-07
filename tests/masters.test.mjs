import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fenKey, mastersUrl, summarize, createMasters, mastersErrText, MastersError } from '../extension/masters.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const RESP = { white: 60, draws: 30, black: 10, moves: [{ uci: 'e2e4', san: 'e4', white: 40, draws: 20, black: 10 }, { uci: 'd2d4', san: 'd4', white: 20, draws: 10, black: 0 }],
  topGames: [{ id: 'AbCd1234', uci: 'e2e4', winner: 'white', year: 1999, white: { name: 'Kasparov', rating: 2851 }, black: { name: 'Topalov', rating: 2700 } }] };

test('fenKey toglie i contatori delle mosse: all\'esterno va solo la posizione', () => {
  assert.equal(fenKey(START), 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -');
  assert.ok(!/%200%201|%200 /.test(mastersUrl(START)));
  assert.ok(mastersUrl(START).startsWith('https://explorer.lichess.ovh/masters?fen='));
});
test('summarize: percentuali e partite di riferimento', () => {
  const s = summarize(RESP);
  assert.equal(s.total, 100);
  assert.deepEqual([s.moves[0].games, s.moves[0].share, s.moves[0].w, s.moves[0].d, s.moves[0].b], [70, 70, 57, 29, 14]);
  assert.equal(s.games[0].white, 'Kasparov');
  assert.deepEqual(summarize({}), { total: 0, moves: [], games: [] });
});
test('client: cache, richieste in coda e distanziate, errori con stato', async () => {
  const calls = [], times = []; let clock = 0;
  const c = createMasters({ now: () => clock, sleep: async (ms) => { clock += ms; }, fetchImpl: async (u) => { calls.push(u); times.push(clock); return { ok: true, json: async () => RESP }; } });
  await Promise.all([c.get(START), c.get(START.replace(' 0 1', ' 5 9')), c.get('8/8/8/8/8/8/8/K6k w - - 0 1')]);
  assert.equal(calls.length, 2); // la stessa posizione con altri contatori è in cache
  assert.ok(times[1] - times[0] >= 700);
  const bad = createMasters({ sleep: async () => {}, fetchImpl: async () => ({ ok: false, status: 429 }) });
  await assert.rejects(bad.get(START), (e) => e instanceof MastersError && e.status === 429);
  assert.match(mastersErrText({ status: 401 }), /accesso|login/i);
  assert.ok(mastersErrText({ status: 429 }) !== mastersErrText({ status: 500 }));
});
test('manifest: il permesso per Lichess è facoltativo, non obbligatorio', () => {
  const m = JSON.parse(readFileSync('extension/manifest.json', 'utf8'));
  assert.deepEqual(m.optional_host_permissions, ['https://explorer.lichess.ovh/*', 'https://lichess.org/*']);   // facoltativi: chiesti solo quando l'utente attiva la funzione
  assert.ok(!m.host_permissions.some((h) => /lichess/.test(h)));
});
