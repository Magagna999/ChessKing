import { lichessGame } from '../lichess.js';
import { $, S, isWhite, errText, clickable, date, me, outcomeOf, pageInfo, resName, setStatus, useFull } from './shared.js';
import { TC_ICON, esc, icon } from '../ui.js';
import { Chess } from '../lib/chess.js';
import { Engine } from '../engine.js';
import { annotatedPgn, classify as classifyImpl, evalWhite as evalWhiteImpl, refine } from '../analysis.js';
import { fmtSecs } from '../clock.js';
import { gameIdOf, recentGames } from '../chesscom.js';
import { getLang, t } from '../i18n.js';
import { logErr } from '../errlog.js';
import { recordProgress } from './progress.js';
import { renderShareBlob, shareData } from '../share.js';
import { renderHead, summarize } from './review.js';
import { drawGraph, render, sanOf, showBest } from './board.js';

export async function loadList() {
  if (!me()) { setStatus($('game-status'), t('p.needMe')); return null; }
  setStatus($('game-status'), '');
  $('game-empty').hidden = true;
  $('game-list').innerHTML = '<div class="skel"></div>'.repeat(4);
  try { S.games = await recentGames(me(), { months: 2, max: 40 }); }
  catch (e) {
    $('game-list').innerHTML = ''; $('game-empty').hidden = false;
    setStatus($('game-status'), errText(e), true);
    return null;
  }
  paintList();
  return S.games;
}
export function paintList() {
  setStatus($('game-status'), S.games.length ? '' : t('p.noGames'));
  $('game-list').hidden = false;
  const ul = $('game-list'); ul.innerHTML = '';
  $('game-empty').hidden = S.games.length > 0;
  S.games.slice(0, 15).forEach((g, i) => {
    const white = isWhite(g);
    const opp = white ? g.black : g.white, mine = white ? g.white : g.black;
    const o = outcomeOf(mine.result);
    const li = document.createElement('li');
    li.style.animationDelay = i * 25 + 'ms';
    li.innerHTML = `<span class="chip ${white ? 'w' : 'b'}"><img src="pieces/${white ? 'w' : 'b'}k.svg" width="22" height="22" alt="${t(white ? 'p.white' : 'p.black')}"></span>
      <div class="mid"><b>${esc(opp.username)} <span class="ev">(${opp.rating})</span></b><span>${icon(TC_ICON[g.time_class] || 'clock', 12)} ${esc(g.time_class)} · ${date(g.end_time)} · ${esc(resName(mine.result))}</span></div>
      <span class="res ${o}">${t('p.' + o)}</span>`;
    clickable(li, () => analyzeGame(g));
    ul.appendChild(li);
  });
}
$('btn-refresh').addEventListener('click', loadList);

// Partita Lichess (da link o dalla scheda aperta): solo se terminata; il permesso per lichess.org lo ha già chiesto chi chiama.
export async function analyzeLichessId(id) {
  setStatus($('game-status'), t('p.running'));
  try {
    const { lichessUser } = await chrome.storage.local.get('lichessUser');
    const g = await lichessGame(id, lichessUser || '');
    g.noStats = !g.meColor; g.meColor = g.meColor || 'white';   // se non sei uno dei due giocatori: revisione dal Bianco, senza statistiche
    $('more-src').open = false; setStatus($('game-status'), ''); analyzeGame(g);
  } catch (e) {
    logErr('lichess', e);
    const k = e && e.code === 'unfinished' ? 'src.liUnfinished' : e && e.code === 'variant' ? 'src.liVariant' : e && e.status === 404 ? 'src.liNoGame' : e && e.status === 429 ? 'src.liBusy' : 'src.liErr';
    setStatus($('game-status'), t(k), true);
  }
}

$('btn-current').addEventListener('click', async () => {
  const info = await pageInfo();
  if (info && info.lichessId) { analyzeLichessId(info.lichessId); return; }
  if (!info || !info.gameId) { setStatus($('game-status'), t('p.openGame')); return; }
  const list = S.games.length ? S.games : await loadList();
  if (!list) return;
  const g = list.find((x) => gameIdOf(x) === info.gameId);
  if (!g) {
    setStatus($('game-status'), t('p.notFound'));
    return;
  }
  analyzeGame(g);
});

async function saveCache(key, an) {
  try {
    const { 'an:index': idx = [] } = await chrome.storage.local.get('an:index');
    const next = [key, ...idx.filter((k) => k !== key)];
    const drop = next.splice(15);
    if (drop.length) await chrome.storage.local.remove(drop);
    await chrome.storage.local.set({ [key]: an, 'an:index': next });
  } catch (e) { logErr('cache analisi', e); }
}

// Segnale discreto a fine analisi se non stai guardando il pannello: un «✓» sull'icona (nessun permesso in più).
export function notifyDone() {
  if (!document.hidden || !$('notify').checked) return;
  chrome.action.setBadgeBackgroundColor({ color: '#2e9d57' }); chrome.action.setBadgeText({ text: '✓' });
}
const clearBadge = () => chrome.action.setBadgeText({ text: '' });
document.addEventListener('visibilitychange', () => { if (!document.hidden) clearBadge(); });
clearBadge();

export const evalWhite = (i) => evalWhiteImpl(S.R, i);
export const classify = (i) => classifyImpl(S.R, i);

export async function analyzeGame(g) {
  const my = ++S.run;
  if (S.engine) S.engine.destroy();
  S.engine = new Engine(useFull());
  const chess = new Chess();
  try { chess.loadPgn(g.pgn); } catch (e) { setStatus($('game-status'), t('p.badPgn'), true); return; }
  const hist = chess.history({ verbose: true });
  const rep = new Chess();
  const fens = [rep.fen()], sans = [];
  for (const m of hist) { rep.move(m.san); fens.push(rep.fen()); sans.push(m.san); }
  const finalOver = rep.isGameOver(), finalMate = rep.isCheckmate();

  const white = isWhite(g);
  S.R = { g, fens, sans, hist, an: [], cur: 0, white };
  $('game-empty').hidden = true; $('game-list').hidden = true;
  $('review').hidden = false; setStatus($('game-status'), ''); $('btn-pgn').disabled = true; $('btn-share').disabled = true; $('btn-lichess').disabled = true;
  $('progress').classList.remove('done'); $('bar').style.width = '0%'; $('prog-label').textContent = t('p.running');
  renderHead(); $('acc').innerHTML = ''; $('best').innerHTML = ''; $('mistakes').innerHTML = ''; $('brilliants').innerHTML = '';
  $('review').scrollIntoView({ block: 'start' });
  render();

  const movetime = +$('speed').value;
  const ckey = `an:${gameIdOf(g) || g.url}:${movetime}:v2${useFull() ? 'f' : ''}`;
  const cached = (await chrome.storage.local.get(ckey))[ckey];
  S.R.finalMate = finalMate; S.R.finalTurn = rep.turn();
  if (cached && cached.length === fens.length) {
    S.R.an = cached;
    $('bar').style.width = '100%';
    $('progress').classList.add('done');
    summarize(); drawGraph(); render(); recordProgress();
    return;
  }
  // Passaggio 1: tutta la partita a tempo ridotto
  const t0 = performance.now();
  for (let i = 0; i < fens.length; i++) {
    if (my !== S.run) return;
    const isLast = i === fens.length - 1;
    if (isLast && finalOver) { S.R.an[i] = null; }
    else S.R.an[i] = await S.engine.analyze(fens[i], movetime);
    $('bar').style.width = Math.round(((i + 1) / fens.length) * 70) + '%';
    // stima: tempo medio per posizione × posizioni rimaste, +25% per l'approfondimento finale
    const eta = ((performance.now() - t0) / (i + 1)) * (fens.length - i - 1) * 1.25 / 1000;
    $('prog-label').textContent = t('p.step', { i: i + 1, n: fens.length }) + (i < fens.length - 1 ? t('p.eta', { s: fmtSecs(Math.max(1, Math.round(eta))) }) : '');
    if (i === S.R.cur || i % 4 === 0) { drawGraph(); showBest(); }
  }
  if (my !== S.run) return;
  summarize(); drawGraph(); render();           // risultati già consultabili
  // Passaggio 2: approfondimento delle sole posizioni critiche (errori, matti mancati, tattiche)
  const ms = Math.min(3000, Math.max(1200, movetime * 4));
  await refine(S.R, (fen, ms2) => S.engine.analyze(fen, ms2), { ms }, (k, n) => {
    $('bar').style.width = 70 + Math.round((k / n) * 30) + '%';
    $('prog-label').textContent = t('p.refine', { k, n });
  }, () => my !== S.run);
  if (my !== S.run) return;
  saveCache(ckey, S.R.an);
  $('progress').classList.add('done');
  notifyDone();
  $('acc').classList.remove('pop'); void $('acc').offsetWidth; $('acc').classList.add('pop');   // piccolo segnale visivo di analisi completata
  summarize(); drawGraph(); render(); recordProgress();
}

function backToList() { $('review').hidden = true; $('game-list').hidden = false; $('game-empty').hidden = S.games.length > 0; if (S.engine) { S.engine.destroy(); S.engine = null; } S.run++; }

$('btn-share').addEventListener('click', async () => {
  if (!S.R || !S.R.cl) return;
  const L = { locale: getLang() === 'it' ? 'it-IT' : 'en-GB', acc: t('sh.acc'), blunder: t('sh.blunder'), mistake: t('sh.mistake'), inacc: t('sh.inacc'), brill: t('sh.brill'), footer: t('sh.footer') };
  const blob = await renderShareBlob(shareData(S.R, S.R.cl), L, 'icons/logo.png');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `chessking_${S.R.g.white.username}_vs_${S.R.g.black.username}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('btn-lichess').addEventListener('click', async () => {
  if (!S.R || !S.R.cl) return;
  try {
    await navigator.clipboard.writeText(annotatedPgn(S.R, S.R.cl, S.R.g.pgn, (i, u) => sanOf(i, u)));
    setStatus($('game-status'), t('li.msg'));
  } catch { setStatus($('game-status'), t('li.fail'), true); }
  chrome.tabs.create({ url: 'https://lichess.org/paste' });
});
// Analisi approfondita della posizione corrente: solo a revisione completata (partita già finita), non altera il riepilogo né la cache.
$('btn-deep').addEventListener('click', async () => {
  if (!S.R || !S.engine || !$('progress').classList.contains('done')) return;
  const i = S.R.cur, run = S.run, btn = $('btn-deep');
  if (!S.R.an[i]) return;
  btn.disabled = true; $('deep-label').textContent = t('p.deepRun');
  try {
    const r = await S.engine.analyze(S.R.fens[i], 6000);
    if (run !== S.run) return;
    (S.R.deep = S.R.deep || {})[i] = r;
  } catch (e) { logErr('analisi approfondita', e); }
  $('deep-label').textContent = t('p.deep'); updateDeep(); showBest();
});
export const updateDeep = () => { $('btn-deep').disabled = !S.R || !S.engine || !$('progress').classList.contains('done') || !S.R.an[S.R.cur] || !!(S.R.deep && S.R.deep[S.R.cur]); };
$('btn-back').addEventListener('click', backToList);
$('btn-cancel').addEventListener('click', backToList);   // annulla l'analisi in corso e torna all'elenco
$('btn-pgn').addEventListener('click', () => {
  if (!S.R || !S.R.cl) return;
  const txt = annotatedPgn(S.R, S.R.cl, S.R.g.pgn, (i, u) => sanOf(i, u));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/x-chess-pgn' }));
  a.download = `${S.R.g.white.username}_vs_${S.R.g.black.username}_${gameIdOf(S.R.g) || t('p.fileGame')}.pgn`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
