import test from 'node:test';
import assert from 'node:assert/strict';
import { winPct, evalWhite, classify, accuracy, bookPlies, annotatedPgn } from '../extension/analysis.js';

const line = (cp, uci, mate = null) => ({ cp, mate, pv: [uci], depth: 12 });
const W = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const B = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

test('winPct è monotona e simmetrica', () => {
  assert.equal(Math.round(winPct(0)), 50);
  assert.ok(winPct(300) > winPct(100));
  assert.ok(Math.abs(winPct(200) + winPct(-200) - 100) < 1e-9);
});

test('evalWhite converte dal punto di vista di chi muove', () => {
  const R = { fens: [W, B], an: [[line(30, 'e2e4')], [line(20, 'e7e5')]] };
  assert.equal(evalWhite(R, 0), 30);
  assert.equal(evalWhite(R, 1), -20);
});

test('mossa migliore = Migliore, perdita 0', () => {
  const R = { fens: [W, B], hist: [{ from: 'e2', to: 'e4' }], an: [[line(30, 'e2e4')], [line(-30, 'e7e5')]] };
  const c = classify(R, 0);
  assert.equal(c.isTop, true); assert.equal(c.cls, 'best'); assert.equal(c.loss, 0);
});

test('svista: la valutazione crolla dopo la mossa giocata', () => {
  // prima +0.30, dopo la mossa il nero (a muovere) vede +8.00 → per il bianco −8.00
  const R = { fens: [W, B], hist: [{ from: 'f2', to: 'f3' }], an: [[line(30, 'e2e4')], [line(800, 'e7e5')]] };
  const c = classify(R, 0);
  assert.equal(c.cls, 'blunder'); assert.ok(c.loss > 30);
});

test('imprecisione: piccola perdita', () => {
  const R = { fens: [W, B], hist: [{ from: 'd2', to: 'd4' }], an: [[line(40, 'e2e4')], [line(-10, 'd7d5')]] };
  // before 40 → after −(−10)=+10: perdita ≈ 4% → good
  assert.equal(classify(R, 0).cls, 'good');
});

test('matto mancato', () => {
  const R = { fens: [W, B], hist: [{ from: 'a2', to: 'a3' }], an: [[line(9990, 'h5f7', 1)], [line(0, 'e7e5')]] };
  assert.equal(classify(R, 0).missedMate, true);
});

test('posizione terminale per matto', () => {
  const fenWhiteToMove = 'k7/8/8/8/8/8/8/K7 w - - 0 1';
  const R = { fens: [W, fenWhiteToMove], an: [[line(0, 'e2e4')], null], finalMate: true };
  assert.equal(evalWhite(R, 1), -10000);
});

test('accuracy e bookPlies', () => {
  const R = { fens: [W, B], hist: [{ from: 'e2', to: 'e4' }], an: [[line(30, 'e2e4')], [line(-30, 'e7e5')]] };
  const cl = [classify(R, 0)];
  assert.equal(accuracy(R, cl).w, 100);
  assert.equal(accuracy(R, cl).b, null);
  assert.equal(bookPlies(R), 1);
});

test('PGN annotato: intestazioni, NAG, eval e mossa migliore', () => {
  const R = {
    fens: [W, B, W], sans: ['f3', 'e5'], hist: [{ from: 'f2', to: 'f3' }, { from: 'e7', to: 'e5' }], finalMate: false,
    an: [[line(30, 'e2e4')], [line(800, 'e7e5')], [line(0, 'g1f3')]],
  };
  const cl = [classify(R, 0), null];
  const pgn = annotatedPgn(R, cl, '[Event "Live"]\n[White "a"]\n[Black "b"]\n[Result "1-0"]\n\n1. f3 e5 1-0', (i, u) => (u === 'e2e4' ? 'e4' : u));
  assert.match(pgn, /\[Annotator "ChessKing"\]/);
  assert.match(pgn, /\[Result "1-0"\]/);
  assert.match(pgn, /1\. f3\?\? \{ \[%eval -8\.00\] Migliore: e4 \(0\.30\)\. \}/);
  assert.match(pgn, /e5 \{ \[%eval 0\.00\] \}/);
  assert.ok(pgn.trim().endsWith('1-0'));
});
