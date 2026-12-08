import test from 'node:test';
import assert from 'node:assert/strict';
import { gameFromPgn, PgnError, timeClassOf } from '../extension/pgn.js';
import { gameFromLichess, lichessGames, gamesUrl, LichessError, parseLichessId, lichessGame, gameUrl } from '../extension/lichess.js';

const PGN = '[Event "x"]\n[White "Ann"]\n[Black "Bob"]\n[WhiteElo "1500"]\n[BlackElo "1480"]\n[Result "1-0"]\n[TimeControl "180+2"]\n[Date "2025.12.07"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
test('gameFromPgn: giocatori, risultato, ritmo, data', () => {
  const g = gameFromPgn(PGN);
  assert.equal(g.white.username, 'Ann'); assert.equal(g.white.result, 'win'); assert.equal(g.black.result, 'checkmated');
  assert.equal(g.white.rating, 1500); assert.equal(g.time_class, 'blitz'); assert.ok(g.end_time > 1.7e9);
  assert.ok(/^pgn:.*:paste$/.test(g.url)); assert.equal(gameFromPgn(PGN).url, g.url);   // stabile; non finisce con cifre (niente collisioni con gli ID chess.com)
});
test('gameFromPgn: vuoto, illeggibile e partita non terminata sono rifiutati', () => {
  const code = (s) => { try { gameFromPgn(s); } catch (e) { return e instanceof PgnError && e.code; } };
  assert.equal(code('  '), 'empty'); assert.equal(code('questo non è un PGN'), 'bad');
  assert.equal(code('[Result "*"]\n\n1. e4 e5 2. Nf3 *'), 'unfinished');
});
test('timeClassOf', () => { assert.equal(timeClassOf('60'), 'bullet'); assert.equal(timeClassOf('600'), 'rapid'); assert.equal(timeClassOf('1/86400'), 'daily'); assert.equal(timeClassOf('-'), 'rapid'); });

const LJ = { id: 'AbCd1234', variant: 'standard', speed: 'blitz', status: 'resign', winner: 'black', lastMoveAt: 1.76e12, pgn: '1. e4 e5 0-1', players: { white: { user: { name: 'Me' }, rating: 1700 }, black: { user: { name: 'Rival' }, rating: 1720 } } };
test('gameFromLichess: risultati e colore dell\'utente', () => {
  const g = gameFromLichess(LJ, 'me');
  assert.equal(g.meColor, 'white'); assert.equal(g.black.result, 'win'); assert.equal(g.white.result, 'resigned');
  assert.equal(g.time_class, 'blitz'); assert.equal(g.url, 'https://lichess.org/AbCd1234');
  assert.equal(gameFromLichess({ ...LJ, status: 'started' }, 'me'), null);          // non terminata
  assert.equal(gameFromLichess({ ...LJ, variant: 'atomic' }, 'me'), null);          // non standard
});
test('lichessGames: URL, NDJSON e errori', async () => {
  const calls = [];
  const ok = await lichessGames('Me', { fetchImpl: async (u) => { calls.push(u); return { ok: true, text: async () => JSON.stringify(LJ) + '\n' + 'garbage\n' + JSON.stringify({ ...LJ, id: 'Z' }) + '\n' }; } });
  assert.equal(ok.length, 2); assert.equal(calls[0], gamesUrl('Me', 40));
  await assert.rejects(lichessGames('Me', { fetchImpl: async () => ({ ok: false, status: 404 }) }), (e) => e instanceof LichessError && e.status === 404);
  await assert.rejects(lichessGames('../x'), LichessError);                          // nome non valido: nessuna richiesta
});

test('parseLichessId: link, ID e pagine che non sono partite', () => {
  assert.equal(parseLichessId('https://lichess.org/AbCdEfGh'), 'AbCdEfGh');
  assert.equal(parseLichessId('https://lichess.org/AbCdEfGh/black#12'), 'AbCdEfGh');
  assert.equal(parseLichessId('lichess.org/AbCdEfGhIJKL'), 'AbCdEfGh');           // ID a 12 caratteri (partita come nero)
  assert.equal(parseLichessId('AbCdEfGh'), 'AbCdEfGh');
  for (const x of ['', 'https://lichess.org/', 'https://lichess.org/analysis', 'https://lichess.org/training/12', 'https://example.com/AbCdEfGh', 'AbC', 'https://lichess.org/@/Ann']) assert.equal(parseLichessId(x), null, x);
});
test('lichessGame: una partita terminata sì; in corso, variante, 404 e 429 no', async () => {
  const mk = (j, status = 200) => async () => ({ ok: status === 200, status, json: async () => j });
  const g = await lichessGame('AbCd1234', 'me', { fetchImpl: mk(LJ) });
  assert.equal(g.meColor, 'white'); assert.equal(g.url, 'https://lichess.org/AbCd1234');
  const code = async (f) => { try { await f(); } catch (e) { return e.code || e.status; } };
  assert.equal(await code(() => lichessGame('AbCd1234', '', { fetchImpl: mk({ ...LJ, status: 'started' }) })), 'unfinished');
  assert.equal(await code(() => lichessGame('AbCd1234', '', { fetchImpl: mk({ ...LJ, status: 'created' }) })), 'unfinished');
  assert.equal(await code(() => lichessGame('AbCd1234', '', { fetchImpl: mk({ ...LJ, variant: 'crazyhouse' }) })), 'variant');
  assert.equal(await code(() => lichessGame('AbCd1234', '', { fetchImpl: mk({}, 404) })), 404);
  assert.equal(await code(() => lichessGame('AbCd1234', '', { fetchImpl: mk({}, 429) })), 429);
  assert.equal(await code(() => lichessGame('../etc', '', { fetchImpl: mk(LJ) })), 404);   // ID non valido: nessuna richiesta
  assert.ok(gameUrl('AbCd1234').startsWith('https://lichess.org/game/export/AbCd1234?'));
});
