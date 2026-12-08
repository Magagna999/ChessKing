// Client per le API pubbliche di chess.com + calcolo del profilo avversario.
import { t } from './i18n.js';
import { logErr } from './errlog.js';
const API = 'https://api.chess.com/pub';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastCall = 0;
const MAX_CACHED = 24;
export class ApiError extends Error { constructor(status, path) { super(`chess.com ${status} su ${path}`); this.status = status; } }

// Richieste una alla volta e distanziate: l'API pubblica blocca i client troppo aggressivi.
async function get(path, { cache = false } = {}) {
  const key = 'cc:' + path;
  if (cache) { const c = (await chrome.storage.local.get(key))[key]; if (c) return c; }
  const wait = 350 - (Date.now() - lastCall);
  if (wait > 0) await sleep(wait);
  lastCall = Date.now();
  let r = await fetch(API + path, { headers: { Accept: 'application/json' } });
  if (r.status === 429) { await sleep(2000); lastCall = Date.now(); r = await fetch(API + path, { headers: { Accept: 'application/json' } }); }
  if (!r.ok) throw new ApiError(r.status, path);
  const j = await r.json();
  if (cache) {
    try {
      // LRU: al massimo MAX_CACHED mesi in cache, i più vecchi vengono scartati (la quota è 10 MB).
      const { 'cc:index': idx = [] } = await chrome.storage.local.get('cc:index');
      const next = [key, ...idx.filter((k) => k !== key)];
      const drop = next.splice(MAX_CACHED);
      if (drop.length) await chrome.storage.local.remove(drop);
      await chrome.storage.local.set({ [key]: j, 'cc:index': next });
    } catch (e) { logErr('cache API', e); }
  }
  return j;
}
const lc = (s) => String(s).toLowerCase();

export async function getArchives(user) { return (await get(`/player/${lc(user)}/games/archives`)).archives; }

// Scarica dal mese più recente a ritroso, fermandosi appena ha `max` partite.
// I mesi conclusi vengono messi in cache (non cambiano più); il mese corrente no.
export async function recentGames(user, { months = 3, max = 300 } = {}) {
  const arch = (await getArchives(user)).slice(-months).reverse();
  const now = new Date(), cur = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const out = [];
  for (const url of arch) {
    const m = url.match(/\/(\d{4})\/(\d{2})$/);
    const d = await get(`/player/${lc(user)}/games/${m[1]}/${m[2]}`, { cache: `${m[1]}/${m[2]}` !== cur });
    out.push(...d.games.sort((a, b) => b.end_time - a.end_time));
    if (out.length >= max) break;
  }
  return out;
}

// ID numerico delle partite di chess.com; per altre fonti (Lichess, PGN incollato) null: si usa l'URL intero come chiave.
export function gameIdOf(g) { if (!/chess\.com\//.test(g.url || '')) return null; const m = g.url.match(/(\d+)$/); return m ? m[1] : null; }
import { computeScout } from './scouting.js';
export { computeScout };

export async function scout(user, onStatus = () => {}, me = null) {
  const u = lc(user);
  onStatus('Scarico profilo e statistiche…');
  const [profile, stats] = await Promise.all([get(`/player/${u}`), get(`/player/${u}/stats`).catch(() => ({}))]);
  onStatus('Scarico le partite recenti…');
  let games = [], warning = null;
  try { games = await recentGames(u, { months: 3, max: 300 }); }
  catch (e) {
    warning = e.status === 403 || e.status === 429
      ? t('c.rate')
      : t('c.fail', { msg: e.message });
  }
  return computeScout(u, games, profile, stats, warning, me);
}
