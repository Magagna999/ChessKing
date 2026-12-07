// Analisi dell'orologio dai commenti [%clk h:mm:ss.s] dei PGN di chess.com. Logica pura.

const toSec = (s) => { const p = s.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0]; };

// Tempo rimasto (secondi) dopo ciascuna mossa, in ordine di ply. [] se il PGN non ha orologio.
export function parseClocks(pgn) {
  const out = []; const re = /\{[^}]*?\[%clk\s+([\d:.]+)\][^}]*\}/g; let m;
  while ((m = re.exec(String(pgn || '')))) out.push(toSec(m[1]));
  return out;
}

// Cadenza dall'intestazione TimeControl: "600", "180+2", "1/86400" (corrispondenza → null).
export function parseTimeControl(pgn) {
  const m = String(pgn || '').match(/\[TimeControl\s+"([^"]+)"\]/);
  if (!m || m[1].includes('/')) return null;
  const [b, i] = m[1].split('+').map(Number);
  return Number.isFinite(b) ? { base: b, inc: Number.isFinite(i) ? i : 0 } : null;
}

// Tempo speso per ogni mossa (secondi). Ritorna null se i dati non bastano.
export function timeUsed(pgn) {
  const clocks = parseClocks(pgn), tc = parseTimeControl(pgn);
  if (!clocks.length || !tc) return null;
  const used = clocks.map((c, i) => {
    const prev = i >= 2 ? clocks[i - 2] : tc.base;
    return Math.max(0, +(prev + tc.inc - c).toFixed(2));
  });
  return { clocks, used, base: tc.base, inc: tc.inc };
}

// Soglia di "zeitnot": meno di max(10 s, 8% del tempo base).
export const troubleLimit = (base) => Math.max(10, base * 0.08);

// Statistiche di un lato (parity: 0 = bianco, 1 = nero).
export function sideStats(t, parity, cl = null) {
  if (!t) return null;
  const idx = t.clocks.map((_, i) => i).filter((i) => i % 2 === parity);
  if (!idx.length) return null;
  const lim = troubleLimit(t.base);
  const used = idx.map((i) => t.used[i]);
  const trouble = idx.filter((i) => t.clocks[i] < lim);
  const longest = idx.reduce((b, i) => (t.used[i] > t.used[b] ? i : b), idx[0]);
  const bad = cl ? trouble.filter((i) => cl[i] && (cl[i].cls === 'mistake' || cl[i].cls === 'blunder')).length : null;
  return {
    moves: idx.length, avgUsed: used.reduce((a, b) => a + b, 0) / used.length,
    longest: { ply: longest, secs: t.used[longest] },
    troubleMoves: trouble.length, firstTrouble: trouble.length ? trouble[0] : null, errorsInTrouble: bad,
    minClock: Math.min(...idx.map((i) => t.clocks[i])), finalClock: t.clocks[idx[idx.length - 1]],
  };
}

export const fmtSecs = (s) => (s >= 60 ? `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s` : `${s < 10 ? s.toFixed(1) : Math.round(s)}s`);
