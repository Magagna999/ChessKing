// Statistiche nel tempo (logica pura): un record per partita analizzata + riepilogo aggregato.
import { accuracy } from './analysis.js';
import { openingName } from './scouting.js';
import { endgameStart, endgameType } from './endgame.js';

export const PHASES = [['opening', 0, 20], ['middle', 20, 60], ['end', 60, Infinity]];   // in semi-mosse (ply)
const DRAW = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
const sc = (r) => (r === 'win' ? 1 : DRAW.includes(r) ? 0.5 : 0);

// Record compatto di una partita analizzata (dal punto di vista di chi gioca: R.white).
export function gameRecord(R, cl, id) {
  const par = R.white ? 0 : 1;
  const mine = R.white ? R.g.white : R.g.black, opp = R.white ? R.g.black : R.g.white;
  const ac = accuracy(R, cl);
  const ph = { opening: [0, 0], middle: [0, 0], end: [0, 0] };       // [somma perdite, n mosse]
  const k = { brill: 0, blunder: 0, mistake: 0, inacc: 0 };
  let n = 0;
  const egAt = endgameStart(R.fens || []);
  const eg = egAt >= 0 ? { type: endgameType(R.fens[egAt]), ply: egAt, loss: 0, n: 0 } : null;
  cl.forEach((c, i) => {
    if (!c || i % 2 !== par) return;
    n++;
    if (eg && i >= egAt) { eg.loss += c.loss; eg.n++; }
    const p = PHASES.find(([, a, b]) => i >= a && i < b)[0];
    ph[p][0] += c.loss; ph[p][1]++;
    if (c.tactic && c.tactic.type === 'brilliant') k.brill++;
    else if (k[c.cls] !== undefined) k[c.cls]++;
  });
  return {
    id: String(id), t: R.g.end_time || 0, white: !!R.white, tc: R.g.time_class || '?',
    opp: opp.username, oppRating: opp.rating, myRating: mine.rating, score: sc(mine.result), result: mine.result,
    acc: R.white ? ac.w : ac.b, oppAcc: R.white ? ac.b : ac.w, moves: n,
    eg: eg && eg.n ? { type: eg.type, ply: eg.ply, loss: +(eg.loss / eg.n).toFixed(2), n: eg.n } : null,
    opening: openingName(R.g), ph: Object.fromEntries(Object.entries(ph).map(([x, [s, m]]) => [x, m ? +(s / m).toFixed(2) : null])), k,
  };
}

function endgames(rs) {
  const m = new Map();
  rs.forEach((r) => { if (!r.eg) return; const e = m.get(r.eg.type) || { type: r.eg.type, n: 0, moves: 0, loss: 0, sc: 0 }; e.n++; e.moves += r.eg.n; e.loss += r.eg.loss * r.eg.n; e.sc += r.score; m.set(r.eg.type, e); });
  return [...m.values()].map((e) => ({ type: e.type, n: e.n, loss: e.loss / e.moves, pct: e.sc / e.n })).sort((a, b) => b.n - a.n);
}
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const nn = (a) => a.filter((x) => x !== null && x !== undefined);

// Riepilogo: andamento, fasi, errori per 100 mosse, per colore/ritmo e aperture (≥ minOpen partite).
export function summarizeProgress(records, { minOpen = 3, maxOpen = 6 } = {}) {
  const rs = records.slice().sort((a, b) => a.t - b.t).filter((r) => r.acc !== null && r.acc !== undefined);
  if (!rs.length) return null;
  const accs = rs.map((r) => r.acc);
  const half = Math.floor(rs.length / 2);
  const recent = rs.slice(-5), prev = rs.slice(-10, -5);
  const trend = rs.length >= 4 ? +(avg(recent.map((r) => r.acc)) - avg((prev.length ? prev : rs.slice(0, Math.max(1, half))).map((r) => r.acc))).toFixed(1) : null;
  const phases = Object.fromEntries(PHASES.map(([p]) => [p, avg(nn(rs.map((r) => r.ph[p])))]));
  const worstPhase = Object.entries(phases).filter(([, v]) => v !== null).sort((a, b) => b[1] - a[1])[0] || null;
  const moves = rs.reduce((s, r) => s + r.moves, 0) || 1;
  const per100 = Object.fromEntries(['blunder', 'mistake', 'inacc', 'brill'].map((x) => [x, +(rs.reduce((s, r) => s + r.k[x], 0) / moves * 100).toFixed(1)]));
  const group = (keyFn) => {
    const m = new Map();
    rs.forEach((r) => { const k = keyFn(r); (m.get(k) || m.set(k, []).get(k)).push(r); });
    return [...m].map(([key, a]) => ({ key, n: a.length, acc: avg(a.map((r) => r.acc)), pct: avg(a.map((r) => r.score)) })).sort((a, b) => b.n - a.n);
  };
  const ops = group((r) => r.opening).filter((o) => o.n >= minOpen && o.key)
    .sort((a, b) => a.acc - b.acc).slice(0, maxOpen);
  return {
    n: rs.length, avgAcc: avg(accs), best: Math.max(...accs), worst: Math.min(...accs), series: rs.map((r) => ({ t: r.t, acc: r.acc, score: r.score })),
    trend, phases, worstPhase: worstPhase && worstPhase[0], per100,
    byColor: group((r) => (r.white ? 'w' : 'b')), byTc: group((r) => r.tc),
    endgames: endgames(rs), weakOpenings: ops, score: avg(rs.map((r) => r.score)),
  };
}
