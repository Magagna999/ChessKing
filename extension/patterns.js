// Schemi che si ripetono nei tuoi errori (logica pura): trasforma i record per partita in al massimo 4 osservazioni utili.
// Ogni schema è { key, vars, sev }: il testo e il consiglio stanno nelle traduzioni (pt.<key>, pt.<key>Tip).
import { PHASES } from './progress.js';

const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const MIN_GAMES = 12;

/**
 * @param {Array<any>} records record di gameRecord()
 * @returns {Array<{key:string, vars:Record<string, any>, sev:number}>}
 */
export function findPatterns(records, { max = 4 } = {}) {
  const rs = records.filter((r) => r && r.acc !== null && r.acc !== undefined).sort((a, b) => a.t - b.t);
  if (rs.length < MIN_GAMES) return [];
  const out = [];
  const mean = avg(rs.map((r) => r.acc));

  // 1) Una fase della partita dove perdi molto più che altrove.
  const ph = Object.fromEntries(PHASES.map(([p]) => [p, avg(rs.map((r) => r.ph[p]).filter((x) => x !== null && x !== undefined))]));
  const known = Object.entries(ph).filter(([, v]) => v !== null);
  if (known.length >= 2) {
    const [wp, wv] = known.slice().sort((a, b) => b[1] - a[1])[0];
    const rest = avg(known.filter(([p]) => p !== wp).map(([, v]) => v));
    if (wv >= 3 && rest !== null && wv >= rest * 1.4) out.push({ key: 'phase', vars: { phase: wp, x: +(wv / Math.max(rest, 0.1)).toFixed(1) }, sev: wv / Math.max(rest, 0.1) });
  }

  // 2) Più svarioni con un colore.
  const rate = (a) => (a.length >= 5 ? avg(a.map((r) => (r.k.blunder + r.k.mistake) / Math.max(1, r.moves) * 100)) : null);
  const w = rate(rs.filter((r) => r.white)), b = rate(rs.filter((r) => !r.white));
  if (w !== null && b !== null && Math.abs(w - b) >= 1.5) out.push({ key: 'color', vars: { side: w > b ? 'w' : 'b' }, sev: Math.abs(w - b) / 1.5 });

  // 3) Ritmo di gioco: precisione molto diversa tra i ritmi.
  const byTc = new Map();
  rs.forEach((r) => (byTc.get(r.tc) || byTc.set(r.tc, []).get(r.tc)).push(r.acc));
  const tcs = [...byTc].filter(([, a]) => a.length >= 5).map(([k, a]) => ({ k, acc: avg(a) })).sort((x, y) => x.acc - y.acc);
  if (tcs.length >= 2 && tcs[tcs.length - 1].acc - tcs[0].acc >= 6) out.push({ key: 'tc', vars: { tc: tcs[0].k, gap: Math.round(tcs[tcs.length - 1].acc - tcs[0].acc) }, sev: (tcs[tcs.length - 1].acc - tcs[0].acc) / 6 });

  // 4) Dopo una sconfitta giochi peggio (partite consecutive).
  const after = [], other = [];
  for (let i = 1; i < rs.length; i++) (rs[i - 1].score === 0 ? after : other).push(rs[i].acc);
  if (after.length >= 5 && other.length >= 5 && avg(other) - avg(after) >= 5) out.push({ key: 'tilt', vars: { gap: Math.round(avg(other) - avg(after)) }, sev: (avg(other) - avg(after)) / 5 });

  // 5) Quasi ogni partita contiene uno svarione.
  const share = rs.filter((r) => r.k.blunder > 0).length / rs.length;
  if (share >= 0.6) out.push({ key: 'blunder', vars: { p: Math.round(share * 100) }, sev: share / 0.6 });

  // 6) Un'apertura dove sei molto sotto la tua media.
  const op = new Map();
  rs.forEach((r) => { if (r.opening) (op.get(r.opening) || op.set(r.opening, []).get(r.opening)).push(r.acc); });
  const weak = [...op].filter(([, a]) => a.length >= 3).map(([name, a]) => ({ name, acc: avg(a), n: a.length })).filter((o) => mean - o.acc >= 8).sort((x, y) => x.acc - y.acc)[0];
  if (weak) out.push({ key: 'opening', vars: { name: weak.name, n: weak.n, gap: Math.round(mean - weak.acc) }, sev: (mean - weak.acc) / 8 });

  return out.sort((a, b2) => b2.sev - a.sev).slice(0, max);
}
