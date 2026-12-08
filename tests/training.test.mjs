import test from 'node:test';
import assert from 'node:assert/strict';
import { makeItems, isCorrect, grade, pickDue, mergeItems, DAY } from '../extension/training.js';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const line = (uci, cp) => ({ cp, mate: null, depth: 12, pv: [uci] });
const R = { white: true, fens: [START, 'x'], g: { end_time: 5, white: { username: 'me' }, black: { username: 'op' } },
  hist: [{ from: 'a2', to: 'a3' }], sans: ['a3'], an: [[line('e2e4', 30), line('d2d4', 28), line('a2a3', -200)]] };

test('makeItems: crea esercizio con mosse accettabili entro tolleranza', () => {
  const it = makeItems(R, [{ cls: 'blunder', loss: 12.3, tactic: null }], 'g1', 'Me');
  assert.equal(it.length, 1);
  assert.equal(it[0].id, 'g1:0');
  assert.deepEqual(it[0].good, ['e2e4', 'd2d4']);
  assert.equal(it[0].bestSan, 'e4');
  assert.equal(it[0].playedSan, 'a3');
  assert.equal(it[0].me, 'me');
  assert.ok(isCorrect(it[0], 'd2d4') && !isCorrect(it[0], 'a2a3'));
});
test('makeItems: ignora mosse buone e mosse dell’avversario', () => {
  assert.equal(makeItems(R, [{ cls: 'good', loss: 1 }], 'g', 'me').length, 0);
  assert.equal(makeItems({ ...R, white: false }, [{ cls: 'blunder', loss: 20 }], 'g', 'me').length, 0);
});
test('grade: scatole e scadenze', () => {
  const it = { box: 0, due: 0 };
  const a = grade(it, true, 1000); assert.equal(a.box, 1); assert.equal(a.due, 1000 + DAY);
  const b = grade(a, true, 1000); assert.equal(b.box, 2); assert.equal(b.due, 1000 + 3 * DAY);
  const c = grade(b, false, 5000); assert.equal(c.box, 0); assert.equal(c.due, 5000);
  assert.equal(grade({ box: 5 }, true, 0).box, 5);
});
test('pickDue / mergeItems', () => {
  const items = [{ id: 'a', me: 'me', due: 0, box: 2, loss: 30, t: 1 }, { id: 'b', me: 'me', due: 0, box: 0, loss: 10, t: 2 }, { id: 'c', me: 'me', due: 9e12, box: 0, loss: 50, t: 3 }, { id: 'd', me: 'x', due: 0, box: 0, loss: 1, t: 4 }];
  assert.deepEqual(pickDue(items, 'Me', 1000).map((x) => x.id), ['b', 'a']);
  const m = mergeItems([{ id: 'a', box: 3, t: 1 }], [{ id: 'a', box: 0, t: 1 }, { id: 'n', box: 0, t: 9 }]);
  assert.equal(m.find((x) => x.id === 'a').box, 3);
  assert.equal(m[0].id, 'n');
});

import { addPractice, dayKey, streak, DAILY_GOAL } from '../extension/training.js';
const NOON = new Date(2026, 5, 10, 12).getTime();   // mezzogiorno locale: immune ai cambi d'ora

test('addPractice conta gli esercizi per giorno e limita la storia', () => {
  let d = {};
  d = addPractice(d, NOON); d = addPractice(d, NOON + 1000); d = addPractice(d, NOON - DAY);
  assert.equal(d[dayKey(NOON)], 2); assert.equal(d[dayKey(NOON - DAY)], 1);
  let big = {}; for (let i = 0; i < 130; i++) big = addPractice(big, NOON - i * DAY);
  assert.equal(Object.keys(big).length, 120);
});

test('streak: giorni consecutivi, regge se oggi non ci si è ancora allenati, si spezza con un buco', () => {
  const d = (...offs) => Object.fromEntries(offs.map((o) => [dayKey(NOON - o * DAY), 1]));
  assert.equal(streak({}, NOON), 0);
  assert.equal(streak(d(0, 1, 2), NOON), 3);
  assert.equal(streak(d(1, 2), NOON), 2);        // oggi non ancora: la serie di ieri vale
  assert.equal(streak(d(2, 3), NOON), 0);        // ieri saltato: serie interrotta
  assert.equal(streak(d(0, 1, 3, 4), NOON), 2);  // buco al terzo giorno
  assert.ok(DAILY_GOAL > 0);
});

import { pickDaily, lineItems } from '../extension/training.js';
const it2 = (id, o = {}) => ({ id, me: 'me', box: 0, due: 0, loss: 20, t: 1e9, seen: 0, hits: 0, ...o });
test('pickDaily: solo scaduti, al più 2 per partita, prima i più utili', () => {
  const items = [it2('g1:1'), it2('g1:2'), it2('g1:3', { loss: 90 }), it2('g2:1', { box: 4, due: 1e15 }), it2('g3:1', { box: 3 }), it2('g4:1', { seen: 4, hits: 0 })];
  const p = pickDaily(items, 'ME', 2e12, 4);
  assert.ok(!p.some((x) => x.id === 'g2:1'));                      // non ancora scaduto
  assert.equal(p.filter((x) => x.id.startsWith('g1')).length, 2);  // limite per partita
  assert.equal(p.length, 4);
  assert.equal(pickDaily(items, 'me', 2e12, 5).length, 5);          // se mancano, completa anche oltre il limite per partita
});
test('lineItems: un esercizio per ogni mossa tua nella linea', () => {
  const w = lineItems('1.e4 e5 2.Nf3 Nc6 3.Bb5', true, 'Me', 'rival', 1.7e12);
  assert.deepEqual(w.map((x) => x.bestSan), ['e4', 'Nf3', 'Bb5']);
  assert.deepEqual(w[1].good, ['g1f3']); assert.equal(w[1].kind, 'line'); assert.equal(w[1].me, 'me');
  const b = lineItems('1.e4 e5 2.Nf3 Nc6', false, 'me', 'rival');
  assert.deepEqual(b.map((x) => x.bestSan), ['e5', 'Nc6']);
  assert.deepEqual(lineItems('1.e4 Zz9 2.Nf3', true, 'me', 'r').map((x) => x.bestSan), ['e4']); // linea rotta: si ferma
});
