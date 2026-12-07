import { Chess } from './lib/chess.js';
import { Engine } from './engine.js';
import { recentGames, gameIdOf, scout } from './chesscom.js';
import { runDiagnostics } from './diagnostics.js';
import { createAutoAnalyzer } from './watcher.js';
import { winPct, evalWhite as evalWhiteImpl, classify as classifyImpl, accuracy, annotatedPgn, TACTIC_TXT, refine } from './analysis.js';
import { gameRecord, summarizeProgress } from './progress.js';
import { makeItems, isCorrect, grade, pickDue, mergeItems, sanFor } from './training.js';
import { prepPlan, sansOfLine } from './prep.js';
import { shareData, renderShareBlob } from './share.js';
import { timeUsed, sideStats, troubleLimit, fmtSecs } from './clock.js';
import { t, setLang, getLang, detectLang, applyI18n } from './i18n.js';
import { esc, icon, LOGO, timeChart, TC_ICON, avatar, ring, donut, wdlBar, scoreBar, evalChart, sparkArea, BADGE } from './ui.js';

const $ = (id) => document.getElementById(id);
// Lingua: scelta salvata, altrimenti quella del browser (italiano → it, altrimenti en).
setLang(detectLang((await chrome.storage.local.get('lang')).lang, navigator.language));
applyI18n(); $('lang').value = getLang();
// Tema scacchiera
const setBoard = (b) => { document.documentElement.dataset.board = b; document.querySelectorAll('#themes button').forEach((x) => x.classList.toggle('on', x.dataset.b === b)); };
setBoard((await chrome.storage.local.get('board')).board || 'blue');
document.querySelectorAll('#themes button').forEach((x) => x.addEventListener('click', () => { setBoard(x.dataset.b); chrome.storage.local.set({ board: x.dataset.b }); }));
$('lang').addEventListener('change', async () => { await chrome.storage.local.set({ lang: $('lang').value }); location.reload(); });
const pct = (x) => Math.round(x * 100) + '%';
const date = (ts) => (ts ? new Date(ts * 1000).toLocaleDateString(getLang() === 'it' ? 'it-IT' : 'en-GB') : '–');
const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
const resName = (r) => { const k = 'res.' + r, v = t(k); return v === k ? r : v; };
const outcomeOf = (r) => (r === 'win' ? 'w' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(r) ? 'd' : 'l');
const setStatus = (el, msg, err = false) => { el.textContent = msg || ''; el.classList.toggle('err', !!err); };

// ---------- Icone, logo, tab ----------
document.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon, 18); });
$('logo').innerHTML = '<img class="logo" src="icons/logo.png" alt="" width="34" height="34">';
function showTab(name) {
  document.querySelectorAll('.tab').forEach((x) => { const on = x.dataset.tab === name; x.classList.toggle('active', on); x.setAttribute('aria-selected', on); });
  $('tab-game').hidden = name !== 'game';
  $('tab-scout').hidden = name !== 'scout';
  $('tab-progress').hidden = name !== 'progress';
  $('tab-train').hidden = name !== 'train';
  if (name === 'progress') renderProgress();
  if (name === 'train') trainHome();
}
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
const paintMe = () => { $('me-avatar').innerHTML = $('me').value.trim() ? avatar($('me').value.trim(), 28) : ''; };
chrome.storage.local.get(['me', 'speed', 'auto']).then(({ me, speed, auto: a }) => {
  if (me) $('me').value = me; if (speed) $('speed').value = speed; if (a === false) $('auto').checked = false;
  paintMe(); auto.reset();
});
$('speed').addEventListener('change', () => chrome.storage.local.set({ speed: $('speed').value }));
$('me').addEventListener('input', paintMe);
$('me').addEventListener('change', () => { chrome.storage.local.set({ me: $('me').value.trim() }); auto.reset(); });
$('auto').addEventListener('change', () => { chrome.storage.local.set({ auto: $('auto').checked }); auto.reset(); });

async function pageInfo() {
  // `?tabId=N` (solo per i test automatici) indica la scheda da osservare al posto di quella attiva.
  const tid = +new URLSearchParams(location.search).get('tabId');
  const [tab] = tid ? [await chrome.tabs.get(tid)] : await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https:\/\/www\.chess\.com\//.test(tab.url || '')) return null;
  try { return await chrome.tabs.sendMessage(tab.id, { type: 'getPageInfo' }); } catch { return { url: tab.url, players: [] }; }
}
const me = () => $('me').value.trim();
// Motore completo: disponibile solo nella build "full" (i file pesanti non sono nel pacchetto dello store).
const useFull = () => !$('engine-sel').hidden && $('engine-kind').value === 'full';
fetch(chrome.runtime.getURL('engine/stockfish-19-single.wasm'), { method: 'HEAD' }).then(async (r) => {
  if (!r.ok) return;
  $('engine-sel').hidden = false;
  const { engine: k } = await chrome.storage.local.get('engine');
  if (k === 'full') $('engine-kind').value = 'full';
}).catch(() => {});
$('engine-kind').addEventListener('change', () => chrome.storage.local.set({ engine: $('engine-kind').value }));

// ---------- Elenco partite ----------
let games = [], engine = null, run = 0, R = null;

async function loadList() {
  if (!me()) { setStatus($('game-status'), t('p.needMe')); return null; }
  setStatus($('game-status'), '');
  $('game-empty').hidden = true;
  $('game-list').innerHTML = '<div class="skel"></div>'.repeat(4);
  try { games = await recentGames(me(), { months: 2, max: 40 }); }
  catch (e) {
    $('game-list').innerHTML = ''; $('game-empty').hidden = false;
    setStatus($('game-status'), e.status === 403 || e.status === 429 ? t('p.rateList') : t('p.error', { msg: e.message }), true);
    return null;
  }
  setStatus($('game-status'), games.length ? '' : t('p.noGames'));
  const ul = $('game-list'); ul.innerHTML = '';
  $('game-empty').hidden = games.length > 0;
  games.slice(0, 15).forEach((g, i) => {
    const white = g.white.username.toLowerCase() === me().toLowerCase();
    const opp = white ? g.black : g.white, mine = white ? g.white : g.black;
    const o = outcomeOf(mine.result);
    const li = document.createElement('li');
    li.style.animationDelay = i * 25 + 'ms';
    li.innerHTML = `<span class="chip ${white ? 'w' : 'b'}"><img src="pieces/${white ? 'w' : 'b'}k.svg" width="22" height="22" alt="${t(white ? 'p.white' : 'p.black')}"></span>
      <div class="mid"><b>${esc(opp.username)} <span class="ev">(${opp.rating})</span></b><span>${icon(TC_ICON[g.time_class] || 'clock', 12)} ${esc(g.time_class)} · ${date(g.end_time)} · ${esc(resName(mine.result))}</span></div>
      <span class="res ${o}">${t('p.' + o)}</span>`;
    li.addEventListener('click', () => analyzeGame(g));
    ul.appendChild(li);
  });
  return games;
}
$('btn-refresh').addEventListener('click', loadList);

$('btn-current').addEventListener('click', async () => {
  const info = await pageInfo();
  if (!info || !info.gameId) { setStatus($('game-status'), t('p.openGame')); return; }
  const list = games.length ? games : await loadList();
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
  } catch { /* quota */ }
}

const evalWhite = (i) => evalWhiteImpl(R, i);
const classify = (i) => classifyImpl(R, i);

async function analyzeGame(g) {
  const my = ++run;
  if (engine) engine.destroy();
  engine = new Engine(useFull());
  const chess = new Chess();
  try { chess.loadPgn(g.pgn); } catch (e) { setStatus($('game-status'), t('p.badPgn'), true); return; }
  const hist = chess.history({ verbose: true });
  const rep = new Chess();
  const fens = [rep.fen()], sans = [];
  for (const m of hist) { rep.move(m.san); fens.push(rep.fen()); sans.push(m.san); }
  const finalOver = rep.isGameOver(), finalMate = rep.isCheckmate();

  const white = g.white.username.toLowerCase() === me().toLowerCase();
  R = { g, fens, sans, hist, an: [], cur: 0, white };
  $('game-empty').hidden = true; $('game-list').hidden = true;
  $('review').hidden = false; setStatus($('game-status'), ''); $('btn-pgn').disabled = true; $('btn-share').disabled = true; $('btn-lichess').disabled = true;
  $('progress').classList.remove('done'); $('bar').style.width = '0%'; $('prog-label').textContent = t('p.running');
  renderHead(); $('acc').innerHTML = ''; $('best').innerHTML = ''; $('mistakes').innerHTML = ''; $('brilliants').innerHTML = '';
  $('review').scrollIntoView({ block: 'start' });
  render();

  const movetime = +$('speed').value;
  const ckey = `an:${gameIdOf(g) || g.url}:${movetime}:v2${useFull() ? 'f' : ''}`;
  const cached = (await chrome.storage.local.get(ckey))[ckey];
  R.finalMate = finalMate; R.finalTurn = rep.turn();
  if (cached && cached.length === fens.length) {
    R.an = cached;
    $('bar').style.width = '100%';
    $('progress').classList.add('done');
    summarize(); drawGraph(); render(); recordProgress();
    return;
  }
  // Passaggio 1: tutta la partita a tempo ridotto
  for (let i = 0; i < fens.length; i++) {
    if (my !== run) return;
    const isLast = i === fens.length - 1;
    if (isLast && finalOver) { R.an[i] = null; }
    else R.an[i] = await engine.analyze(fens[i], movetime);
    $('bar').style.width = Math.round(((i + 1) / fens.length) * 70) + '%';
    $('prog-label').textContent = t('p.step', { i: i + 1, n: fens.length });
    if (i === R.cur || i % 4 === 0) { drawGraph(); showBest(); }
  }
  if (my !== run) return;
  summarize(); drawGraph(); render();           // risultati già consultabili
  // Passaggio 2: approfondimento delle sole posizioni critiche (errori, matti mancati, tattiche)
  const ms = Math.min(3000, Math.max(1200, movetime * 4));
  await refine(R, (fen, ms2) => engine.analyze(fen, ms2), { ms }, (k, n) => {
    $('bar').style.width = 70 + Math.round((k / n) * 30) + '%';
    $('prog-label').textContent = t('p.refine', { k, n });
  }, () => my !== run);
  if (my !== run) return;
  saveCache(ckey, R.an);
  $('progress').classList.add('done');
  summarize(); drawGraph(); render(); recordProgress();
}

// ---------- Analisi automatica a fine partita ----------
function setWatch(s) {
  const el = $('watch');
  el.hidden = !s.text;
  el.className = 'watch ' + s.state;
  $('watch-text').textContent = s.text;
}
const auto = createAutoAnalyzer({
  getInfo: pageInfo, getMe: me, isEnabled: () => $('auto').checked,
  fetchGames: (u) => recentGames(u, { months: new Date().getUTCDate() <= 1 ? 2 : 1, max: 60 }),
  gameIdOf,
  onFound: async (g) => { showTab('game'); await analyzeGame(g); },
  onStatus: setWatch,
});
chrome.runtime.onMessage.addListener((msg) => { if (msg && msg.type === 'gameOverHint') auto.hint(msg.gameId); });
chrome.tabs.onActivated.addListener(() => auto.pageChanged());
chrome.tabs.onUpdated.addListener((_id, ch, tab) => { if (tab.active && (ch.url || ch.status === 'complete')) auto.pageChanged(); });

// Torna all'elenco partite.
function backToList() { $('review').hidden = true; $('game-list').hidden = false; $('game-empty').hidden = games.length > 0; if (engine) { engine.destroy(); engine = null; } run++; }

$('btn-share').addEventListener('click', async () => {
  if (!R || !R.cl) return;
  const L = { locale: getLang() === 'it' ? 'it-IT' : 'en-GB', acc: t('sh.acc'), blunder: t('sh.blunder'), mistake: t('sh.mistake'), inacc: t('sh.inacc'), brill: t('sh.brill'), footer: t('sh.footer') };
  const blob = await renderShareBlob(shareData(R, R.cl), L, 'icons/logo.png');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `chessking_${R.g.white.username}_vs_${R.g.black.username}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('btn-lichess').addEventListener('click', async () => {
  if (!R || !R.cl) return;
  try {
    await navigator.clipboard.writeText(annotatedPgn(R, R.cl, R.g.pgn, (i, u) => sanOf(i, u)));
    setStatus($('game-status'), t('li.msg'));
  } catch { setStatus($('game-status'), t('li.fail'), true); }
  chrome.tabs.create({ url: 'https://lichess.org/paste' });
});
$('btn-back').addEventListener('click', backToList);
$('btn-pgn').addEventListener('click', () => {
  if (!R || !R.cl) return;
  const txt = annotatedPgn(R, R.cl, R.g.pgn, (i, u) => sanOf(i, u));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/x-chess-pgn' }));
  a.download = `${R.g.white.username}_vs_${R.g.black.username}_${gameIdOf(R.g) || t('p.fileGame')}.pgn`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

// ---------- Intestazione partita e striscioline giocatori ----------
function renderHead() {
  const g = R.g, w = g.white, b = g.black;
  const res = w.result === 'win' ? '1–0' : b.result === 'win' ? '0–1' : '½–½';
  const pl = (p, c) => `<div class="pl">${avatar(p.username, 40)}<b>${esc(p.username)}</b><small><span class="dot ${c}"></span>${p.rating}</small></div>`;
  $('review-head').innerHTML = `${pl(w, 'w')}<div class="pl"><span class="vs">${res}</span><small>${icon(TC_ICON[g.time_class] || 'clock', 12)} ${esc(g.time_class)}</small></div>${pl(b, 'b')}`;
  const strip = (p, c) => `<span class="dot ${c}"></span>${esc(p.username)} <small>${p.rating}</small>`;
  $('strip-top').innerHTML = R.white ? strip(b, 'b') : strip(w, 'w');
  $('strip-bot').innerHTML = R.white ? strip(w, 'w') : strip(b, 'b');
}

function timeClick(e) {
  const tm = R.time, r = e.currentTarget.getBoundingClientRect();
  goto(Math.min(tm.used.length, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * tm.used.length))));
}

function renderTime() {
  const box = $('timecard');
  const tm = R.time = timeUsed(R.g.pgn);
  if (!tm) { box.innerHTML = ''; return; }
  const lim = troubleLimit(tm.base);
  const flags = tm.clocks.map((c) => c < lim);
  const col = (par, name, c) => {
    const s = sideStats(tm, par, R.cl);
    if (!s) return '';
    const lp = s.longest.ply;
    return `<div class="tcol"><small><span class="dot ${c}"></span>${esc(name)}</small>
      ${kv(t('p.avgMove'), fmtSecs(s.avgUsed))}
      <div class="kv"><span>${t('p.longest')}</span><b><a href="#" data-goto="${lp + 1}">${Math.floor(lp / 2) + 1}${lp % 2 ? '...' : '.'} ${esc(R.sans[lp] || '')} · ${fmtSecs(s.longest.secs)}</a></b></div>
      ${kv(t('p.zeit'), s.troubleMoves ? t('p.nMoves', { n: s.troubleMoves }) : t('p.never'))}
      ${s.errorsInTrouble ? kv(t('p.errZeit'), s.errorsInTrouble) : ''}</div>`;
  };
  box.innerHTML = `<h3 class="sec">${t('p.timeUse')}</h3><div class="card tcard">${timeChart(tm.used, flags, R.cur)}
    <div class="lgd"><span><i style="background:var(--text)"></i>${t('p.white')}</span><span><i style="background:var(--accent-2)"></i>${t('p.black')}</span><span><i style="background:var(--c-blunder)"></i>${t('p.zeitLt', { s: Math.round(lim) })}</span></div>
    <div class="tcols">${col(0, R.g.white.username, 'w')}${col(1, R.g.black.username, 'b')}</div></div>`;
  box.querySelector('svg').addEventListener('click', timeClick);
  box.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); goto(+a.dataset.goto); }));
}

const CL_CLASS = (c) => (c.tactic && c.tactic.type === 'brilliant' ? 'brill' : c.cls);

function summarize() {
  R.cl = R.hist.map((_, i) => classify(i));
  const ac = accuracy(R, R.cl);
  const counts = (par) => {
    const k = { brill: 0, blunder: 0, mistake: 0, inacc: 0 };
    R.cl.forEach((c, i) => { if (c && i % 2 === par) { const kc = CL_CLASS(c); if (k[kc] !== undefined) k[kc]++; } });
    const chip = (n, col, txt) => (n ? `<span class="chipc"><i style="background:var(--c-${col})"></i>${n} ${txt}</span>` : '');
    return chip(k.brill, 'brill', t('p.brillShort')) + chip(k.blunder, 'blunder', t('p.blunderShort')) + chip(k.mistake, 'mistake', t('p.mistakeShort')) + chip(k.inacc, 'inacc', t('p.inaccShort')) || '<span class="ev">' + t('p.noErr') + '</span>';
  };
  const box = (name, c, v, par) => `<div class="accbox">${ring(v, { size: 60 })}<div><small><span class="dot ${c}"></span>${esc(name)}</small><div class="chips">${counts(par)}</div></div></div>`;
  $('acc').innerHTML = box(R.g.white.username, 'w', ac.w, 0) + box(R.g.black.username, 'b', ac.b, 1);
  $('btn-pgn').disabled = false; $('btn-share').disabled = false; $('btn-lichess').disabled = false;
  renderTime();

  const br = R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && x.c.tactic && x.c.tactic.type === 'brilliant');
  $('brilliants').innerHTML = br.length ? '<h3 class="sec">' + t('p.brillTitle') + '</h3><div class="chips"></div>' : '';
  br.forEach(({ i }) => {
    const b = document.createElement('button'); b.className = 'btn';
    b.innerHTML = `<span class="tag t-brill">!!</span> ${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${esc(R.sans[i])}`;
    b.addEventListener('click', () => { R.cur = i + 1; render(); });
    $('brilliants').querySelector('.chips').appendChild(b);
  });

  const ul = $('mistakes'); ul.innerHTML = '';
  const bad = R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && (x.c.cls === 'blunder' || x.c.cls === 'mistake' || x.c.missedMate || (x.c.tactic && x.c.tactic.type !== 'brilliant')))
    .sort((a, b) => b.c.loss - a.c.loss).slice(0, 8);
  if (!bad.length) ul.innerHTML = '<li style="border-left-color:var(--c-best);cursor:default">' + t('p.noSerious') + '</li>';
  bad.forEach(({ c, i }) => {
    const li = document.createElement('li');
    li.className = c.cls === 'blunder' ? 'blunder' : c.tactic && c.cls !== 'mistake' ? 'tac' : '';
    li.innerHTML = `<div class="top"><b>${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${esc(R.sans[i])}</b><span class="tag t-${c.cls}">${c.label}</span>${c.missedMate ? '<span class="tag t-blunder">' + t('p.missedMate') + '</span>' : ''}${tacticTag(c)}<span class="loss">−${c.loss.toFixed(0)}%</span></div>
      <div class="sub">${t('p.bestLbl')} <b>${esc(sanOf(i, R.an[i][0].pv[0]))}</b>${c.tactic ? ' · ' + esc(TACTIC_TXT[c.tactic.type](c.tactic)) : ''}</div>`;
    li.addEventListener('click', () => { R.cur = i; render(); });
    ul.appendChild(li);
  });
}

const tacticTag = (c) => (c && c.tactic ? `<span class="tag t-${c.tactic.type === 'brilliant' ? 'brill' : 'tac'}">${t({ hang: 'p.tHang', missed: 'p.tMissed', brilliant: 'p.tBrill' }[c.tactic.type])}</span>` : '');

function renderMoves() {
  const box = $('moves'); box.innerHTML = '';
  for (let k = 0; k < R.sans.length; k += 2) {
    const row = document.createElement('div'); row.className = 'mrow';
    row.innerHTML = `<span class="mn">${k / 2 + 1}.</span>`;
    [k, k + 1].forEach((i) => {
      if (i >= R.sans.length) { row.appendChild(document.createElement('span')); return; }
      const c = R.cl ? R.cl[i] : null;
      const b = document.createElement('button');
      b.className = 'mv' + (c ? ' c-' + CL_CLASS(c) : '') + (R.cur === i + 1 ? ' on' : '');
      const flag = c && (c.missedMate || (c.tactic && c.tactic.type !== 'brilliant')) ? '<span class="x">⚠</span>' : '';
      b.innerHTML = `<i></i>${esc(R.sans[i])}${c && c.tactic && c.tactic.type === 'brilliant' ? ' !!' : ''}${flag}`;
      b.title = c ? `${c.label}${c.missedMate ? t('p.dashMate') : ''}${c.tactic ? ' – ' + TACTIC_TXT[c.tactic.type](c.tactic) : ''}` : '';
      b.addEventListener('click', () => { R.cur = i + 1; render(); });
      row.appendChild(b);
    });
    box.appendChild(row);
  }
  const on = box.querySelector('.mv.on');
  if (on) { box.scrollTop = Math.max(0, on.offsetTop - box.clientHeight / 2); }
}

function sanOf(i, uci, pvIdx = 0, pv) {
  try {
    const c = new Chess(R.fens[i]);
    const seq = pv ? pv.slice(0, pvIdx + 1) : [uci];
    let last = '';
    for (const u of seq) last = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;
    return last;
  } catch { return uci; }
}
function pvSan(i, pv, n = 6) {
  try {
    const c = new Chess(R.fens[i]); const out = [];
    for (const u of pv.slice(0, n)) {
      const num = c.moveNumber(), t = c.turn();
      const san = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;
      out.push((t === 'w' ? num + '. ' : (out.length ? '' : num + '... ')) + san);
    }
    return out.join(' ');
  } catch { return ''; }
}

const fmt = (l, turn) => {
  if (l.mate !== null) return '#' + (turn === 'w' ? l.mate : -l.mate);
  const v = (turn === 'w' ? l.cp : -l.cp) / 100; return (v > 0 ? '+' : '') + v.toFixed(2);
};
// Classe colore in base al punto di vista del bianco (chiaro = vantaggio bianco, scuro = vantaggio nero).
const evCls = (l, turn) => ((turn === 'w' ? l.cp : -l.cp) >= 0 ? 'pos' : 'neg');

function showBest() {
  if (!R) return;
  const i = R.cur, a = R.an[i], ol = $('best'); ol.innerHTML = '';
  const turn = R.fens[i].split(' ')[1];
  if (a === undefined) { ol.innerHTML = '<li><span class="note ev" style="grid-column:1/4">' + t('p.running') + '</span></li>'; return; }
  if (a === null) { ol.innerHTML = '<li><span class="note ev" style="grid-column:1/4">' + t('p.gameEnd') + '</span></li>'; return; }
  const played = R.hist[i], uci = played ? played.from + played.to + (played.promotion || '') : null;
  a.forEach((l, k) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="rk">${k + 1}</span><span class="san">${esc(sanOf(i, l.pv[0]))}${l.pv[0] === uci ? ' <span class="tag t-best">' + t('p.played') + '</span>' : ''}</span><span class="ev2 ${evCls(l, turn)}">${fmt(l, turn)}</span><span class="pv" title="${esc(pvSan(i, l.pv, 8))}">${esc(pvSan(i, l.pv))} · ${t('p.depth', { d: l.depth })}</span>`;
    ol.appendChild(li);
  });
  if (played && !a.some((l) => l.pv[0] === uci)) {
    const li = document.createElement('li'); li.innerHTML = `<span class="note">${t('p.playedMove')} <b>${esc(R.sans[i])}</b></span>`; ol.appendChild(li);
  }
}

// ---------- Scacchiera ----------
function sqXY(sq, flip) {
  const f = 'abcdefgh'.indexOf(sq[0]), r = +sq[1] - 1;
  return flip ? [7 - f + 0.5, r + 0.5] : [f + 0.5, 7 - r + 0.5];
}
function arrow(from, to, color, flip, w = 0.17) {
  const [x1, y1] = sqXY(from, flip), [x2, y2] = sqXY(to, flip);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  const hl = 0.38, ex = x2 - ux * hl, ey = y2 - uy * hl, px = -uy, py = ux;
  return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" style="stroke:${color}" stroke-width="${w}" stroke-linecap="round" opacity=".85"/>` +
    `<polygon points="${x2},${y2} ${ex + px * 0.2},${ey + py * 0.2} ${ex - px * 0.2},${ey - py * 0.2}" style="fill:${color}" opacity=".9"/>`;
}
const ARROW_COLORS = ['var(--arrow-1)', 'var(--arrow-2)', 'var(--arrow-3)'];

function render() {
  if (!R) return;
  const i = R.cur, c = new Chess(R.fens[i]);
  const bd = $('board'); bd.innerHTML = '';
  const last = i > 0 ? R.hist[i - 1] : null;
  const pcl = R.cl && i > 0 ? R.cl[i - 1] : null;
  const flip = !R.white;
  const rows = c.board();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f;
    const p = rows[rr][ff], sq = 'abcdefgh'[ff] + (8 - rr);
    const d = document.createElement('div');
    d.className = (rr + ff) % 2 ? 'd' : 'l';
    if (last && (sq === last.from || sq === last.to)) d.classList.add('hl');
    if (f === 0) d.insertAdjacentHTML('beforeend', `<span class="co r">${8 - rr}</span>`);
    if (r === 7) d.insertAdjacentHTML('beforeend', `<span class="co f">${'abcdefgh'[ff]}</span>`);
    if (p) { const im = document.createElement('img'); im.src = `pieces/${p.color}${p.type}.svg`; im.alt = ''; d.appendChild(im); }
    if (last && sq === last.to && pcl) {
      const key = pcl.tactic && pcl.tactic.type === 'brilliant' ? 'brill' : pcl.isTop ? 'best' : pcl.cls;
      const bdg = BADGE[key];
      if (bdg && key !== 'good') d.insertAdjacentHTML('beforeend', `<span class="badge" style="background:var(--c-${bdg[1]})">${bdg[0]}</span>`);
    }
    bd.appendChild(d);
  }
  // frecce: 3 migliori + giocata se è un errore
  let svg = '';
  const a = R.an[i];
  const cl = R.cl && i < R.hist.length ? R.cl[i] : null;
  if (a && a.length) {
    a.slice().reverse().forEach((l, k) => { const idx = a.length - 1 - k; svg += arrow(l.pv[0].slice(0, 2), l.pv[0].slice(2, 4), ARROW_COLORS[idx], flip, idx === 0 ? 0.2 : 0.14); });
    if (cl && (cl.cls === 'mistake' || cl.cls === 'blunder' || cl.cls === 'inacc')) { const m = R.hist[i]; svg += arrow(m.from, m.to, 'var(--c-blunder)', flip, 0.12); }
  }
  $('arrows').innerHTML = svg;
  // barra valutazione
  const ew = R.an[i] !== undefined ? evalWhite(i) : 0;
  const wp = winPct(ew);
  $('evalfill').style.height = (flip ? 100 - wp : wp) + '%';
  $('evalfill').style.background = flip ? '#222' : '#f0f0ea';
  $('evalbar').style.background = flip ? '#f0f0ea' : '#222';
  $('evalfill').style.top = flip ? '0' : '';
  $('evalfill').style.bottom = flip ? '' : '0';
  $('evaltxt').textContent = Math.abs(ew) >= 9000 ? '#' : (ew / 100).toFixed(1);
  $('ply-label').textContent = i === 0 ? t('p.start') : `${Math.ceil(i / 2)}${i % 2 ? '.' : '...'} ${R.sans[i - 1]}`;
  const evtxt = R.an[i] !== undefined ? (R.an[i] && R.an[i].length ? fmt(R.an[i][0], c.turn()) : '0.00') : '…';
  $('pos-info').innerHTML = (pcl ? `<span class="tag t-${CL_CLASS(pcl)}">${pcl.label}${pcl.isTop ? '' : ` −${pcl.loss.toFixed(0)}%`}</span>${tacticTag(pcl)}${pcl.missedMate ? '<span class="tag t-blunder">' + t('p.missedMate') + '</span>' : ''}` : '') +
    (() => { const v = R.an[i] !== undefined ? evalWhite(i) : null; return `<span class="evpill ${v !== null && v < 0 ? 'neg' : 'pos'}" title="${t('p.evTitle')}">${v === null ? '…' : Math.abs(v) >= 9000 ? '#' : (v > 0 ? '+' : '') + (v / 100).toFixed(2)}</span>`; })();
  if (R.cl) renderMoves();
  showBest();
  drawGraph();
  if (R.time) { const old = $('timecard').querySelector('svg'); if (old) old.outerHTML = timeChart(R.time.used, R.time.clocks.map((c) => c < troubleLimit(R.time.base)), R.cur), $('timecard').querySelector('svg').addEventListener('click', timeClick); }
}
const goto = (n) => { if (R) { R.cur = Math.max(0, Math.min(R.fens.length - 1, n)); render(); } };
$('prev').addEventListener('click', () => goto(R.cur - 1));
$('next').addEventListener('click', () => goto(R.cur + 1));
$('first').addEventListener('click', () => goto(0));
$('last').addEventListener('click', () => goto(R.fens.length - 1));
document.addEventListener('keydown', (e) => {
  if (!R || $('review').hidden || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') goto(R.cur - 1); else if (e.key === 'ArrowRight') goto(R.cur + 1);
  else if (e.key === 'Home') goto(0); else if (e.key === 'End') goto(R.fens.length - 1);
});

function drawGraph() {
  if (!R) return;
  const vals = [];
  for (let i = 0; i < R.fens.length; i++) vals.push(R.an[i] !== undefined ? winPct(evalWhite(i)) : 50);
  const marks = [];
  if (R.cl) R.cl.forEach((c, i) => { if (c) { const t = CL_CLASS(c); if (t === 'blunder' || t === 'mistake' || t === 'brill') marks.push({ i: i + 1, cls: t }); } });
  $('graph').innerHTML = evalChart(vals, R.cur, marks);
}
$('graph').addEventListener('click', (e) => {
  if (!R) return;
  const r = $('graph').getBoundingClientRect();
  goto(Math.round(((e.clientX - r.left) / r.width) * (R.fens.length - 1)));
});

// ---------- Scouting ----------
$('btn-detect').addEventListener('click', async () => {
  const info = await pageInfo();
  if (!info) { setStatus($('scout-status'), t('p.openChess')); return; }
  const m = me().toLowerCase();
  const opp = info.profileUser || (info.players || []).find((p) => p.toLowerCase() !== m);
  if (opp) { $('opp').value = opp; setStatus($('scout-status'), t('p.detected', { u: opp })); }
  else setStatus($('scout-status'), t('p.notDetected'));
});
const doScout = async () => {
  const u = $('opp').value.trim().replace(/^@/, '');
  if (!u) return;
  $('scout-out').innerHTML = '<div class="skel" style="height:90px;margin-bottom:10px"></div><div class="skel" style="height:140px;margin-bottom:10px"></div><div class="skel" style="height:140px"></div>';
  $('scout-empty').hidden = true;
  $('btn-scout').disabled = true;
  try {
    const r = await scout(u, (s) => setStatus($('scout-status'), s), me());
    setStatus($('scout-status'), '');
    $('scout-out').innerHTML = renderScout(r);
  } catch (e) { $('scout-out').innerHTML = ''; $('scout-empty').hidden = false; setStatus($('scout-status'), t('p.errUser', { msg: e.message }), true); }
  finally { $('btn-scout').disabled = false; }
};
$('btn-scout').addEventListener('click', doScout);
$('opp').addEventListener('keydown', (e) => { if (e.key === 'Enter') doScout(); });

const TC_LABEL = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Daily' };
const PALETTE = ['#e5534b', '#f08a3c', '#f2c231', '#5ba4f0', '#b565c8', '#8fc552', '#8b9180'];

function renderScout(r) {
  const p = r.profile, s = r.stats || {};
  const country = p.country ? p.country.split('/').pop() : null;
  const hero = `<div class="card"><div class="hero">${avatar(p.username, 52)}<div style="min-width:0"><h3>${esc(p.username)} ${p.title ? `<span class="pill gold">${esc(p.title)}</span>` : ''}</h3>
    <div class="meta">${p.name ? `<span>${esc(p.name)}</span>` : ''}${country ? `<span>${esc(country)}</span>` : ''}<span>${t('p.joined', { d: date(p.joined) })}</span><span>${t('p.online', { d: date(p.last_online) })}</span>${p.followers != null ? `<span>${t('p.followers', { n: p.followers })}</span>` : ''}${p.is_streamer ? '<span class="pill">' + t('p.streamer') + '</span>' : ''}${p.status && !['basic', 'premium', 'mod', 'staff'].includes(p.status) ? `<span class="pill" style="background:var(--c-blunder);color:#fff">${esc(p.status)}</span>` : ''}</div></div></div></div>`;
  const rts = ['rapid', 'blitz', 'bullet', 'daily'].filter((k) => s['chess_' + k]).map((k) => {
    const x = s['chess_' + k], rec = x.record || {}, n = (rec.win || 0) + (rec.draw || 0) + (rec.loss || 0);
    return `<div class="rt"><div class="lab">${icon(TC_ICON[k], 14)}${TC_LABEL[k]}</div><div class="num">${x.last.rating}</div><small>max ${x.best ? x.best.rating : '–'} · ${t('p.nGames', { n })}</small>${wdlBar({ n, w: rec.win || 0, d: rec.draw || 0, l: rec.loss || 0 }, 6)}</div>`;
  }).join('');
  const ratings = rts ? `<div class="card"><h4>${icon('crown', 14)}${t('p.ratingH')}</h4><div class="rgrid">${rts}</div></div>` : '';
  const warn = r.warning ? `<div class="warnbox">${icon('alert', 18)}<span>${esc(r.warning)}</span></div>` : '';
  if (!r.sample) return warn + (r.warning ? '' : `<div class="warnbox">${icon('info', 18)}<span>${t('p.noRecent')}</span></div>`) + hero + ratings;

  const o = r.overall;
  const form = `<div class="form">${r.form.map((x) => `<span class="${x}">${t('p.' + x)}</span>`).join('')}</div>`;
  const overview = `<div class="card"><h4>${icon('chart', 14)}${t('p.lastN', { n: r.sample })}</h4>
    <div class="overview">${donut(o, { size: 104, center: pct(o.pct) })}<div class="legend2">
      <div><i style="background:var(--c-best)"></i>${t('p.wins')}<b>${o.w}</b></div><div><i style="background:var(--c-draw)"></i>${t('p.draws')}<b>${o.d}</b></div><div><i style="background:var(--c-blunder)"></i>${t('p.losses')}<b>${o.l}</b></div></div></div>
    <div class="tiles" style="margin:12px 0 0"><div class="tile"><b>${pct(r.asWhite.pct)}</b><span>${t('p.asWhite', { n: r.asWhite.n })}</span>${wdlBar(r.asWhite, 5)}</div><div class="tile"><b>${pct(r.asBlack.pct)}</b><span>${t('p.asBlack', { n: r.asBlack.n })}</span>${wdlBar(r.asBlack, 5)}</div>
      <div class="tile"><b>${Math.round(r.avgPlies)}</b><span>${t('p.avgMoves')}</span></div></div>
    <div class="kv" style="margin-top:8px"><span>${t('p.form')}</span></div>${form}
    ${kv(t('p.oppDiff'), (r.avgOppDiff > 0 ? '+' : '') + Math.round(r.avgOppDiff))}</div>`;

  const POS = /debole|punto debole|tempo|trappole|matto|nervos|tilt|abbandona|calo|weak|time|trap|mate|nervous|resign|falling/i;
  const tips = `<div class="card"><h4>${icon('bulb', 14)}${t('p.tipsH')}</h4><ul class="tips">${r.tips.map((tp) => `<li class="${POS.test(tp) ? 'pos' : ''}">${icon(POS.test(tp) ? 'target' : 'info', 16)}<span>${esc(tp)}</span></li>`).join('') || '<li>' + icon('info', 16) + '<span>' + t('p.noTrend') + '</span></li>'}</ul></div>`;

  const lineView = (line, flip) => line ? `<details class="lineprev" data-line="${esc(line.key)}" data-flip="${flip ? 1 : 0}"><summary><code>${esc(line.key)}</code><span class="ev">${t('pp.show')}</span></summary><div class="mini"></div></details>` : '';
  const pp = prepPlan(r);
  const ppItem = (ic, html) => `<li>${icon(ic, 16)}<div>${html}</div></li>`;
  const prep = pp ? `<div class="card"><h4>${icon('crown', 14)}${t('pp.title')}</h4>
    ${pp.asWhite ? `<div class="sec2">${t('pp.white')}</div><ul class="tips">${ppItem('target', esc(pp.asWhite.other ? t('pp.playVs', { m: pp.asWhite.move, p: pct(pp.asWhite.pct), o: pp.asWhite.other.move, q: pct(pp.asWhite.other.pct) }) : t('pp.play', { m: pp.asWhite.move, p: pct(pp.asWhite.pct), n: pp.asWhite.n })))}${pp.asWhite.expect[0] ? ppItem('info', esc(t('pp.expect', { r: pp.asWhite.expect[0].reply, s: pct(pp.asWhite.expect[0].share), p: pct(pp.asWhite.expect[0].pct) }))) : ''}</ul>${pp.asWhite.line ? `<div class="ev small">${t('pp.mainLine')}</div>${lineView(pp.asWhite.line, false)}` : ''}` : ''}
    ${pp.asBlack ? `<div class="sec2">${t('pp.black')}</div><ul class="tips">${ppItem('info', esc(t('pp.blackExpect', { m: pp.asBlack.expect.move, s: pct(pp.asBlack.expect.share), p: pct(pp.asBlack.expect.pct) })))}${pp.asBlack.weak ? ppItem('target', esc(t('pp.blackWeak', { m: pp.asBlack.weak.move, p: pct(pp.asBlack.weak.pct), n: pp.asBlack.weak.n }))) : ''}</ul>${pp.asBlack.line ? `<div class="ev small">${t('pp.mainLine')}</div>${lineView(pp.asBlack.line, true)}` : ''}` : ''}
    ${pp.pace.length ? `<div class="sec2">${t('pp.pace')}</div><ul class="tips">${pp.pace.map((k) => ppItem('clock', esc(t('pp.' + k)))).join('')}</ul>` : ''}</div>` : '';

  const tcRows = r.timeClasses.map((x) => `<div class="tcrow"><div class="t">${icon(TC_ICON[x.k] || 'clock', 15)}<span>${esc(TC_LABEL[x.k] || x.k)}</span><span class="ev">${t('p.tcLine', { n: x.n, r: Math.round(x.avgMe) })}</span><b>${pct(x.pct)}</b></div>${scoreBar(x.pct)}</div>`).join('');
  const tcCard = `<div class="card"><h4>${icon('clock', 14)}${t('p.tcH')}</h4>${tcRows}</div>`;

  const ck = r.clock;
  const clockCard = ck ? `<div class="card"><h4>${icon('clock', 14)}${t('p.clockH')}</h4>${kv(t('p.clkGames'), ck.games)}${kv(t('p.clkAvg'), fmtSecs(ck.avgUsed))}${kv(t('p.clkQuick'), pct(ck.quickShare))}${kv(t('p.clkZeit'), pct(ck.troubleShare))}${kv(t('p.clkMin'), t('p.ofTime', { p: pct(ck.avgMinClockPct) }))}</div>` : '';
  const tr = r.ratingTrend;
  const trend = tr ? `<div class="card"><h4>${icon('trend', 14)}${esc(t('p.trendH', { tc: TC_LABEL[tr.tc] || tr.tc }))}</h4>${sparkArea(tr.pts.map((x) => x[1]), { id: 'rt' })}
    ${kv(t('p.startEnd'), `${tr.first} → ${tr.last} (${tr.delta > 0 ? '+' : ''}${tr.delta})`)}${kv(t('p.minMax'), `${tr.min} / ${tr.max}`)}</div>` : '';

  const h = r.h2h;
  const h2h = h ? `<div class="card h2h"><h4>${icon('swords', 14)}${t('p.h2hH')}</h4>${h.n
    ? kv(t('p.inSample'), t('p.h2hLine', { n: h.n, w: h.scouted.w, d: h.scouted.d, l: h.scouted.l })) + h.games.map((g) => `<a href="${esc(g.url)}" target="_blank" rel="noopener"><span class="rd" style="background:var(--c-${{ w: 'best', d: 'draw', l: 'blunder' }[g.o]})"></span>${t(g.white ? 'p.heWhite' : 'p.heBlack')} · ${esc(g.tc)} · ${date(g.t)}<span style="margin-left:auto">${icon('link', 14)}</span></a>`).join('')
    : '<span class="ev">' + t('p.noH2h') + '</span>'}</div>` : '';

  const opens = (l) => l.length ? l.map((x) => `<div class="orow"><div class="t"><b>${esc(x.name)}</b><span class="ev">${x.n}× · ${pct(x.pct)}</span></div>${scoreBar(x.pct)}</div>`).join('') : '<span class="ev">' + t('p.noData') + '</span>';
  const openCards = `<details class="card" open><summary>${icon('book', 14)}${t('p.opWhite')}</summary>${opens(r.openingsWhite)}</details>
    <details class="card" open><summary>${icon('book', 14)}${t('p.opBlack')}</summary>${opens(r.openingsBlack)}</details>`;

  const rp = r.repertoire || { whiteFirst: [], linesWhite: [], linesBlack: [], blackVs: {} };
  const row = (e, label) => `<div class="line"><code>${esc(label)}</code><span class="ev">${e.n}× · ${pct(e.share)} · ${t('p.pt', { p: pct(e.pct) })}</span></div>`;
  const rep = (rp.whiteFirst.length || Object.keys(rp.blackVs).length) ? `
    <details class="card"><summary>${icon('crown', 14)}${t('p.repFirst')}</summary>${rp.whiteFirst.map((e) => row(e, '1.' + e.key)).join('')}</details>
    ${Object.entries(rp.blackVs).map(([f, arr]) => `<details class="card"><summary>${icon('crown', 14)}${esc(t('p.blackVs', { f }))}</summary>${arr.map((e) => row(e, '1...' + e.key)).join('')}</details>`).join('')}
    <details class="card"><summary>${icon('crown', 14)}${t('p.linesW')}</summary>${rp.linesWhite.map((e) => row(e, e.key)).join('') || '<span class="ev">' + t('p.noData') + '</span>'}</details>
    <details class="card"><summary>${icon('crown', 14)}${t('p.linesB')}</summary>${rp.linesBlack.map((e) => row(e, e.key)).join('') || '<span class="ev">' + t('p.noData') + '</span>'}</details>` : '';

  const stackOf = (obj) => {
    const ent = Object.entries(obj).sort((a, b) => b[1] - a[1]), tot = ent.reduce((x, y) => x + y[1], 0) || 1;
    return ent.length ? `<div class="stack">${ent.map(([k, v], i) => `<i style="width:${v / tot * 100}%;background:${PALETTE[i % PALETTE.length]}" title="${esc(resName(k))}"></i>`).join('')}</div><div class="chips">${ent.map(([k, v], i) => `<span class="chipc"><i style="background:${PALETTE[i % PALETTE.length]}"></i>${esc(resName(k))} ${v}</span>`).join('')}</div>` : '<span class="ev">–</span>';
  };
  const how = `<div class="card"><h4>${icon('swords', 14)}${t('p.howH')}</h4><div class="kv"><span>${t('p.winBy')}</span></div>${stackOf(r.winHow)}<div class="kv" style="margin-top:10px"><span>${t('p.loseBy')}</span></div>${stackOf(r.lossHow)}</div>`;

  return warn + hero + ratings + overview + tips + prep + tcCard + clockCard + trend + h2h + openCards + rep + how;
}

// ---------- Progressi nel tempo ----------
async function recordProgress() {
  if (!R || !R.cl) return;
  const m = me().toLowerCase();
  if (!m || ![R.g.white.username, R.g.black.username].some((u) => u.toLowerCase() === m)) return;
  try {
    const rec = { ...gameRecord(R, R.cl, gameIdOf(R.g) || R.g.url), me: m };
    const { 'st:records': all = [] } = await chrome.storage.local.get('st:records');
    const next = [rec, ...all.filter((x) => !(x.id === rec.id && x.me === m))].sort((a, b) => b.t - a.t).slice(0, 400);
    await chrome.storage.local.set({ 'st:records': next });
    const items = makeItems(R, R.cl, gameIdOf(R.g) || R.g.url, m);
    if (items.length) {
      const { 'tr:items': old = [] } = await chrome.storage.local.get('tr:items');
      await chrome.storage.local.set({ 'tr:items': mergeItems(old, items) });
    }
  } catch { /* quota */ }
}

async function renderProgress() {
  const out = $('prog-out');
  const m = me().toLowerCase();
  const { 'st:records': all = [] } = await chrome.storage.local.get('st:records');
  const s = summarizeProgress(all.filter((x) => x.me === m));
  $('prog-empty').hidden = !!s;
  if (!s) { out.innerHTML = m ? '' : `<div class="warnbox">${icon('info', 18)}<span>${t('pr.needMe')}</span></div>`; return; }
  const ph = ['opening', 'middle', 'end'], maxPh = Math.max(...ph.map((p) => s.phases[p] || 0), 1);
  const trendTxt = s.trend === null ? '' : s.trend >= 2 ? t('pr.trendUp', { d: s.trend }) : s.trend <= -2 ? t('pr.trendDown', { d: s.trend }) : t('pr.trendFlat');
  const trendCls = s.trend === null ? '' : s.trend >= 2 ? 'up' : s.trend <= -2 ? 'down' : '';
  const hero = `<div class="card"><h4>${icon('trend', 14)}${t('pr.games', { n: s.n })}</h4>
    <div class="overview">${ring(Math.round(s.avgAcc), { size: 84 })}<div class="legend2">
      <div>${t('pr.avgAcc')}<b>${Math.round(s.avgAcc)}%</b></div><div>${t('pr.best')}<b>${Math.round(s.best)}%</b></div><div>${t('pr.worst')}<b>${Math.round(s.worst)}%</b></div><div>${t('pr.score')}<b>${pct(s.score)}</b></div></div></div>
    ${trendTxt ? `<p class="trend ${trendCls}">${esc(trendTxt)}</p>` : ''}</div>`;
  const chart = s.series.length >= 2 ? `<div class="card"><h4>${icon('chart', 14)}${t('pr.chartH')}</h4>${sparkArea(s.series.map((x) => x.acc), { id: 'pg', color: 'var(--accent)' })}</div>` : '';
  const phases = `<div class="card"><h4>${icon('target', 14)}${t('pr.phaseH')}</h4>${ph.map((p) => {
    const v = s.phases[p];
    return v === null ? '' : `<div class="orow"><div class="t"><b>${t('pr.phase.' + p)}</b><span class="ev">${t('pr.phaseUnit', { v: v.toFixed(1) })}</span></div><div class="sbar"><i style="width:${Math.round((v / maxPh) * 100)}%;background:${p === s.worstPhase ? 'var(--c-blunder)' : 'var(--accent-2)'}"></i></div></div>`;
  }).join('')}${s.worstPhase ? `<p class="trend down">${esc(t('pr.phaseTip', { p: t('pr.phase.' + s.worstPhase) }))}</p>` : ''}</div>`;
  const errs = `<div class="card"><h4>${icon('alert', 14)}${t('pr.errH')}</h4><div class="chips">${['blunder', 'mistake', 'inacc', 'brill'].map((x) => `<span class="chipc"><i style="background:var(--c-${x})"></i>${t('pr.e.' + x)} <b>${s.per100[x]}</b></span>`).join('')}</div></div>`;
  const line = (label, x) => `<div class="orow"><div class="t"><b>${esc(label)}</b><span class="ev">${t('pr.lineAcc', { n: x.n, a: Math.round(x.acc), p: pct(x.pct) })}</span></div>${scoreBar(x.pct)}</div>`;
  const split = `<div class="card"><h4>${icon('swords', 14)}${t('pr.splitH')}</h4>${s.byColor.map((x) => line(t(x.key === 'w' ? 'p.white' : 'p.black'), x)).join('')}${s.byTc.map((x) => line(TC_LABEL[x.key] || x.key, x)).join('')}</div>`;
  const egW = s.endgames.filter((x) => x.n >= 2).sort((a, b) => b.loss - a.loss)[0];
  const ends = s.endgames.length ? `<div class="card"><h4>${icon('crown', 14)}${t('pr.endH')}</h4>${s.endgames.map((x) => `<div class="orow"><div class="t"><b>${t('eg.' + x.type)}</b><span class="ev">${t('pr.endLine', { n: x.n, l: x.loss.toFixed(1), p: pct(x.pct) })}</span></div>${scoreBar(x.pct)}</div>`).join('')}${egW ? `<p class="trend down">${esc(t('pr.endTip', { e: t('eg.' + egW.type) }))}</p>` : ''}</div>` : '';
  const opens = `<div class="card"><h4>${icon('book', 14)}${t('pr.openH')}</h4>${s.weakOpenings.length ? s.weakOpenings.map((x) => line(x.key, x)).join('') : `<span class="ev">${t('pr.openNone')}</span>`}</div>`;
  out.innerHTML = hero + chart + phases + errs + split + ends + opens + `<button id="btn-reset" class="link">${icon('refresh', 14)}<span>${t('pr.reset')}</span></button>`;
  $('btn-reset').addEventListener('click', async () => { if (confirm(t('pr.resetAsk'))) { await chrome.storage.local.remove('st:records'); renderProgress(); } });
}

// ---------- Allenamento ----------
let T = null;   // sessione: { list, i, ok, item, sel, done, items }
async function loadItems() { return ((await chrome.storage.local.get('tr:items'))['tr:items'] || []).filter((x) => x.me === me().toLowerCase()); }
async function trainHome(msg = '') {
  const all = await loadItems(), due = pickDue(all, me(), Date.now(), 10);
  $('train-empty').hidden = all.length > 0; $('train-play').hidden = true;
  const out = $('train-home');
  if (!all.length) { out.innerHTML = ''; return; }
  const learned = all.filter((x) => x.box >= 3).length;
  out.innerHTML = (msg ? `<div class="callout">${icon('info', 18)}<p>${esc(msg)}</p></div>` : '') + `<div class="tstats"><div class="tile"><b>${due.length}</b><span>${t('tr.due')}</span></div><div class="tile"><b>${all.length}</b><span>${t('tr.total')}</span></div><div class="tile"><b>${learned}</b><span>${t('tr.mastered')}</span></div></div>`
    + (due.length ? `<button id="t-start" class="btn primary block"><span>${t('tr.start')}</span></button>` : `<div class="callout">${icon('info', 18)}<p>${t('tr.none')}</p></div>`);
  if (due.length) $('t-start').addEventListener('click', () => trainStart(due, all));
}
function trainStart(list, items) { T = { list, i: 0, ok: 0, items }; $('train-home').innerHTML = ''; $('train-play').hidden = false; trainShow(); }
$('t-quit').addEventListener('click', () => { T = null; trainHome(); });
const tFlip = () => !T.list[T.i].white;
function trainShow() {
  const it = T.list[T.i]; T.item = it; T.sel = null; T.done = false;
  $('tbar').style.width = (T.i / T.list.length) * 100 + '%';
  $('tdot').className = 'dotc ' + (it.white ? 'w' : 'b');
  $('tfind').textContent = t(it.white ? 'tr.findW' : 'tr.findB');
  $('tctx').textContent = t('tr.ctx', { opp: it.opp, m: Math.floor(it.ply / 2) + 1 });
  $('tfeed').hidden = true; $('t-next').hidden = true; $('t-show').hidden = false; $('tarrows').innerHTML = '';
  tDraw();
}
function tDraw(mark = {}) {
  const it = T.item, c = new Chess(it.fen), flip = tFlip(), bd = $('tboard'); bd.innerHTML = '';
  const rows = c.board();
  const targets = T.sel ? c.moves({ square: T.sel, verbose: true }).map((m) => m.to) : [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f, p = rows[rr][ff], sq = 'abcdefgh'[ff] + (8 - rr);
    const d = document.createElement('div'); d.className = (rr + ff) % 2 ? 'd' : 'l';
    if (sq === T.sel) d.classList.add('sel');
    d.dataset.sq = sq;
    if (targets.includes(sq)) d.classList.add('dot');
    if (mark.ok === sq) d.classList.add('okmv'); if (mark.bad === sq) d.classList.add('badmv');
    if (f === 0) d.insertAdjacentHTML('beforeend', `<span class="co r">${8 - rr}</span>`);
    if (r === 7) d.insertAdjacentHTML('beforeend', `<span class="co f">${'abcdefgh'[ff]}</span>`);
    if (p) { const im = document.createElement('img'); im.src = `pieces/${p.color}${p.type}.svg`; im.alt = ''; d.appendChild(im); }
    d.tabIndex = 0; d.setAttribute('role', 'button');
    d.setAttribute('aria-label', t('pc.label', { sq, piece: p ? `${t('pc.' + p.type)} ${t(p.color === 'w' ? 'pc.w' : 'pc.b2')}` : t('pc.empty') }));
    d.addEventListener('click', () => tClick(sq));
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); T.kb = true; tClick(sq); } });
    bd.appendChild(d);
  }
  if (T.kb && T.focus) { const el = bd.querySelector(`[data-sq="${T.focus}"]`); if (el) el.focus(); }
}
async function tClick(sq) {
  if (!T || T.done) return;
  T.focus = sq;
  const it = T.item, c = new Chess(it.fen), p = c.get(sq);
  const mine = it.white ? 'w' : 'b';
  if (T.sel && T.sel !== sq) {
    const mv = c.moves({ square: T.sel, verbose: true }).find((m) => m.to === sq);
    if (mv) { return tAnswer(mv.from + mv.to + (mv.promotion ? 'q' : '')); }
  }
  T.sel = p && p.color === mine ? sq : null;
  tDraw();
}
async function tAnswer(uci) {
  const it = T.item, ok = isCorrect(it, uci);
  T.done = true; T.sel = null;
  if (ok) T.ok++;
  tDraw(ok ? { ok: uci.slice(2, 4) } : { bad: uci.slice(2, 4) });
  const san = sanFor(it.fen, uci), flip = tFlip();
  const f = $('tfeed'); f.hidden = false; f.className = 'tfeed ' + (ok ? 'ok' : 'no'); f.setAttribute('role', 'status');
  f.innerHTML = ok ? `${icon('check', 16)} ${t('tr.ok')}<small>${esc(t('tr.okSub', { san, ev: it.ev }))}</small>`
    : `${icon('alert', 16)} ${t('tr.no')}<small>${esc(t('tr.noSub', { best: it.bestSan, ev: it.ev, played: it.playedSan, loss: Math.round(it.loss) }))}</small>`;
  if (!ok) { const b = it.good[0]; $('tarrows').innerHTML = arrow(b.slice(0, 2), b.slice(2, 4), 'var(--arrow-1)', flip, 0.2); }
  $('t-show').hidden = true; $('t-next').hidden = false;
  $('t-next').firstElementChild.textContent = T.i + 1 >= T.list.length ? t('tr.again') : t('tr.next');
  const upd = grade(it, ok);
  const all = ((await chrome.storage.local.get('tr:items'))['tr:items'] || []).map((x) => (x.id === upd.id && x.me === upd.me ? upd : x));
  await chrome.storage.local.set({ 'tr:items': all });
}
$('t-show').addEventListener('click', () => {
  if (!T || T.done) return;
  const it = T.item; T.done = true;
  const b = it.good[0]; $('tarrows').innerHTML = arrow(b.slice(0, 2), b.slice(2, 4), 'var(--arrow-1)', tFlip(), 0.2);
  const f = $('tfeed'); f.hidden = false; f.className = 'tfeed no';
  f.innerHTML = `${icon('info', 16)} ${esc(it.bestSan)}<small>${esc(t('tr.noSub', { best: it.bestSan, ev: it.ev, played: it.playedSan, loss: Math.round(it.loss) }))}</small>`;
  $('t-show').hidden = true; $('t-next').hidden = false;
  $('t-next').firstElementChild.textContent = T.i + 1 >= T.list.length ? t('tr.again') : t('tr.next');
  chrome.storage.local.get('tr:items').then(({ 'tr:items': a = [] }) => chrome.storage.local.set({ 'tr:items': a.map((x) => (x.id === it.id && x.me === it.me ? grade(it, false) : x)) }));
});
$('t-next').addEventListener('click', () => {
  if (T.i + 1 >= T.list.length) {
    $('train-play').hidden = true;
    const msg = t('tr.done', { ok: T.ok, n: T.list.length }); T = null;
    trainHome(msg); return;
  }
  T.i++; trainShow();
});

// Posizione finale di una linea (SAN) su una piccola scacchiera.
function miniBoard(line, flip) {
  const c = new Chess(); let last = null;
  for (const s of sansOfLine(line)) { try { last = c.move(s); } catch { break; } }
  const rows = c.board();
  let h = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f, p = rows[rr][ff], sq = 'abcdefgh'[ff] + (8 - rr);
    h += `<div class="${(rr + ff) % 2 ? 'd' : 'l'}${last && (sq === last.from || sq === last.to) ? ' hl' : ''}">${p ? `<img src="pieces/${p.color}${p.type}.svg" alt="">` : ''}</div>`;
  }
  return h;
}
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.classList && d.classList.contains('lineprev') && d.open) { const m = d.querySelector('.mini'); if (!m.firstChild) m.innerHTML = miniBoard(d.dataset.line, d.dataset.flip === '1'); }
}, true);

// ---------- Diagnostica ----------
$('btn-diag').addEventListener('click', async () => {
  $('diag-out').textContent = t('p.running'); $('btn-copy').disabled = true;
  $('diag-out').textContent = await runDiagnostics({ pageInfo, me: me() });
  $('btn-copy').disabled = false;
});
$('btn-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('diag-out').textContent); $('btn-copy').lastChild.textContent = t('p.copied'); setTimeout(() => ($('btn-copy').lastChild.textContent = t('h.copy')), 1500); } catch { /* ignora */ }
});
