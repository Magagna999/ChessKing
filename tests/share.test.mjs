import test from 'node:test';
import assert from 'node:assert/strict';
import { shareData } from '../extension/share.js';

test('shareData: esito, precisione e segni', () => {
  const R = { white: true, g: { end_time: 9, time_class: 'blitz', pgn: '', white: { username: 'a', rating: 1500, result: 'win' }, black: { username: 'b', rating: 1400, result: 'resigned' } },
    fens: ['x w', 'y b', 'z w'], an: [[{ cp: 0, mate: null, depth: 5, pv: ['e2e4'] }], [{ cp: 0, mate: null, depth: 5, pv: ['e7e5'] }], null], hist: [{}, {}], sans: ['e4', 'e5'] };
  const cl = [{ cls: 'best', acc: 100, loss: 0, tactic: null }, { cls: 'blunder', acc: 20, loss: 30, tactic: null }];
  const d = shareData(R, cl);
  assert.equal(d.result, '1–0');
  assert.equal(d.series.length, 3);
  assert.equal(d.black.k.blunder, 1);
  assert.equal(d.white.k.blunder, 0);
  assert.deepEqual(d.marks, [{ i: 2, par: 1 }]);
});
