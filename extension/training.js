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

// Esercizi di oggi: pochi (DAILY_GOAL), i più utili prima e non tutti dalla stessa partita.
// Punteggio: scaduti > mai visti/sbagliati spesso > errori più gravi > più recenti; al massimo 2 per partita.
export function pickDaily(items, me, now = Date.now(), n = 5, { perGame = 2 } = {}) {
  const m = String(me).toLowerCase();
  const score = (x) => {
    const seen = x.seen || 0, miss = seen ? 1 - (x.hits || 0) / seen : 0.5;
    return 100 - x.box * 12 + miss * 30 + Math.min(x.loss || 0, 60) / 3 + Math.max(0, 10 - (now - (x.t || 0) * 1000) / (7 * DAY)) + (x.kind === 'line' ? 5 : 0);
  };
  const due = items.filter((x) => x.me === m && x.due <= now).sort((a, b) => score(b) - score(a));
  const out = [], per = new Map();
  for (const x of due) {
    const g = String(x.id).slice(0, String(x.id).lastIndexOf(':'));
    if ((per.get(g) || 0) >= perGame) continue;
    per.set(g, (per.get(g) || 0) + 1); out.push(x);
    if (out.length >= n) return out;
  }
  for (const x of due) if (out.length < n && !out.includes(x)) out.push(x);   // se mancano, completa anche oltre il limite per partita
  return out;
}

// Dalla linea di preparazione ("1.e4 e5 2.Nf3 Nc6") un esercizio per ogni mossa tua: «trova la mossa della linea».
export function lineItems(line, white, me, opp, now = Date.now(), book = false) {
  const sans = String(line || '').split(/\s+/).map((x) => x.replace(/^\d+\.(\.\.)?/, '')).filter(Boolean);
  const c = new Chess(), out = [], tag = String(line).replace(/[^a-z0-9]/gi, '').slice(0, 24);
  for (let i = 0; i < sans.length; i++) {
    const fen = c.fen(); let mv;
    try { mv = c.move(sans[i]); } catch { break; }
    if (!mv) break;
    if ((i % 2 === 0) === !!white) {
      const uci = mv.from + mv.to + (mv.promotion || '');
      out.push({ id: `${book ? 'book' : 'prep'}-${opp}-${tag}:${i}`, kind: 'line', me: String(me).toLowerCase(), fen, white: !!white, good: [uci], bestSan: mv.san, ev: '', played: '', playedSan: '', loss: 0, ply: i,
        tactic: null, missedMate: false, t: Math.floor(now / 1000), opp, box: 0, due: 0, ...(book ? { book: true } : {}) });
    }
  }
  return out;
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
