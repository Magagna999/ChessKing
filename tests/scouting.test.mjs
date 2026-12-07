import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScout, movesOf, fmtLine } from '../extension/scouting.js';

const pgn = (moves, eco = 'Italian-Game-Giuoco-Piano-4.c3') =>
  `[Event "Live Chess"]\n[ECOUrl "https://www.chess.com/openings/${eco}"]\n\n${moves}`;
const ITA = '1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:03:00]} 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 1-0';
const SIC = '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 0-1';
const QGD = '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 1/2-1/2';

let id = 0;
function game(white, black, wres, bres, pg, extra = {}) {
  return { url: `https://www.chess.com/game/live/${++id}`, pgn: pg, rules: 'chess', time_class: 'blitz', end_time: 1_760_000_000 + id,
    white: { username: white, rating: 1500, result: wres }, black: { username: black, rating: 1500, result: bres }, ...extra };
}

test('movesOf rimuove intestazioni, commenti, numeri e risultato', () => {
  assert.deepEqual(movesOf(ITA), ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6']);
  assert.equal(fmtLine(['e4', 'e5', 'Nf3']), '1.e4 e5 2.Nf3');
});

test('conteggi totali e per colore', () => {
  const g = [
    game('Rival', 'Opp1', 'win', 'checkmated', pgn(ITA)),
    game('Rival', 'Opp2', 'resigned', 'win', pgn(ITA)),
    game('Opp3', 'Rival', 'checkmated', 'win', pgn(SIC, 'Sicilian-Defense-Open-Variation')),
    game('Opp4', 'Rival', 'agreed', 'agreed', pgn(QGD, 'Queens-Gambit-Declined')),
  ];
  const r = computeScout('rival', g, { username: 'Rival' });
  assert.equal(r.sample, 4);
  assert.deepEqual([r.overall.w, r.overall.d, r.overall.l], [2, 1, 1]);
  assert.equal(r.asWhite.n, 2); assert.equal(r.asBlack.n, 2);
  assert.equal(r.asBlack.w, 1);
});

test('ignora varianti diverse da chess', () => {
  const g = [game('Rival', 'x', 'win', 'checkmated', pgn(ITA)), game('Rival', 'y', 'win', 'checkmated', pgn(ITA), { rules: 'chess960' })];
  assert.equal(computeScout('rival', g, {}).sample, 1);
});

test('nomi utente case-insensitive', () => {
  const g = [game('RIVAL', 'x', 'win', 'checkmated', pgn(ITA))];
  assert.equal(computeScout('rival', g, {}).asWhite.n, 1);
});

test('nome apertura da ECOUrl', () => {
  const g = [game('Rival', 'x', 'win', 'checkmated', pgn(ITA))];
  assert.equal(computeScout('rival', g, {}).openingsWhite[0].name, 'Italian Game Giuoco Piano');
});

test('repertorio: prima mossa, risposte del nero e linee', () => {
  const g = [];
  for (let i = 0; i < 8; i++) g.push(game('Rival', 'x', 'win', 'checkmated', pgn(ITA)));
  for (let i = 0; i < 2; i++) g.push(game('Rival', 'x', 'checkmated', 'win', pgn(QGD, 'Queens-Gambit-Declined')));
  for (let i = 0; i < 7; i++) g.push(game('x', 'Rival', 'win', 'checkmated', pgn(SIC, 'Sicilian-Defense')));
  for (let i = 0; i < 3; i++) g.push(game('x', 'Rival', 'win', 'checkmated', pgn('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0', 'Ruy-Lopez')));
  const rp = computeScout('rival', g, {}).repertoire;
  assert.equal(rp.whiteFirst[0].key, 'e4');
  assert.equal(rp.whiteFirst[0].n, 8);
  assert.equal(Math.round(rp.whiteFirst[0].share * 100), 80);
  assert.equal(rp.blackVs.e4[0].key, 'c5');
  assert.equal(rp.blackVs.e4[0].n, 7);
  assert.equal(rp.linesWhite[0].key, '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5');
  assert.equal(rp.linesBlack[0].n, 7);
});

test('consigli: tempo, matto, campione piccolo', () => {
  const few = computeScout('rival', [game('Rival', 'x', 'win', 'checkmated', pgn(ITA))], {});
  assert.ok(few.tips.some((t) => /Campione piccolo/.test(t)));
  const g = [];
  for (let i = 0; i < 25; i++) g.push(game('Rival', 'x', 'timeout', 'win', pgn(ITA)));
  const r = computeScout('rival', g, {});
  assert.ok(r.tips.some((t) => /a tempo/.test(t)));
});

test('nessuna partita: nessun crash e avviso propagato', () => {
  const r = computeScout('rival', [], { username: 'Rival' }, {}, 'bloccato');
  assert.equal(r.sample, 0); assert.equal(r.warning, 'bloccato');
  assert.deepEqual(r.repertoire.whiteFirst, []);
});

test('scontri diretti con me', () => {
  const g = [
    game('Rival', 'Me', 'win', 'checkmated', pgn(ITA)),
    game('Me', 'Rival', 'win', 'resigned', pgn(ITA)),
    game('Rival', 'Altro', 'win', 'checkmated', pgn(ITA)),
  ];
  const r = computeScout('rival', g, {}, {}, null, 'me');
  assert.equal(r.h2h.n, 2);
  assert.deepEqual(r.h2h.scouted, { w: 1, d: 0, l: 1 });
  assert.equal(computeScout('rival', g, {}).h2h, null);
});

test('andamento rating sul ritmo principale', () => {
  const g = [];
  for (let i = 0; i < 20; i++) {
    const x = game('Rival', 'x', 'win', 'checkmated', pgn(ITA)); x.white.rating = 1500 + i * 5; x.end_time = 1_760_000_000 + i; g.push(x);
  }
  g.push(game('Rival', 'y', 'win', 'checkmated', pgn(ITA), { time_class: 'bullet' }));
  const t = computeScout('rival', g, {}).ratingTrend;
  assert.equal(t.tc, 'blitz'); assert.equal(t.first, 1500); assert.equal(t.last, 1595); assert.equal(t.delta, 95);
  assert.equal(computeScout('rival', [game('Rival', 'x', 'win', 'checkmated', pgn(ITA))], {}).ratingTrend, null);
});

test('gestione del tempo dell\'avversario: zeitnot e partite veloci', () => {
  const clk = (n, t) => `{[%clk 0:00:${String(t).padStart(2, '0')}.0]}`;
  const pgnT = (w, b) => `[TimeControl "60"]\n\n1. e4 ${clk(1, w[0])} 1... e5 ${clk(1, b[0])} 2. Nf3 ${clk(1, w[1])} 2... Nc6 ${clk(1, b[1])} 1-0`;
  const g = [];
  for (let i = 0; i < 12; i++) g.push(game('Rival', 'x', 'win', 'checkmated', pgnT([59, 58], [59, 5])));  // io (bianco): rapido; avversario in zeitnot non conta
  const r = computeScout('rival', g, {});
  assert.equal(r.clock.games, 12);
  assert.ok(r.clock.quickShare >= 0.5);               // mosse in ~1 s
  assert.equal(r.clock.troubleShare, 0);              // il bianco (Rival) non va in zeitnot
  assert.ok(r.tips.some((t) => /molto in fretta/.test(t)));
  const g2 = []; for (let i = 0; i < 12; i++) g2.push(game('x', 'Rival', 'checkmated', 'win', pgnT([59, 58], [50, 5]))); // Rival è nero: 5 s < 10 s
  const r2 = computeScout('rival', g2, {});
  assert.equal(r2.clock.troubleShare, 1);
  assert.ok(r2.tips.some((t) => /zeitnot/.test(t)));
  assert.equal(computeScout('rival', [game('Rival', 'x', 'win', 'checkmated', pgn(ITA))], {}).clock, null);
});
