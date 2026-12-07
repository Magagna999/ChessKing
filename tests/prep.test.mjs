import test from 'node:test';
import assert from 'node:assert/strict';
import { prepPlan, sansOfLine } from '../extension/prep.js';

const e = (key, n, pct, share = 0.5) => ({ key, n, pct, share });
const base = () => ({ sample: 40, overall: { l: 10 }, lossHow: { timeout: 1 }, clock: null,
  repertoire: { whiteFirst: [e('e4', 20, 0.7, 0.7), e('d4', 8, 0.3, 0.3)], linesWhite: [e('1.e4 e5 2.Nf3 Nc6 3.Bb5 a6', 8, 0.7)], linesBlack: [e('1.e4 c5 2.Nf3 d6 3.d4 cxd4', 6, 0.4)],
    blackVs: { e4: [e('c5', 6, 0.7), e('e5', 3, 0.7)], d4: [e('d5', 5, 0.3), e('Nf6', 3, 0.4)] } } });

test('prepPlan: sceglie la prima mossa dove lui rende meno', () => {
  const p = prepPlan(base());
  assert.equal(p.asWhite.move, 'd4');
  assert.equal(p.asWhite.expect[0].reply, 'd5');
  assert.equal(p.asWhite.other.move, 'e4');
  assert.equal(p.asBlack.expect.move, 'e4');
  assert.equal(p.asBlack.weak.move, 'd4');
});
test('prepPlan: campione piccolo → null; ritmo dal clock', () => {
  assert.equal(prepPlan({ ...base(), sample: 5 }), null);
  const r = base(); r.clock = { troubleShare: 0.5, quickShare: 0.1 };
  assert.deepEqual(prepPlan(r).pace, ['zeit']);
  const q = base(); q.clock = { troubleShare: 0.05, quickShare: 0.6 };
  assert.deepEqual(prepPlan(q).pace, ['fast']);
});
test('sansOfLine', () => { assert.deepEqual(sansOfLine('1.e4 e5 2.Nf3'), ['e4', 'e5', 'Nf3']); });
