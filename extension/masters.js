// Confronto con le partite dei maestri (Lichess Opening Explorer, database «masters»).
// FUNZIONE FACOLTATIVA, spenta di default: se attiva, per ogni posizione consultata viene inviata a
// explorer.lichess.ovh SOLO la posizione (FEN senza contatori delle mosse). Nessun username, nessuna partita intera.
import { t } from './i18n.js';
export const MASTERS_HOST = 'https://explorer.lichess.ovh';
export const MASTERS_ORIGIN = MASTERS_HOST + '/*';
export class MastersError extends Error { constructor(status) { super('lichess ' + status); this.status = status; } }

// Solo posizione, turno, arrocchi e en passant: niente numero di mossa.
export const fenKey = (fen) => String(fen).split(' ').slice(0, 4).join(' ');
export const mastersUrl = (fen) => `${MASTERS_HOST}/masters?fen=${encodeURIComponent(fenKey(fen))}&moves=6&topGames=3`;

const pctOf = (n, tot) => (tot ? Math.round((n / tot) * 100) : 0);
// Riduce la risposta dell'explorer a ciò che mostriamo (percentuali bianco / patta / nero).
export function summarize(j) {
  const total = (j.white || 0) + (j.draws || 0) + (j.black || 0);
  const moves = (j.moves || []).map((m) => {
    const n = (m.white || 0) + (m.draws || 0) + (m.black || 0);
    return { uci: m.uci, san: m.san, games: n, share: pctOf(n, total), w: pctOf(m.white || 0, n), d: pctOf(m.draws || 0, n), b: pctOf(m.black || 0, n) };
  });
  const games = (j.topGames || []).map((g) => ({
    id: String(g.id || ''), uci: g.uci, year: g.year,
    white: (g.white && g.white.name) || '?', black: (g.black && g.black.name) || '?',
    wr: g.white && g.white.rating, br: g.black && g.black.rating, winner: g.winner || null,
  }));
  return { total, moves, games };
}

// Un client con cache in memoria e richieste distanziate (l'explorer è un servizio gratuito: niente raffiche).
export function createMasters({ fetchImpl = (/** @type {string} */ u, /** @type {RequestInit} */ o) => fetch(u, o), now = () => Date.now(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), gap = 700 } = {}) {
  const cache = new Map(); let last = 0, chain = Promise.resolve();
  async function load(fen) {
    const key = fenKey(fen);
    if (cache.has(key)) return cache.get(key);
    const wait = gap - (now() - last); if (wait > 0) await sleep(wait);
    last = now();
    const r = await fetchImpl(mastersUrl(fen), { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new MastersError(r.status);
    const s = summarize(await r.json());
    if (cache.size >= 200) cache.delete(cache.keys().next().value);
    cache.set(key, s); return s;
  }
  // Una richiesta alla volta, in coda.
  return { get(fen) { const p = chain.then(() => load(fen)); chain = p.catch(() => {}); return p; }, clear: () => cache.clear() };
}

export function mastersErrText(e) {
  if (e && (e.status === 401 || e.status === 403)) return t('ms.auth');
  if (e && e.status === 429) return t('ms.busy');
  return t('ms.err');
}
