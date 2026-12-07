import test from 'node:test';
import assert from 'node:assert/strict';
import { gameRecord, summarizeProgress } from '../extension/progress.js';

const cl = (losses, cls) => losses.map((l, i) => ({ loss: l, cls: cls ? cls[i] : 'best', acc: 100 - l, tactic: null }));
const mkR = (white, end = 1) => ({ white, g: { end_time: end, time_class: 'blitz', white: { username: 'me', rating: 1500, result: 'win' }, black: { username: 'op', rating: 1400, result: 'resigned' }, pgn: '[ECOUrl "https://www.chess.com/openings/Italian-Game-Giuoco-Piano"]' } });

test('gameRecord: fasi, conteggi e punteggio', () => {
  const losses = Array.from({ length: 70 }, (_, i) => (i % 2 === 0 ? (i < 20 ? 1 : i < 60 ? 6 : 12) : 0));
  const types = losses.map((l) => (l >= 12 ? 'blunder' : l >= 6 ? 'mistake' : 'best'));
  const r = gameRecord(mkR(true), cl(losses, types), 'g1');
  assert.equal(r.score, 1);
  assert.equal(r.moves, 35);
  assert.equal(r.ph.opening, 1);
  assert.equal(r.ph.middle, 6);
  assert.equal(r.ph.end, 12);
  assert.equal(r.k.blunder, 5);
  assert.equal(r.k.mistake, 20);
  assert.equal(r.opening, 'Italian Game Giuoco Piano');
});
test('gameRecord: nero usa le mosse dispari', () => {
  const r = gameRecord(mkR(false), cl([0, 10, 0, 10], ['best', 'blunder', 'best', 'blunder']), 'g2');
  assert.equal(r.k.blunder, 2);
  assert.equal(r.ph.opening, 10);
});
test('summarizeProgress: vuoto, andamento, fase peggiore, aperture', () => {
  assert.equal(summarizeProgress([]), null);
  const mk = (i, acc, op) => ({ id: 'x' + i, t: i, white: i % 2 === 0, tc: 'blitz', acc, score: acc > 70 ? 1 : 0, moves: 30, opening: op, ph: { opening: 1, middle: 8, end: 3 }, k: { blunder: 1, mistake: 1, inacc: 2, brill: 0 } });
  const recs = [60, 62, 64, 66, 80, 82, 84, 86, 88, 90].map((a, i) => mk(i, a, i < 4 ? 'Sicilian Defense' : 'Italian Game'));
  const s = summarizeProgress(recs);
  assert.equal(s.n, 10);
  assert.ok(s.trend > 15);
  assert.equal(s.worstPhase, 'middle');
  assert.equal(s.per100.blunder, 3.3);
  assert.equal(s.weakOpenings[0].key, 'Sicilian Defense');
  assert.equal(s.byColor.length, 2);
});

test('finali: tipo, perdita media e aggregazione', () => {
  const mid = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w';
  const fens = Array.from({ length: 50 }, (_, i) => (i < 30 ? mid : '3r4/5pk1/8/8/8/8/5PK1/3R4 w'));
  const R = { ...mkR(true), fens };
  const losses = Array.from({ length: 49 }, (_, i) => (i >= 30 && i % 2 === 0 ? 8 : 0));
  const r = gameRecord(R, cl(losses), 'e1');
  assert.equal(r.eg.type, 'rook');
  assert.equal(r.eg.ply, 30);
  assert.equal(r.eg.loss, 8);
  const s = summarizeProgress([{ ...r, t: 1 }, { ...r, id: 'e2', t: 2 }]);
  assert.equal(s.endgames[0].type, 'rook');
  assert.equal(s.endgames[0].n, 2);
});
