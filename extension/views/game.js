import { $, S, arrow, errText, clickable, pieceImg, uciMove, date, kv, me, outcomeOf, pageInfo, resName, setStatus, useFull } from './shared.js';
import { BADGE, TC_ICON, avatar, esc, evalChart, icon, ring, timeChart } from '../ui.js';
import { Chess } from '../lib/chess.js';
import { Engine } from '../engine.js';
import { TACTIC_TXT, accuracy, annotatedPgn, classify as classifyImpl, evalWhite as evalWhiteImpl, refine, winPct } from '../analysis.js';
import { fmtSecs, sideStats, timeUsed, troubleLimit } from '../clock.js';
import { gameIdOf, recentGames } from '../chesscom.js';
import { getLang, t } from '../i18n.js';
import { logErr } from '../errlog.js';
import { recordProgress } from './progress.js';
import { renderShareBlob, shareData } from '../share.js';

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
  setStatus($('game-status'), S.games.length ? '' : t('p.noGames'));
  const ul = $('game-list'); ul.innerHTML = '';
  $('game-empty').hidden = S.games.length > 0;
  S.games.slice(0, 15).forEach((g, i) => {
    const white = g.white.username.toLowerCase() === me().toLowerCase();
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
  return S.games;
}
$('btn-refresh').addEventListener('click', loadList);

$('btn-current').addEventListener('click', async () => {
  const info = await pageInfo();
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

const evalWhite = (i) => evalWhiteImpl(S.R, i);
const classify = (i) => classifyImpl(S.R, i);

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

  const white = g.white.username.toLowerCase() === me().toLowerCase();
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
const updateDeep = () => { $('btn-deep').disabled = !S.R || !S.engine || !$('progress').classList.contains('done') || !S.R.an[S.R.cur] || !!(S.R.deep && S.R.deep[S.R.cur]); };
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

// ---------- Intestazione partita e striscioline giocatori ----------
function renderHead() {
  const g = S.R.g, w = g.white, b = g.black;
  const res = w.result === 'win' ? '1–0' : b.result === 'win' ? '0–1' : '½–½';
  const pl = (p, c) => `<div class="pl">${avatar(p.username, 40)}<b>${esc(p.username)}</b><small><span class="dot ${c}"></span>${p.rating}</small></div>`;
  const mn = me().toLowerCase(), mine = [w, b].find((p) => p.username.toLowerCase() === mn);
  const oc = mine ? outcomeOf(mine.result) : null;
  const banner = oc === 'w' || oc === 'l'
    ? `<div class="mood ${oc}"><img src="mascots/${oc === 'w' ? 'victory' : 'defeat'}-s.jpg" alt="" width="64" height="64"><div><b>${t(oc === 'w' ? 'p.won' : 'p.lost')}</b><span>${t(oc === 'w' ? 'p.wonS' : 'p.lostS')}</span></div></div>` : '';
  $('review-head').innerHTML = `${banner}${pl(w, 'w')}<div class="pl"><span class="vs">${res}</span><small>${icon(TC_ICON[g.time_class] || 'clock', 12)} ${esc(g.time_class)}</small></div>${pl(b, 'b')}`;
  const strip = (p, c) => `<span class="dot ${c}"></span>${esc(p.username)} <small>${p.rating}</small>`;
  $('strip-top').innerHTML = S.R.white ? strip(b, 'b') : strip(w, 'w');
  $('strip-bot').innerHTML = S.R.white ? strip(w, 'w') : strip(b, 'b');
}

function timeClick(e) {
  const tm = S.R.time, r = e.currentTarget.getBoundingClientRect();
  goto(Math.min(tm.used.length, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * tm.used.length))));
}

function renderTime() {
  const box = $('timecard');
  const tm = S.R.time = timeUsed(S.R.g.pgn);
  if (!tm) { box.innerHTML = ''; return; }
  const lim = troubleLimit(tm.base);
  const flags = tm.clocks.map((c) => c < lim);
  const col = (par, name, c) => {
    const s = sideStats(tm, par, S.R.cl);
    if (!s) return '';
    const lp = s.longest.ply;
    return `<div class="tcol"><small><span class="dot ${c}"></span>${esc(name)}</small>
      ${kv(t('p.avgMove'), fmtSecs(s.avgUsed))}
      <div class="kv"><span>${t('p.longest')}</span><b><a href="#" data-goto="${lp + 1}">${Math.floor(lp / 2) + 1}${lp % 2 ? '...' : '.'} ${esc(S.R.sans[lp] || '')} · ${fmtSecs(s.longest.secs)}</a></b></div>
      ${kv(t('p.zeit'), s.troubleMoves ? t('p.nMoves', { n: s.troubleMoves }) : t('p.never'))}
      ${s.errorsInTrouble ? kv(t('p.errZeit'), s.errorsInTrouble) : ''}</div>`;
  };
  box.innerHTML = `<h3 class="sec">${t('p.timeUse')}</h3><div class="card tcard">${timeChart(tm.used, flags, S.R.cur)}
    <div class="lgd"><span><i style="background:var(--text)"></i>${t('p.white')}</span><span><i style="background:var(--accent-2)"></i>${t('p.black')}</span><span><i style="background:var(--c-blunder)"></i>${t('p.zeitLt', { s: Math.round(lim) })}</span></div>
    <div class="tcols">${col(0, S.R.g.white.username, 'w')}${col(1, S.R.g.black.username, 'b')}</div></div>`;
  box.querySelector('svg').addEventListener('click', timeClick);
  box.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); goto(+a.dataset.goto); }));
}

const CL_CLASS = (c) => (c.tactic && c.tactic.type === 'brilliant' ? 'brill' : c.cls);

function summarize() {
  S.R.cl = S.R.hist.map((_, i) => classify(i));
  const ac = accuracy(S.R, S.R.cl);
  const counts = (par) => {
    const k = { brill: 0, blunder: 0, mistake: 0, inacc: 0 };
    S.R.cl.forEach((c, i) => { if (c && i % 2 === par) { const kc = CL_CLASS(c); if (k[kc] !== undefined) k[kc]++; } });
    const chip = (n, col, txt) => (n ? `<span class="chipc"><i style="background:var(--c-${col})"></i>${n} ${txt}</span>` : '');
    return chip(k.brill, 'brill', t('p.brillShort')) + chip(k.blunder, 'blunder', t('p.blunderShort')) + chip(k.mistake, 'mistake', t('p.mistakeShort')) + chip(k.inacc, 'inacc', t('p.inaccShort')) || '<span class="ev">' + t('p.noErr') + '</span>';
  };
  const box = (name, c, v, par) => `<div class="accbox">${ring(v, { size: 60 })}<div><small><span class="dot ${c}"></span>${esc(name)}</small><div class="chips">${counts(par)}</div></div></div>`;
  $('acc').innerHTML = box(S.R.g.white.username, 'w', ac.w, 0) + box(S.R.g.black.username, 'b', ac.b, 1);
  $('btn-pgn').disabled = false; $('btn-share').disabled = false; $('btn-lichess').disabled = false;
  renderTime();

  const br = S.R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && x.c.tactic && x.c.tactic.type === 'brilliant');
  $('brilliants').innerHTML = br.length ? '<h3 class="sec">' + t('p.brillTitle') + '</h3><div class="chips"></div>' : '';
  br.forEach(({ i }) => {
    const b = document.createElement('button'); b.className = 'btn';
    b.innerHTML = `<span class="tag t-brill">!!</span> ${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${esc(S.R.sans[i])}`;
    b.addEventListener('click', () => { S.R.cur = i + 1; render(); });
    $('brilliants').querySelector('.chips').appendChild(b);
  });

  const ul = $('mistakes'); ul.innerHTML = '';
  const bad = S.R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && (x.c.cls === 'blunder' || x.c.cls === 'mistake' || x.c.missedMate || (x.c.tactic && x.c.tactic.type !== 'brilliant')))
    .sort((a, b) => b.c.loss - a.c.loss).slice(0, 8);
  if (!bad.length) ul.innerHTML = '<li style="border-left-color:var(--c-best);cursor:default">' + t('p.noSerious') + '</li>';
  bad.forEach(({ c, i }) => {
    const li = document.createElement('li');
    li.className = c.cls === 'blunder' ? 'blunder' : c.tactic && c.cls !== 'mistake' ? 'tac' : '';
    li.innerHTML = `<div class="top"><b>${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${esc(S.R.sans[i])}</b><span class="tag t-${c.cls}">${c.label}</span>${c.missedMate ? '<span class="tag t-blunder">' + t('p.missedMate') + '</span>' : ''}${tacticTag(c)}<span class="loss">−${c.loss.toFixed(0)}%</span></div>
      <div class="sub">${t('p.bestLbl')} <b>${esc(sanOf(i, S.R.an[i][0].pv[0]))}</b>${c.tactic ? ' · ' + esc(TACTIC_TXT[c.tactic.type](c.tactic)) : ''}</div>`;
    clickable(li, () => { S.R.cur = i; render(); });
    ul.appendChild(li);
  });
}

const tacticTag = (c) => (c && c.tactic ? `<span class="tag t-${c.tactic.type === 'brilliant' ? 'brill' : 'tac'}">${t({ hang: 'p.tHang', missed: 'p.tMissed', brilliant: 'p.tBrill' }[c.tactic.type])}</span>` : '');

function renderMoves() {
  const box = $('moves'); box.innerHTML = '';
  for (let k = 0; k < S.R.sans.length; k += 2) {
    const row = document.createElement('div'); row.className = 'mrow';
    row.innerHTML = `<span class="mn">${k / 2 + 1}.</span>`;
    [k, k + 1].forEach((i) => {
      if (i >= S.R.sans.length) { row.appendChild(document.createElement('span')); return; }
      const c = S.R.cl ? S.R.cl[i] : null;
      const b = document.createElement('button');
      b.className = 'mv' + (c ? ' c-' + CL_CLASS(c) : '') + (S.R.cur === i + 1 ? ' on' : '');
      const flag = c && (c.missedMate || (c.tactic && c.tactic.type !== 'brilliant')) ? '<span class="x">⚠</span>' : '';
      b.innerHTML = `<i></i>${esc(S.R.sans[i])}${c && c.tactic && c.tactic.type === 'brilliant' ? ' !!' : ''}${flag}`;
      b.title = c ? `${c.label}${c.missedMate ? t('p.dashMate') : ''}${c.tactic ? ' – ' + TACTIC_TXT[c.tactic.type](c.tactic) : ''}` : '';
      b.addEventListener('click', () => { S.R.cur = i + 1; render(); });
      row.appendChild(b);
    });
    box.appendChild(row);
  }
  const on = box.querySelector('.mv.on');
  if (on) { box.scrollTop = Math.max(0, on.offsetTop - box.clientHeight / 2); }
}

function sanOf(i, uci, pvIdx = 0, pv) {
  try {
    const c = new Chess(S.R.fens[i]);
    const seq = pv ? pv.slice(0, pvIdx + 1) : [uci];
    let last = '';
    for (const u of seq) last = c.move(uciMove(u)).san;
    return last;
  } catch { return uci; }
}
function pvSan(i, pv, n = 6) {
  try {
    const c = new Chess(S.R.fens[i]); const out = [];
    for (const u of pv.slice(0, n)) {
      const num = c.moveNumber(), t = c.turn();
      const san = c.move(uciMove(u)).san;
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

// Barra compatta (visibile quando la scacchiera è fuori schermo): mossa corrente, migliore e valutazione.
function updatePeek() {
  const a = S.R && ((S.R.deep && S.R.deep[S.R.cur]) || S.R.an[S.R.cur]);
  if (!a || !a[0]) { $('peek-best').textContent = ''; $('peek-ev').textContent = ''; return; }
  const turn = S.R.fens[S.R.cur].split(' ')[1];
  $('peek-ply').textContent = $('ply-label').textContent;
  $('peek-best').textContent = `${t('p.bestLbl')} ${sanOf(S.R.cur, a[0].pv[0])}`;
  $('peek-ev').textContent = fmt(a[0], turn); $('peek-ev').className = evCls(a[0], turn);
}
function showBest() {
  if (!S.R) return;
  updatePeek();
  const i = S.R.cur, a = (S.R.deep && S.R.deep[i]) || S.R.an[i], ol = $('best'); ol.innerHTML = '';
  const turn = S.R.fens[i].split(' ')[1];
  if (a === undefined) { ol.innerHTML = '<li><span class="note ev" style="grid-column:1/4">' + t('p.running') + '</span></li>'; return; }
  if (a === null) { ol.innerHTML = '<li><span class="note ev" style="grid-column:1/4">' + t('p.gameEnd') + '</span></li>'; return; }
  const played = S.R.hist[i], uci = played ? played.from + played.to + (played.promotion || '') : null;
  a.forEach((l, k) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="rk">${k + 1}</span><span class="san">${esc(sanOf(i, l.pv[0]))}${l.pv[0] === uci ? ' <span class="tag t-best">' + t('p.played') + '</span>' : ''}</span><span class="ev2 ${evCls(l, turn)}">${fmt(l, turn)}</span><span class="pv" title="${esc(pvSan(i, l.pv, 8))}">${esc(pvSan(i, l.pv))} · ${t('p.depth', { d: l.depth })}</span>`;
    ol.appendChild(li);
  });
  if (S.R.deep && S.R.deep[i]) { const li = document.createElement('li'); li.innerHTML = `<span class="note ev" style="grid-column:1/4">${t('p.deepDone', { d: a[0].depth || '?' })}</span>`; ol.appendChild(li); }
  if (played && !a.some((l) => l.pv[0] === uci)) {
    const li = document.createElement('li'); li.innerHTML = `<span class="note">${t('p.playedMove')} <b>${esc(S.R.sans[i])}</b></span>`; ol.appendChild(li);
  }
}

// ---------- Scacchiera ----------
const ARROW_COLORS = ['var(--arrow-1)', 'var(--arrow-2)', 'var(--arrow-3)'];

let prevCur = null, prevGame = null;
// Scorrimento morbido del pezzo mosso quando si avanza o si torna indietro di una mossa.
function slidePiece(bd, mv, back, flip) {
  if (!mv || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pos = (sq) => { const f = 'abcdefgh'.indexOf(sq[0]), rr = 8 - +sq[1]; return [flip ? 7 - f : f, flip ? 7 - rr : rr]; };
  const [fx, fy] = pos(back ? mv.to : mv.from), [tx, ty] = pos(back ? mv.from : mv.to);
  const img = bd.children[ty * 8 + tx] && bd.children[ty * 8 + tx].querySelector('img');
  if (!img || !img.animate) return;
  img.style.zIndex = 5;
  img.animate([{ transform: `translate(${(fx - tx) * 100}%, ${(fy - ty) * 100}%)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' })
    .addEventListener('finish', () => { img.style.zIndex = ''; });
}

function render() {
  if (!S.R) return;
  const i = S.R.cur, c = new Chess(S.R.fens[i]);
  const bd = $('board'); bd.innerHTML = '';
  const last = i > 0 ? S.R.hist[i - 1] : null;
  const pcl = S.R.cl && i > 0 ? S.R.cl[i - 1] : null;
  const flip = !S.R.white;
  const rows = c.board();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f;
    const p = rows[rr][ff], sq = 'abcdefgh'[ff] + (8 - rr);
    const d = document.createElement('div');
    d.className = (rr + ff) % 2 ? 'd' : 'l';
    if (last && (sq === last.from || sq === last.to)) d.classList.add('hl');
    if (f === 0) d.insertAdjacentHTML('beforeend', `<span class="co r">${8 - rr}</span>`);
    if (r === 7) d.insertAdjacentHTML('beforeend', `<span class="co f">${'abcdefgh'[ff]}</span>`);
    if (p) d.appendChild(pieceImg(p));
    if (last && sq === last.to && pcl) {
      const key = pcl.tactic && pcl.tactic.type === 'brilliant' ? 'brill' : pcl.isTop ? 'best' : pcl.cls;
      const bdg = BADGE[key];
      if (bdg && key !== 'good') d.insertAdjacentHTML('beforeend', `<span class="badge" style="background:var(--c-${bdg[1]})">${bdg[0]}</span>`);
    }
    bd.appendChild(d);
  }
  // frecce: 3 migliori + giocata se è un errore
  let svg = '';
  const a = S.R.an[i];
  const cl = S.R.cl && i < S.R.hist.length ? S.R.cl[i] : null;
  if (a && a.length) {
    a.slice().reverse().forEach((l, k) => { const idx = a.length - 1 - k; svg += arrow(l.pv[0].slice(0, 2), l.pv[0].slice(2, 4), ARROW_COLORS[idx], flip, idx === 0 ? 0.24 : 0.18); });
    if (cl && (cl.cls === 'mistake' || cl.cls === 'blunder' || cl.cls === 'inacc')) { const m = S.R.hist[i]; svg += arrow(m.from, m.to, 'var(--c-blunder)', flip, 0.15); }
  }
  $('arrows').innerHTML = svg;
  if (prevGame === S.R && prevCur !== null) {
    if (i === prevCur + 1) slidePiece(bd, S.R.hist[i - 1], false, flip);
    else if (i === prevCur - 1) slidePiece(bd, S.R.hist[i], true, flip);
  }
  prevGame = S.R; prevCur = i;
  // barra valutazione
  const ew = S.R.an[i] !== undefined ? evalWhite(i) : 0;
  const wp = winPct(ew);
  $('evalfill').style.height = (flip ? 100 - wp : wp) + '%';
  $('evalfill').style.background = flip ? '#222' : '#f0f0ea';
  $('evalbar').style.background = flip ? '#f0f0ea' : '#222';
  $('evalfill').style.top = flip ? '0' : '';
  $('evalfill').style.bottom = flip ? '' : '0';
  $('evaltxt').textContent = Math.abs(ew) >= 9000 ? '#' : (ew / 100).toFixed(1);
  $('ply-label').textContent = i === 0 ? t('p.start') : `${Math.ceil(i / 2)}${i % 2 ? '.' : '...'} ${S.R.sans[i - 1]}`;
  $('pos-info').innerHTML = (pcl ? `<span class="tag t-${CL_CLASS(pcl)}">${pcl.label}${pcl.isTop ? '' : ` −${pcl.loss.toFixed(0)}%`}</span>${tacticTag(pcl)}${pcl.missedMate ? '<span class="tag t-blunder">' + t('p.missedMate') + '</span>' : ''}` : '') +
    (() => { const v = S.R.an[i] !== undefined ? evalWhite(i) : null; return `<span class="evpill ${v !== null && v < 0 ? 'neg' : 'pos'}" title="${t('p.evTitle')}">${v === null ? '…' : Math.abs(v) >= 9000 ? '#' : (v > 0 ? '+' : '') + (v / 100).toFixed(2)}</span>`; })();
  if (S.R.cl) renderMoves();
  showBest(); updateDeep();
  drawGraph();
  if (S.R.time) { const old = $('timecard').querySelector('svg'); if (old) old.outerHTML = timeChart(S.R.time.used, S.R.time.clocks.map((c) => c < troubleLimit(S.R.time.base)), S.R.cur), $('timecard').querySelector('svg').addEventListener('click', timeClick); }
}
const goto = (n) => { if (S.R) { S.R.cur = Math.max(0, Math.min(S.R.fens.length - 1, n)); render(); } };
$('prev').addEventListener('click', () => goto(S.R.cur - 1));
$('next').addEventListener('click', () => goto(S.R.cur + 1));
$('first').addEventListener('click', () => goto(0));
$('last').addEventListener('click', () => goto(S.R.fens.length - 1));
document.addEventListener('keydown', (e) => {
  if (!S.R || $('review').hidden || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') goto(S.R.cur - 1); else if (e.key === 'ArrowRight') goto(S.R.cur + 1);
  else if (e.key === 'Home') goto(0); else if (e.key === 'End') goto(S.R.fens.length - 1);
});

function drawGraph() {
  if (!S.R) return;
  const vals = [];
  for (let i = 0; i < S.R.fens.length; i++) vals.push(S.R.an[i] !== undefined ? winPct(evalWhite(i)) : 50);
  const marks = [];
  if (S.R.cl) S.R.cl.forEach((c, i) => { if (c) { const t = CL_CLASS(c); if (t === 'blunder' || t === 'mistake' || t === 'brill') marks.push({ i: i + 1, cls: t }); } });
  $('graph').innerHTML = evalChart(vals, S.R.cur, marks);
}
$('graph').addEventListener('click', (e) => {
  if (!S.R) return;
  const r = $('graph').getBoundingClientRect();
  goto(Math.round(((e.clientX - r.left) / r.width) * (S.R.fens.length - 1)));
});


// La barra compatta compare solo quando la scacchiera esce dalla vista; un clic riporta alla scacchiera.
new IntersectionObserver(([e]) => { $('peek').hidden = e.isIntersecting || $('review').hidden; }, { threshold: 0.1 }).observe(document.querySelector('.boardcard'));
$('peek').addEventListener('click', () => document.querySelector('.boardcard').scrollIntoView({ block: 'start', behavior: 'smooth' }));
