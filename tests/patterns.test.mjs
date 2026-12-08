import test from 'node:test';
import assert from 'node:assert/strict';
import { findPatterns } from '../extension/patterns.js';

const rec = (i, o = {}) => ({ id: String(i), t: 1000 + i, white: i % 2 === 0, tc: 'blitz', score: 1, acc: 80, moves: 40, opening: 'Italian', ph: { opening: 1, middle: 1, end: 1 }, k: { blunder: 0, mistake: 0, inacc: 0, brill: 0 }, ...o });
const many = (n, f) => Array.from({ length: n }, (_, i) => rec(i, f(i)));

test('pochi dati: nessuno schema', () => assert.deepEqual(findPatterns(many(8, () => ({}))), []));
test('dati uniformi: nessuno schema', () => assert.deepEqual(findPatterns(many(20, () => ({}))), []));
test('fase debole', () => {
  const p = findPatterns(many(20, () => ({ ph: { opening: 1, middle: 5, end: 1.2 } })));
  assert.equal(p[0].key, 'phase'); assert.equal(p[0].vars.phase, 'middle');
});
test('più errori con un colore', () => {
  const p = findPatterns(many(20, (i) => ({ k: { blunder: i % 2 ? 2 : 0, mistake: 0, inacc: 0, brill: 0 } })));
  assert.ok(p.some((x) => x.key === 'color' && x.vars.side === 'b'));
});
test('ritmo e dopo una sconfitta', () => {
  const tc = findPatterns(many(20, (i) => ({ tc: i % 2 ? 'bullet' : 'rapid', acc: i % 2 ? 65 : 85 })));
  assert.ok(tc.some((x) => x.key === 'tc' && x.vars.tc === 'bullet' && x.vars.gap === 20));
  const tilt = findPatterns(many(24, (i) => ({ score: i % 3 === 0 ? 0 : 1, acc: i % 3 === 1 ? 60 : 85 })));
  assert.ok(tilt.some((x) => x.key === 'tilt'));
});
test('svarioni quasi ovunque, apertura debole, al massimo 4 schemi', () => {
  const p = findPatterns(many(20, (i) => ({ k: { blunder: 1, mistake: 0, inacc: 0, brill: 0 }, opening: i < 5 ? 'Caro-Kann' : 'Italian', acc: i < 5 ? 60 : 85 })));
  assert.ok(p.some((x) => x.key === 'blunder')); assert.ok(p.some((x) => x.key === 'opening' && x.vars.name === 'Caro-Kann'));
  assert.ok(p.length <= 4);
});
