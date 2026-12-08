// Helper condivisi e stato comune delle schede.
import { t, getLang } from '../i18n.js';
import { esc } from '../ui.js';
import { logErr } from '../errlog.js';
import { errKey } from '../errtext.js';
import { parseLichessId } from '../lichess.js';

export const S = { games: [], engine: null, run: 0, R: null, T: null };   // partita aperta (R), motore, elenco, sessione di allenamento (T)
export const $ = (id) => document.getElementById(id);
export const errText = (e) => { const k = errKey(e); return k ? t(k) : t('p.error', { msg: (e && e.message) || e }); };
export const pct = (x) => Math.round(x * 100) + '%';
export const date = (ts) => (ts ? new Date(ts * 1000).toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB') : '–');
export const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
export const resName = (r) => { const k = 'res.' + r, v = t(k); return v === k ? r : v; };
export const outcomeOf = (r) => (r === 'win' ? 'w' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(r) ? 'd' : 'l');
export const setStatus = (el, msg, err = false) => { el.textContent = msg || ''; el.classList.toggle('err', !!err); };
export async function pageInfo() {
  // `?tabId=N` (solo per i test automatici) indica la scheda da osservare al posto di quella attiva.
  const tid = +new URLSearchParams(location.search).get('tabId');
  const [tab] = tid ? [await chrome.tabs.get(tid)] : await chrome.tabs.query({ active: true, currentWindow: true });
  // Una scheda di lichess.org è leggibile solo se l'utente ha già concesso il permesso facoltativo: altrimenti tab.url è vuoto.
  const lid = tab && /^https:\/\/lichess\.org\//.test(tab.url || '') ? parseLichessId(tab.url) : null;
  if (lid) return { url: tab.url, players: [], lichessId: lid };
  if (!tab || !/^https:\/\/www\.chess\.com\//.test(tab.url || '')) return null;
  try { return await chrome.tabs.sendMessage(tab.id, { type: 'getPageInfo' }); } catch (e) { logErr('content script', e); return { url: tab.url, players: [] }; }
}
export const me = () => $('me').value.trim();
// Da che parte gioco in questa partita? Le partite di altre fonti portano meColor; per le altre si confronta l'username chess.com.
export const isWhite = (g) => (g.meColor ? g.meColor === 'white' : g.white.username.toLowerCase() === me().toLowerCase());
// La partita è «mia» (si possono salvare statistiche ed esercizi)? Un PGN incollato di altri non lo è.
export const hasMe = (g) => (g.noStats ? false : g.meColor ? true : [g.white.username, g.black.username].some((u) => u.toLowerCase() === me().toLowerCase()));
// Motore completo: disponibile solo nella build "full" (i file pesanti non sono nel pacchetto dello store).
export const useFull = () => !$('engine-sel').hidden && $('engine-kind').value === 'full';
export function sqXY(sq, flip) {
  const f = 'abcdefgh'.indexOf(sq[0]), r = +sq[1] - 1;
  return flip ? [7 - f + 0.5, r + 0.5] : [f + 0.5, 7 - r + 0.5];
}
export function arrow(from, to, color, flip, w = 0.17) {
  const [x1, y1] = sqXY(from, flip), [x2, y2] = sqXY(to, flip);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  const hl = 0.38, ex = x2 - ux * hl, ey = y2 - uy * hl, px = -uy, py = ux;
  return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" style="stroke:${color}" stroke-width="${w}" stroke-linecap="round" opacity=".88"/>` +
    `<polygon points="${x2},${y2} ${ex + px * 0.2},${ey + py * 0.2} ${ex - px * 0.2},${ey - py * 0.2}" style="fill:${color}" opacity=".9"/>`;
}
export const TC_LABEL = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Daily' };
// Rende un elemento non-bottone utilizzabile anche da tastiera (Invio / Spazio).
export function clickable(el, fn) {
  el.tabIndex = 0; el.setAttribute('role', 'button');
  el.addEventListener('click', fn);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
}
export const pieceSrc = (p) => `pieces/${p.color}${p.type}.svg`;
export const pieceImg = (p) => { const im = document.createElement('img'); im.src = pieceSrc(p); im.alt = ''; return im; };
export const uciMove = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
