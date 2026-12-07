// Allenamento sui propri errori (logica pura): posizioni in cui hai sbagliato + ripasso a intervalli.
import { Chess } from './lib/chess.js';
import { winPct } from './analysis.js';

export const DAY = 86400000;
export const BOX_DAYS = [0, 1, 3, 7, 14, 30];
const cpOf = (l) => (l.mate !== null && l.mate !== undefined ? (l.mate > 0 ? 10000 : -10000) : l.cp);
const evText = (l) => (l.mate !== null && l.mate !== undefined ? '#' + l.mate : (l.cp > 0 ? '+' : '') + (l.cp / 100).toFixed(2));

export function sanFor(fen, uci) {
  try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return uci; }
}

// Un esercizio per ogni tua svista/errore (o matto mancato) con le mosse accettabili.
export function makeItems(R, cl, gameId, me, { tol = 3 } = {}) {
  const par = R.white ? 0 : 1, out = [];
  cl.forEach((c, i) => {
    if (!c || i % 2 !== par) return;
    if (!(c.cls === 'blunder' || c.cls === 'mistake' || c.missedMate)) return;
    const lines = R.an[i];
    if (!lines || !lines.length || !R.hist[i]) return;
    const w0 = winPct(cpOf(lines[0]));
    const good = lines.filter((l) => w0 - winPct(cpOf(l)) <= tol).map((l) => l.pv[0]);
    const m = R.hist[i];
    out.push({
      id: `${gameId}:${i}`, me: String(me).toLowerCase(), fen: R.fens[i], white: !!R.white,
      good, bestSan: sanFor(R.fens[i], lines[0].pv[0]), ev: evText(lines[0]),
      played: m.from + m.to + (m.promotion || ''), playedSan: R.sans[i], loss: +c.loss.toFixed(1), ply: i,
      tactic: c.tactic || null, missedMate: !!c.missedMate, t: R.g.end_time || 0, opp: (R.white ? R.g.black : R.g.white).username,
      box: 0, due: 0,
    });
  });
  return out;
}

export const isCorrect = (item, uci) => item.good.includes(uci);

export function grade(item, ok, now = Date.now()) {
  const box = ok ? Math.min(item.box + 1, BOX_DAYS.length - 1) : 0;
  return { ...item, box, due: ok ? now + BOX_DAYS[box] * DAY : now, seen: (item.seen || 0) + 1, hits: (item.hits || 0) + (ok ? 1 : 0) };
}

export function pickDue(items, me, now = Date.now(), n = 10) {
  const m = String(me).toLowerCase();
  return items.filter((x) => x.me === m && x.due <= now)
    .sort((a, b) => a.box - b.box || b.loss - a.loss).slice(0, n);
}

export function mergeItems(old, fresh, cap = 300) {
  const byId = new Map(old.map((x) => [x.id, x]));
  fresh.forEach((x) => { if (!byId.has(x.id)) byId.set(x.id, x); });     // non sovrascrive i progressi di ripasso
  return [...byId.values()].sort((a, b) => b.t - a.t).slice(0, cap);
}

// ---------- Costanza: giorni di allenamento ----------
export const DAILY_GOAL = 5;
export const dayKey = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// days: { 'YYYY-MM-DD': esercizi svolti }. Aggiunge un esercizio al giorno di `ts` e tiene solo gli ultimi `keep` giorni.
export function addPractice(days, ts, keep = 120) {
  const k = dayKey(ts), next = { ...days, [k]: (days[k] || 0) + 1 };
  return Object.fromEntries(Object.entries(next).sort().slice(-keep));
}

// Giorni consecutivi con almeno un esercizio, fino a oggi; se oggi non ci si è ancora allenati la serie resta valida fino a ieri.
export function streak(days, now = Date.now()) {
  let n = 0, t = now;
  if (!days[dayKey(t)]) t -= DAY;
  while (days[dayKey(t)]) { n++; t -= DAY; }
  return n;
}
