// Logica pura di valutazione mosse (nessuna dipendenza dal DOM / dal motore).
import { Chess } from './lib/chess.js';
export const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

// cp dal punto di vista del bianco per la posizione i. an[i]: array MultiPV (side-to-move pov), null = terminale.
export function evalWhite(R, i) {
  const a = R.an[i];
  const turn = R.fens[i].split(' ')[1];
  if (!a) {
    if (i === R.fens.length - 1 && R.finalMate) return turn === 'w' ? -10000 : 10000;
    return 0;
  }
  if (!a.length) return 0;
  return turn === 'w' ? a[0].cp : -a[0].cp;
}

const CLS = [[2, 'best', 'Ottima'], [5, 'good', 'Buona'], [10, 'inacc', 'Imprecisione'], [20, 'mistake', 'Errore'], [101, 'blunder', 'Svista']];

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const mv = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

// Applica una sequenza UCI su una posizione; ritorna le mosse verbose (si ferma alla prima non valida).
function play(fen, ucis) {
  const c = new Chess(fen); const out = [];
  for (const u of ucis) { try { out.push(c.move(mv(u))); } catch { break; } }
  return { c, out };
}

// Cattura "gratis": il pezzo catturato vale ≥3 e chi ha subito la cattura non può ricatturare sulla casa.
function freeCapture(fen, uci) {
  const { c, out } = play(fen, [uci]);
  const m = out[0];
  if (!m || !m.captured || VAL[m.captured] < 3) return null;
  const recapture = c.moves({ verbose: true }).some((x) => x.to === m.to && x.captured);
  return recapture ? null : { piece: m.captured, square: m.to };
}

// Tattiche sulla mossa i: pezzo lasciato in presa, occasione mancata, mossa brillante.
export function tactic(R, i, loss) {
  const a = R.an[i], b = R.an[i + 1];
  if (!a || !a[0]) return null;
  const played = R.hist[i];
  const uci = played.from + played.to + (played.promotion || '');
  const top = a[0].pv[0];
  // Occasione mancata: la mossa migliore vince un pezzo gratis e non è stata giocata.
  if (loss >= 10 && top !== uci) {
    const fc = freeCapture(R.fens[i], top);
    if (fc) return { type: 'missed', piece: fc.piece, square: fc.square };
  }
  // Pezzo lasciato in presa: la risposta migliore dell'avversario cattura gratis.
  if (loss >= 10 && b && b[0]) {
    const fc = freeCapture(R.fens[i + 1], b[0].pv[0]);
    if (fc) return { type: 'hang', piece: fc.piece, square: fc.square };
  }
  // Mossa brillante: migliore (o quasi), sacrifica materiale (≥3) senza ricatturare e resta in vantaggio equo.
  if (loss <= 2 && a[0].pv.length >= 3) {
    const before = winPct(a[0].cp);
    if (before >= 45 && before <= 88) {
      const { out } = play(R.fens[i], a[0].pv.slice(0, 3));
      if (out.length === 3 && out[0].from + out[0].to === uci.slice(0, 4)) {
        const gain = out[0].captured ? VAL[out[0].captured] : 0;
        const lost = out[1].captured ? VAL[out[1].captured] : 0;
        const back = out[2].captured && out[2].to === out[1].to ? VAL[out[2].captured] : 0;
        if (lost >= 3 && lost - gain - back >= 3) return { type: 'brilliant' };
      }
    }
  }
  return null;
}

// Classifica la mossa i (da fens[i] a fens[i+1]).
export function classify(R, i) {
  const a = R.an[i], b = R.an[i + 1];
  if (!a || !a.length || b === undefined) return null;
  const turn = R.fens[i].split(' ')[1];
  const sign = turn === 'w' ? 1 : -1;
  const before = winPct(a[0].cp);
  const after = winPct(sign * evalWhite(R, i + 1));
  const loss = Math.max(0, before - after);
  const played = R.hist[i];
  const uci = played.from + played.to + (played.promotion || '');
  const isTop = a[0].pv[0] === uci;
  const c = isTop ? CLS[0] : CLS.find((x) => loss <= x[0]);
  const missedMate = !isTop && a[0].mate !== null && a[0].mate > 0 && !(a.some((l) => l.pv[0] === uci && l.mate !== null && l.mate > 0));
  return {
    loss, isTop, missedMate, tactic: tactic(R, i, loss),
    acc: Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)),
    cls: c[1], label: isTop ? 'Migliore' : c[2],
  };
}

// Quanti dei primi plies sono "di teoria": mosse entro 5% di perdita nelle prime `maxPlies` mosse.
export function bookPlies(R, maxPlies = 8) {
  let n = 0;
  for (let i = 0; i < Math.min(maxPlies, R.hist.length); i++) {
    const c = classify(R, i);
    if (!c || c.loss > 5) break;
    n++;
  }
  return n;
}

export function accuracy(R, cl) {
  const mine = { w: [], b: [] };
  cl.forEach((c, i) => { if (c) mine[i % 2 === 0 ? 'w' : 'b'].push(c.acc); });
  const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
  return { w: avg(mine.w), b: avg(mine.b) };
}

export const TACTIC_TXT = {
  hang: (t) => `Pezzo lasciato in presa (${PIECE_IT[t.piece]} in ${t.square}).`,
  missed: (t) => `Occasione mancata: si vinceva ${PIECE_IT[t.piece]} in ${t.square}.`,
  brilliant: () => 'Mossa brillante (sacrificio).',
};
export const PIECE_IT = { p: 'un pedone', n: 'un cavallo', b: 'un alfiere', r: 'una torre', q: 'la donna' };
const NAG = { inacc: '?!', mistake: '?', blunder: '??' };
const fmtEval = (R, i) => { // valutazione (punto di vista del bianco) della posizione i
  const a = R.an[i];
  if (!a) return i === R.fens.length - 1 && R.finalMate ? '#0' : '0.00';
  if (!a.length) return '0.00';
  const turn = R.fens[i].split(' ')[1];
  if (a[0].mate !== null) { const m = turn === 'w' ? a[0].mate : -a[0].mate; return '#' + m; }
  return (evalWhite(R, i) / 100).toFixed(2);
};

// PGN annotato: intestazioni originali + commenti [%eval], NAG (?!, ?, ??) e mossa migliore alternativa.
// sanOf(i, uci) -> SAN della mossa uci nella posizione i.
export function annotatedPgn(R, cl, originalPgn, sanOf) {
  const head = (String(originalPgn).match(/^(\s*\[[^\]]*\]\s*)+/) || [''])[0].trim().split('\n').filter((l) => !/^\[(Annotator|Engine)\s/.test(l));
  head.push('[Annotator "ChessKing"]', '[Engine "Stockfish 19"]');
  const out = [];
  R.sans.forEach((san, i) => {
    const white = i % 2 === 0;
    const c = cl ? cl[i] : null;
    let s = white ? `${i / 2 + 1}. ${san}` : (out.length && !out[out.length - 1].endsWith('}') ? san : `${Math.floor(i / 2) + 1}... ${san}`);
    if (c && c.tactic && c.tactic.type === 'brilliant') s += '!!';
    else if (c && NAG[c.cls]) s += NAG[c.cls];
    let cm = `[%eval ${fmtEval(R, i + 1)}]`;
    if (c && c.missedMate) cm += ' Matto mancato.';
    if (c && c.tactic) cm += ' ' + TACTIC_TXT[c.tactic.type](c.tactic);
    if (c && !c.isTop && (c.cls === 'inacc' || c.cls === 'mistake' || c.cls === 'blunder') && R.an[i] && R.an[i][0]) {
      cm += ` Migliore: ${sanOf(i, R.an[i][0].pv[0])} (${fmtEval(R, i).replace(/^(?=\d)/, '')}).`;
    }
    out.push(`${s} { ${cm} }`);
  });
  const res = (String(originalPgn).match(/\[Result "([^"]+)"\]/) || [, '*'])[1];
  return head.join('\n') + '\n\n' + out.join(' ') + ' ' + res + '\n';
}

// Posizioni da approfondire: quelle coinvolte nelle mosse con perdita alta, matto mancato o tattica negativa.
// Ritorna indici di posizione (ordinati) – per la mossa i servono le posizioni i e i+1.
export function criticalPositions(R, { threshold = 8, maxMoves = 10 } = {}) {
  const cand = [];
  for (let i = 0; i < R.hist.length; i++) {
    const c = classify(R, i);
    if (!c) continue;
    const bad = c.loss >= threshold || c.missedMate || (c.tactic && c.tactic.type !== 'brilliant');
    if (bad) cand.push({ i, w: c.loss + (c.missedMate ? 50 : 0) });
  }
  const pos = new Set();
  cand.sort((a, b) => b.w - a.w).slice(0, maxMoves).forEach(({ i }) => { pos.add(i); pos.add(i + 1); });
  return [...pos].sort((a, b) => a - b);
}

// Rianalizza le posizioni critiche con più tempo; sostituisce il risultato solo se più profondo.
// analyze(fen, ms) → linee MultiPV. Ritorna quante posizioni sono state migliorate.
export async function refine(R, analyze, { ms = 1200, ...opts } = {}, onProgress = () => {}, isCancelled = () => false) {
  const list = criticalPositions(R, opts).filter((p) => R.an[p] && R.an[p].length);
  let improved = 0;
  for (let k = 0; k < list.length; k++) {
    if (isCancelled()) return improved;
    const p = list[k];
    onProgress(k + 1, list.length);
    const res = await analyze(R.fens[p], ms);
    const oldD = R.an[p][0] ? R.an[p][0].depth : 0;
    if (res && res.length && res[0].depth >= oldD) { R.an[p] = res; improved++; }
  }
  return improved;
}
