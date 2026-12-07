// Partita da un PGN incollato (logica pura): produce un oggetto nella stessa forma delle partite di chess.com.
import { Chess } from './lib/chess.js';

export class PgnError extends Error { constructor(code) { super(code); this.code = code; } }   // 'empty' | 'bad' | 'unfinished'

const hdr = (pgn, k) => { const m = pgn.match(new RegExp('\\[' + k + ' "([^"]*)"\\]')); return m ? m[1] : ''; };
const hash = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0; return x.toString(36); };

export function timeClassOf(tc) {
  const m = String(tc || '').match(/^(\d+)(?:\+(\d+))?$/);
  if (!m) return /^\d+\/\d+$/.test(tc || '') ? 'daily' : 'rapid';
  const est = +m[1] + 40 * +(m[2] || 0);
  return est < 180 ? 'bullet' : est < 480 ? 'blitz' : 'rapid';
}

/** Date "2025.12.07" (+ "UTCTime") → secondi Unix; 0 se assente. */
const when = (pgn) => {
  const d = (hdr(pgn, 'UTCDate') || hdr(pgn, 'Date')).match(/^(\d{4})\.(\d\d)\.(\d\d)$/);
  if (!d) return 0;
  const tm = (hdr(pgn, 'UTCTime') || '00:00:00').match(/^(\d\d):(\d\d):(\d\d)$/) || [0, 0, 0, 0];
  return Math.floor(Date.UTC(+d[1], +d[2] - 1, +d[3], +tm[1], +tm[2], +tm[3]) / 1000);
};

/**
 * Legge un PGN e lo trasforma in una partita. Rifiuta ciò che non è una partita TERMINATA (regola di fair play).
 * @param {string} text
 */
export function gameFromPgn(text) {
  const pgn = String(text || '').trim();
  if (!pgn) throw new PgnError('empty');
  const c = new Chess();
  try { c.loadPgn(pgn); } catch { throw new PgnError('bad'); }
  const moves = c.history();
  if (!moves.length) throw new PgnError('bad');
  const res = hdr(pgn, 'Result') || (pgn.match(/(1-0|0-1|1\/2-1\/2)\s*$/) || [])[1] || '*';
  const over = res === '1-0' || res === '0-1' || res === '1/2-1/2';
  if (!over && !c.isGameOver()) throw new PgnError('unfinished');
  const term = hdr(pgn, 'Termination').toLowerCase(), mate = /#$/.test(moves[moves.length - 1]);
  const lose = mate ? 'checkmated' : /time/.test(term) ? 'timeout' : 'resigned';
  const win = res === '1-0' ? 'white' : res === '0-1' ? 'black' : null;
  const side = (color, name, elo) => ({ username: hdr(pgn, name) || (color === 'white' ? 'White' : 'Black'), rating: +hdr(pgn, elo) || 0,
    result: !win ? (c.isStalemate() ? 'stalemate' : 'agreed') : win === color ? 'win' : lose });
  const tcl = timeClassOf(hdr(pgn, 'TimeControl'));
  return { url: `pgn:${hash(pgn)}:paste`, pgn, rules: 'chess', time_class: tcl, end_time: when(pgn), white: side('white', 'White', 'WhiteElo'), black: side('black', 'Black', 'BlackElo'), source: 'pgn' };
}
