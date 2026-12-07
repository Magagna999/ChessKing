import test from 'node:test';
import assert from 'node:assert/strict';
import { parseClocks, parseTimeControl, timeUsed, sideStats, troubleLimit, fmtSecs } from '../extension/clock.js';

const PGN = `[TimeControl "180+2"]\n\n1. e4 {[%clk 0:02:59.5]} 1... e5 {[%clk 0:02:58]} 2. Nf3 {[%clk 0:02:55.5]} 2... Nc6 {[%clk 0:02:50]} 3. Bb5 {[%clk 0:02:40]} 3... a6 {[%clk 0:00:05.5]} 1-0`;

test('parseClocks legge i tempi in secondi', () => {
  assert.deepEqual(parseClocks(PGN), [179.5, 178, 175.5, 170, 160, 5.5]);
  assert.deepEqual(parseClocks('1. e4 e5'), []);
});
test('parseTimeControl', () => {
  assert.deepEqual(parseTimeControl(PGN), { base: 180, inc: 2 });
  assert.deepEqual(parseTimeControl('[TimeControl "600"]'), { base: 600, inc: 0 });
  assert.equal(parseTimeControl('[TimeControl "1/86400"]'), null);
  assert.equal(parseTimeControl('niente'), null);
});
test('timeUsed: considera base e incremento', () => {
  const t = timeUsed(PGN);
  assert.deepEqual(t.used, [2.5, 4, 6, 10, 17.5, 166.5]);   // 180+2-179.5, 180+2-178, 179.5+2-175.5, ...
});
test('timeUsed null senza orologio o cadenza', () => {
  assert.equal(timeUsed('[TimeControl "180"]\n\n1. e4 e5'), null);
  assert.equal(timeUsed('1. e4 {[%clk 0:03:00]}'), null);
});
test('sideStats: medie, zeitnot ed errori in zeitnot', () => {
  const t = timeUsed(PGN);
  const cl = [null, null, null, null, null, { cls: 'blunder' }];
  const b = sideStats(t, 1, cl);                 // nero: 178, 170, 5.5
  assert.equal(b.moves, 3);
  assert.equal(b.troubleMoves, 1); assert.equal(b.firstTrouble, 5); assert.equal(b.errorsInTrouble, 1);
  assert.equal(b.longest.ply, 5);
  const w = sideStats(t, 0);                     // bianco: 2.5, 6, 17.5
  assert.equal(w.troubleMoves, 0); assert.equal(w.errorsInTrouble, null);
  assert.ok(Math.abs(w.avgUsed - 8.666) < 0.01);
});
test('soglie e formati', () => {
  assert.equal(troubleLimit(60), 10); assert.equal(troubleLimit(600), 48);
  assert.equal(fmtSecs(4.25), '4.3s'); assert.equal(fmtSecs(75), '1m15s'); assert.equal(fmtSecs(42), '42s');
});
