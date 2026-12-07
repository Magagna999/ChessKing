import { Chess } from './lib/chess.js';
import { Engine } from './engine.js';
import { recentGames, gameIdOf, scout } from './chesscom.js';
import { runDiagnostics } from './diagnostics.js';
import { createAutoAnalyzer } from './watcher.js';
import { winPct, evalWhite as evalWhiteImpl, classify as classifyImpl, accuracy, annotatedPgn, TACTIC_TXT, refine } from './analysis.js';
import { timeUsed, sideStats, troubleLimit, fmtSecs } from './clock.js';
import { esc, icon, LOGO, timeChart, TC_ICON, avatar, ring, donut, wdlBar, scoreBar, evalChart, sparkArea, BADGE } from './ui.js';

const $ = (id) => document.getElementById(id);
const pct = (x) => Math.round(x * 100) + '%';
const date = (t) => (t ? new Date(t * 1000).toLocaleDateString('it-IT') : '–');
const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
const RES_IT = { win: 'vittoria', checkmated: 'matto subìto', resigned: 'abbandono', timeout: 'tempo scaduto', abandoned: 'partita abbandonata', agreed: 'patta concordata', repetition: 'ripetizione', stalemate: 'stallo', insufficient: 'materiale insufficiente', '50move': 'regola delle 50 mosse', timevsinsufficient: 'tempo vs materiale', kingofthehill: 're della collina', threecheck: 'tre scacchi' };
const outcomeOf = (r) => (r === 'win' ? 'w' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(r) ? 'd' : 'l');
const setStatus = (el, msg, err = false) => { el.textContent = msg || ''; el.classList.toggle('err', !!err); };

// ---------- Icone, logo, tab ----------
document.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon, 18); });
$('logo').innerHTML = LOGO;
function showTab(name) {
  document.querySelectorAll('.tab').forEach((x) => { const on = x.dataset.tab === name; x.classList.toggle('active', on); x.setAttribute('aria-selected', on); });
  $('tab-game').hidden = name !== 'game';
  $('tab-scout').hidden = name !== 'scout';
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

// ---------- Elenco partite ----------
let games = [], engine = null, run = 0, R = null;

async function loadList() {
  if (!me()) { setStatus($('game-status'), 'Inserisci prima il tuo username.'); return null; }
  setStatus($('game-status'), '');
  $('game-empty').hidden = true;
  $('game-list').innerHTML = '<div class="skel"></div>'.repeat(4);
  try { games = await recentGames(me(), { months: 2, max: 40 }); }
  catch (e) {
    $('game-list').innerHTML = ''; $('game-empty').hidden = false;
    setStatus($('game-status'), e.status === 403 || e.status === 429 ? 'chess.com ha rifiutato la richiesta (troppe richieste). Riprova tra qualche minuto.' : 'Errore: ' + e.message, true);
    return null;
  }
  setStatus($('game-status'), games.length ? '' : 'Nessuna partita trovata per questo utente.');
  const ul = $('game-list'); ul.innerHTML = '';
  $('game-empty').hidden = games.length > 0;
  games.slice(0, 15).forEach((g, i) => {
    const white = g.white.username.toLowerCase() === me().toLowerCase();
    const opp = white ? g.black : g.white, mine = white ? g.white : g.black;
    const o = outcomeOf(mine.result);
    const li = document.createElement('li');
    li.style.animationDelay = i * 25 + 'ms';
    li.innerHTML = `<span class="chip ${white ? 'w' : 'b'}"><img src="pieces/${white ? 'w' : 'b'}k.svg" width="22" height="22" alt="${white ? 'Bianco' : 'Nero'}"></span>
      <div class="mid"><b>${esc(opp.username)} <span class="ev">(${opp.rating})</span></b><span>${icon(TC_ICON[g.time_class] || 'clock', 12)} ${esc(g.time_class)} · ${date(g.end_time)} · ${esc(RES_IT[mine.result] || mine.result)}</span></div>
      <span class="res ${o}">${{ w: 'V', d: 'P', l: 'S' }[o]}</span>`;
    li.addEventListener('click', () => analyzeGame(g));
    ul.appendChild(li);
  });
  return games;
}
$('btn-refresh').addEventListener('click', loadList);

$('btn-current').addEventListener('click', async () => {
  const info = await pageInfo();
  if (!info || !info.gameId) { setStatus($('game-status'), 'Apri una pagina di partita su chess.com (…/game/live/ID).'); return; }
  const list = games.length ? games : await loadList();
  if (!list) return;
  const g = list.find((x) => gameIdOf(x) === info.gameId);
  if (!g) {
    setStatus($('game-status'), 'Partita non trovata tra quelle terminate (o ancora in corso). L\'analisi con motore è disattivata durante una partita in corso, per rispetto del fair play.');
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
  engine = new Engine();
  const chess = new Chess();
  try { chess.loadPgn(g.pgn); } catch (e) { setStatus($('game-status'), 'PGN non valido.', true); return; }
  const hist = chess.history({ verbose: true });
  const rep = new Chess();
  const fens = [rep.fen()], sans = [];
  for (const m of hist) { rep.move(m.san); fens.push(rep.fen()); sans.push(m.san); }
  const finalOver = rep.isGameOver(), finalMate = rep.isCheckmate();

  const white = g.white.username.toLowerCase() === me().toLowerCase();
  R = { g, fens, sans, hist, an: [], cur: 0, white };
  $('game-empty').hidden = true; $('game-list').hidden = true;
  $('review').hidden = false; setStatus($('game-status'), ''); $('btn-pgn').disabled = true;
  $('progress').classList.remove('done'); $('bar').style.width = '0%'; $('prog-label').textContent = 'Analisi in corso…';
  renderHead(); $('acc').innerHTML = ''; $('best').innerHTML = ''; $('mistakes').innerHTML = ''; $('brilliants').innerHTML = '';
  $('review').scrollIntoView({ block: 'start' });
  render();

  const movetime = +$('speed').value;
  const ckey = `an:${gameIdOf(g) || g.url}:${movetime}:v2`;
  const cached = (await chrome.storage.local.get(ckey))[ckey];
  R.finalMate = finalMate; R.finalTurn = rep.turn();
  if (cached && cached.length === fens.length) {
    R.an = cached;
    $('bar').style.width = '100%';
    $('progress').classList.add('done');
    summarize(); drawGraph(); render();
    return;
  }
  // Passaggio 1: tutta la partita a tempo ridotto
  for (let i = 0; i < fens.length; i++) {
    if (my !== run) return;
    const isLast = i === fens.length - 1;
    if (isLast && finalOver) { R.an[i] = null; }
    else R.an[i] = await engine.analyze(fens[i], movetime);
    $('bar').style.width = Math.round(((i + 1) / fens.length) * 70) + '%';
    $('prog-label').textContent = `Analisi ${i + 1}/${fens.length}`;
    if (i === R.cur || i % 4 === 0) { drawGraph(); showBest(); }
  }
  if (my !== run) return;
  summarize(); drawGraph(); render();           // risultati già consultabili
  // Passaggio 2: approfondimento delle sole posizioni critiche (errori, matti mancati, tattiche)
  const ms = Math.min(3000, Math.max(1200, movetime * 4));
  await refine(R, (fen, t) => engine.analyze(fen, t), { ms }, (k, t) => {
    $('bar').style.width = 70 + Math.round((k / t) * 30) + '%';
    $('prog-label').textContent = `Approfondimento ${k}/${t}`;
  }, () => my !== run);
  if (my !== run) return;
  saveCache(ckey, R.an);
  $('progress').classList.add('done');
  summarize(); drawGraph(); render();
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

$('btn-back').addEventListener('click', backToList);
$('btn-pgn').addEventListener('click', () => {
  if (!R || !R.cl) return;
  const txt = annotatedPgn(R, R.cl, R.g.pgn, (i, u) => sanOf(i, u));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/x-chess-pgn' }));
  a.download = `${R.g.white.username}_vs_${R.g.black.username}_${gameIdOf(R.g) || 'partita'}.pgn`;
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
  const t = R.time, r = e.currentTarget.getBoundingClientRect();
  goto(Math.min(t.used.length, Math.max(1, Math.ceil(((e.clientX - r.left) / r.width) * t.used.length))));
}

function renderTime() {
  const box = $('timecard');
  const t = R.time = timeUsed(R.g.pgn);
  if (!t) { box.innerHTML = ''; return; }
  const lim = troubleLimit(t.base);
  const flags = t.clocks.map((c) => c < lim);
  const col = (par, name, c) => {
    const s = sideStats(t, par, R.cl);
    if (!s) return '';
    const lp = s.longest.ply;
    return `<div class="tcol"><small><span class="dot ${c}"></span>${esc(name)}</small>
      ${kv('Media per mossa', fmtSecs(s.avgUsed))}
      <div class="kv"><span>Più lunga</span><b><a href="#" data-goto="${lp + 1}">${Math.floor(lp / 2) + 1}${lp % 2 ? '...' : '.'} ${esc(R.sans[lp] || '')} · ${fmtSecs(s.longest.secs)}</a></b></div>
      ${kv('Zeitnot', s.troubleMoves ? `${s.troubleMoves} mosse` : 'mai')}
      ${s.errorsInTrouble ? kv('Errori in zeitnot', s.errorsInTrouble) : ''}</div>`;
  };
  box.innerHTML = `<h3 class="sec">Uso del tempo</h3><div class="card tcard">${timeChart(t.used, flags, R.cur)}
    <div class="lgd"><span><i style="background:var(--text)"></i>Bianco</span><span><i style="background:var(--accent-2)"></i>Nero</span><span><i style="background:var(--c-blunder)"></i>Zeitnot (&lt; ${Math.round(lim)} s)</span></div>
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
    R.cl.forEach((c, i) => { if (c && i % 2 === par) { const t = CL_CLASS(c); if (k[t] !== undefined) k[t]++; } });
    const chip = (n, col, txt) => (n ? `<span class="chipc"><i style="background:var(--c-${col})"></i>${n} ${txt}</span>` : '');
    return chip(k.brill, 'brill', 'brill.') + chip(k.blunder, 'blunder', 'svista') + chip(k.mistake, 'mistake', 'errori') + chip(k.inacc, 'inacc', 'impr.') || '<span class="ev">Nessun errore</span>';
  };
  const box = (name, c, v, par) => `<div class="accbox">${ring(v, { size: 60 })}<div><small><span class="dot ${c}"></span>${esc(name)}</small><div class="chips">${counts(par)}</div></div></div>`;
  $('acc').innerHTML = box(R.g.white.username, 'w', ac.w, 0) + box(R.g.black.username, 'b', ac.b, 1);
  $('btn-pgn').disabled = false;
  renderTime();

  const br = R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && x.c.tactic && x.c.tactic.type === 'brilliant');
  $('brilliants').innerHTML = br.length ? '<h3 class="sec">Mosse brillanti</h3><div class="chips"></div>' : '';
  br.forEach(({ i }) => {
    const b = document.createElement('button'); b.className = 'btn';
    b.innerHTML = `<span class="tag t-brill">!!</span> ${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${esc(R.sans[i])}`;
    b.addEventListener('click', () => { R.cur = i + 1; render(); });
    $('brilliants').querySelector('.chips').appendChild(b);
  });

  const ul = $('mistakes'); ul.innerHTML = '';
  const bad = R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && (x.c.cls === 'blunder' || x.c.cls === 'mistake' || x.c.missedMate || (x.c.tactic && x.c.tactic.type !== 'brilliant')))
    .sort((a, b) => b.c.loss - a.c.loss).slice(0, 8);
  if (!bad.length) ul.innerHTML = '<li style="border-left-color:var(--c-best);cursor:default">Nessun errore grave: partita giocata molto bene.</li>';
  bad.forEach(({ c, i }) => {
    const li = document.createElement('li');
    li.className = c.cls === 'blunder' ? 'blunder' : c.tactic && c.cls !== 'mistake' ? 'tac' : '';
    li.innerHTML = `<div class="top"><b>${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${esc(R.sans[i])}</b><span class="tag t-${c.cls}">${c.label}</span>${c.missedMate ? '<span class="tag t-blunder">matto mancato</span>' : ''}${tacticTag(c)}<span class="loss">−${c.loss.toFixed(0)}%</span></div>
      <div class="sub">Migliore: <b>${esc(sanOf(i, R.an[i][0].pv[0]))}</b>${c.tactic ? ' · ' + esc(TACTIC_TXT[c.tactic.type](c.tactic)) : ''}</div>`;
    li.addEventListener('click', () => { R.cur = i; render(); });
    ul.appendChild(li);
  });
}

const tacticTag = (c) => (c && c.tactic ? `<span class="tag t-${c.tactic.type === 'brilliant' ? 'brill' : 'tac'}">${{ hang: 'pezzo in presa', missed: 'occasione mancata', brilliant: 'brillante' }[c.tactic.type]}</span>` : '');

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
      b.title = c ? `${c.label}${c.missedMate ? ' – matto mancato' : ''}${c.tactic ? ' – ' + TACTIC_TXT[c.tactic.type](c.tactic) : ''}` : '';
      b.addEventListener('click', () => { R.cur = i + 1; render(); });
      row.appendChild(b);
    });
    box.appendChild(row);
  }
  const on = box.querySelector('.mv.on');
  if (on) { const t = on.offsetTop - box.clientHeight / 2; box.scrollTop = Math.max(0, t); }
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
  if (a === undefined) { ol.innerHTML = '<li><span class="note ev" style="grid-column:1/4">Analisi in corso…</span></li>'; return; }
  if (a === null) { ol.innerHTML = '<li><span class="note ev" style="grid-column:1/4">La partita è terminata in questa posizione.</span></li>'; return; }
  const played = R.hist[i], uci = played ? played.from + played.to + (played.promotion || '') : null;
  a.forEach((l, k) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="rk">${k + 1}</span><span class="san">${esc(sanOf(i, l.pv[0]))}${l.pv[0] === uci ? ' <span class="tag t-best">giocata</span>' : ''}</span><span class="ev2 ${evCls(l, turn)}">${fmt(l, turn)}</span><span class="pv" title="${esc(pvSan(i, l.pv, 8))}">${esc(pvSan(i, l.pv))} · prof. ${l.depth}</span>`;
    ol.appendChild(li);
  });
  if (played && !a.some((l) => l.pv[0] === uci)) {
    const li = document.createElement('li'); li.innerHTML = `<span class="note">Mossa giocata: <b>${esc(R.sans[i])}</b></span>`; ol.appendChild(li);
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
  $('ply-label').textContent = i === 0 ? 'Posizione iniziale' : `${Math.ceil(i / 2)}${i % 2 ? '.' : '...'} ${R.sans[i - 1]}`;
  const evtxt = R.an[i] !== undefined ? (R.an[i] && R.an[i].length ? fmt(R.an[i][0], c.turn()) : '0.00') : '…';
  $('pos-info').innerHTML = (pcl ? `<span class="tag t-${CL_CLASS(pcl)}">${pcl.label}${pcl.isTop ? '' : ` −${pcl.loss.toFixed(0)}%`}</span>${tacticTag(pcl)}${pcl.missedMate ? '<span class="tag t-blunder">matto mancato</span>' : ''}` : '') +
    (() => { const v = R.an[i] !== undefined ? evalWhite(i) : null; return `<span class="evpill ${v !== null && v < 0 ? 'neg' : 'pos'}" title="Valutazione del motore (punto di vista del bianco)">${v === null ? '…' : Math.abs(v) >= 9000 ? '#' : (v > 0 ? '+' : '') + (v / 100).toFixed(2)}</span>`; })();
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
  if (!info) { setStatus($('scout-status'), 'Apri una pagina di chess.com.'); return; }
  const m = me().toLowerCase();
  const opp = info.profileUser || (info.players || []).find((p) => p.toLowerCase() !== m);
  if (opp) { $('opp').value = opp; setStatus($('scout-status'), 'Rilevato: ' + opp); }
  else setStatus($('scout-status'), 'Avversario non rilevato: scrivilo a mano.');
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
  } catch (e) { $('scout-out').innerHTML = ''; $('scout-empty').hidden = false; setStatus($('scout-status'), 'Errore: ' + e.message + ' (utente inesistente?)', true); }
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
    <div class="meta">${p.name ? `<span>${esc(p.name)}</span>` : ''}${country ? `<span>${esc(country)}</span>` : ''}<span>Iscritto ${date(p.joined)}</span><span>Online ${date(p.last_online)}</span>${p.followers != null ? `<span>${p.followers} follower</span>` : ''}${p.is_streamer ? '<span class="pill">streamer</span>' : ''}${p.status && !['basic', 'premium', 'mod', 'staff'].includes(p.status) ? `<span class="pill" style="background:var(--c-blunder);color:#fff">${esc(p.status)}</span>` : ''}</div></div></div></div>`;
  const rts = ['rapid', 'blitz', 'bullet', 'daily'].filter((k) => s['chess_' + k]).map((k) => {
    const x = s['chess_' + k], rec = x.record || {}, n = (rec.win || 0) + (rec.draw || 0) + (rec.loss || 0);
    return `<div class="rt"><div class="lab">${icon(TC_ICON[k], 14)}${TC_LABEL[k]}</div><div class="num">${x.last.rating}</div><small>max ${x.best ? x.best.rating : '–'} · ${n} partite</small>${wdlBar({ n, w: rec.win || 0, d: rec.draw || 0, l: rec.loss || 0 }, 6)}</div>`;
  }).join('');
  const ratings = rts ? `<div class="card"><h4>${icon('crown', 14)}Rating</h4><div class="rgrid">${rts}</div></div>` : '';
  const warn = r.warning ? `<div class="warnbox">${icon('alert', 18)}<span>${esc(r.warning)}</span></div>` : '';
  if (!r.sample) return warn + (r.warning ? '' : `<div class="warnbox">${icon('info', 18)}<span>Nessuna partita recente trovata.</span></div>`) + hero + ratings;

  const o = r.overall;
  const form = `<div class="form">${r.form.map((x) => `<span class="${x}">${{ w: 'V', d: 'P', l: 'S' }[x]}</span>`).join('')}</div>`;
  const overview = `<div class="card"><h4>${icon('chart', 14)}Ultime ${r.sample} partite</h4>
    <div class="overview">${donut(o, { size: 104, center: pct(o.pct) })}<div class="legend2">
      <div><i style="background:var(--c-best)"></i>Vittorie<b>${o.w}</b></div><div><i style="background:var(--c-draw)"></i>Patte<b>${o.d}</b></div><div><i style="background:var(--c-blunder)"></i>Sconfitte<b>${o.l}</b></div></div></div>
    <div class="tiles" style="margin:12px 0 0"><div class="tile"><b>${pct(r.asWhite.pct)}</b><span>col bianco · ${r.asWhite.n}</span>${wdlBar(r.asWhite, 5)}</div><div class="tile"><b>${pct(r.asBlack.pct)}</b><span>col nero · ${r.asBlack.n}</span>${wdlBar(r.asBlack, 5)}</div>
      <div class="tile"><b>${Math.round(r.avgPlies)}</b><span>mosse medie</span></div></div>
    <div class="kv" style="margin-top:8px"><span>Forma recente</span></div>${form}
    ${kv('Rating avversari rispetto a lui', (r.avgOppDiff > 0 ? '+' : '') + Math.round(r.avgOppDiff))}</div>`;

  const POS = /debole|punto debole|tempo|trappole|matto|nervos|tilt|abbandona|calo/i;
  const tips = `<div class="card"><h4>${icon('bulb', 14)}Riepilogo e consigli</h4><ul class="tips">${r.tips.map((t) => `<li class="${POS.test(t) ? 'pos' : ''}">${icon(POS.test(t) ? 'target' : 'info', 16)}<span>${esc(t)}</span></li>`).join('') || '<li>' + icon('info', 16) + '<span>Nessuna tendenza rilevante.</span></li>'}</ul></div>`;

  const tcRows = r.timeClasses.map((t) => `<div class="tcrow"><div class="t">${icon(TC_ICON[t.k] || 'clock', 15)}<span>${esc(TC_LABEL[t.k] || t.k)}</span><span class="ev">${t.n} partite · rating ${Math.round(t.avgMe)}</span><b>${pct(t.pct)}</b></div>${scoreBar(t.pct)}</div>`).join('');
  const tcCard = `<div class="card"><h4>${icon('clock', 14)}Ritmi di gioco</h4>${tcRows}</div>`;

  const ck = r.clock;
  const clockCard = ck ? `<div class="card"><h4>${icon('clock', 14)}Gestione del tempo</h4>${kv('Partite con orologio', ck.games)}${kv('Tempo medio per mossa', fmtSecs(ck.avgUsed))}${kv('Mosse in meno di 2 s', pct(ck.quickShare))}${kv('Partite in zeitnot', pct(ck.troubleShare))}${kv('Orologio minimo (media)', pct(ck.avgMinClockPct) + ' del tempo')}</div>` : '';
  const tr = r.ratingTrend;
  const trend = tr ? `<div class="card"><h4>${icon('trend', 14)}Rating · ${esc(TC_LABEL[tr.tc] || tr.tc)}</h4>${sparkArea(tr.pts.map((x) => x[1]), { id: 'rt' })}
    ${kv('Inizio → fine', `${tr.first} → ${tr.last} (${tr.delta > 0 ? '+' : ''}${tr.delta})`)}${kv('Minimo / massimo', `${tr.min} / ${tr.max}`)}</div>` : '';

  const h = r.h2h;
  const h2h = h ? `<div class="card h2h"><h4>${icon('swords', 14)}Scontri diretti con te</h4>${h.n
    ? kv('Nel campione', `${h.n} partite · lui ${h.scouted.w}V ${h.scouted.d}P ${h.scouted.l}S`) + h.games.map((g) => `<a href="${esc(g.url)}" target="_blank" rel="noopener"><span class="rd" style="background:var(--c-${{ w: 'best', d: 'draw', l: 'blunder' }[g.o]})"></span>${g.white ? 'Lui col bianco' : 'Lui col nero'} · ${esc(g.tc)} · ${date(g.t)}<span style="margin-left:auto">${icon('link', 14)}</span></a>`).join('')
    : '<span class="ev">Nessuna partita contro di te nel campione recente.</span>'}</div>` : '';

  const opens = (l) => l.length ? l.map((x) => `<div class="orow"><div class="t"><b>${esc(x.name)}</b><span class="ev">${x.n}× · ${pct(x.pct)}</span></div>${scoreBar(x.pct)}</div>`).join('') : '<span class="ev">dati insufficienti</span>';
  const openCards = `<details class="card" open><summary>${icon('book', 14)}Aperture col bianco</summary>${opens(r.openingsWhite)}</details>
    <details class="card" open><summary>${icon('book', 14)}Aperture col nero</summary>${opens(r.openingsBlack)}</details>`;

  const rp = r.repertoire || { whiteFirst: [], linesWhite: [], linesBlack: [], blackVs: {} };
  const row = (e, label) => `<div class="line"><code>${esc(label)}</code><span class="ev">${e.n}× · ${pct(e.share)} · ${pct(e.pct)} pt</span></div>`;
  const rep = (rp.whiteFirst.length || Object.keys(rp.blackVs).length) ? `
    <details class="card"><summary>${icon('crown', 14)}Repertorio – prima mossa col bianco</summary>${rp.whiteFirst.map((e) => row(e, '1.' + e.key)).join('')}</details>
    ${Object.entries(rp.blackVs).map(([f, arr]) => `<details class="card"><summary>${icon('crown', 14)}Col nero contro 1.${esc(f)}</summary>${arr.map((e) => row(e, '1...' + e.key)).join('')}</details>`).join('')}
    <details class="card"><summary>${icon('crown', 14)}Linee più giocate (bianco)</summary>${rp.linesWhite.map((e) => row(e, e.key)).join('') || '<span class="ev">dati insufficienti</span>'}</details>
    <details class="card"><summary>${icon('crown', 14)}Linee più giocate (nero)</summary>${rp.linesBlack.map((e) => row(e, e.key)).join('') || '<span class="ev">dati insufficienti</span>'}</details>` : '';

  const stackOf = (obj) => {
    const ent = Object.entries(obj).sort((a, b) => b[1] - a[1]), tot = ent.reduce((x, y) => x + y[1], 0) || 1;
    return ent.length ? `<div class="stack">${ent.map(([k, v], i) => `<i style="width:${v / tot * 100}%;background:${PALETTE[i % PALETTE.length]}" title="${esc(RES_IT[k] || k)}"></i>`).join('')}</div><div class="chips">${ent.map(([k, v], i) => `<span class="chipc"><i style="background:${PALETTE[i % PALETTE.length]}"></i>${esc(RES_IT[k] || k)} ${v}</span>`).join('')}</div>` : '<span class="ev">–</span>';
  };
  const how = `<div class="card"><h4>${icon('swords', 14)}Come vince e come perde</h4><div class="kv"><span>Vince per</span></div>${stackOf(r.winHow)}<div class="kv" style="margin-top:10px"><span>Perde per</span></div>${stackOf(r.lossHow)}</div>`;

  return warn + hero + ratings + overview + tips + tcCard + clockCard + trend + h2h + openCards + rep + how;
}

// ---------- Diagnostica ----------
$('btn-diag').addEventListener('click', async () => {
  $('diag-out').textContent = 'In corso…'; $('btn-copy').disabled = true;
  $('diag-out').textContent = await runDiagnostics({ pageInfo, me: me() });
  $('btn-copy').disabled = false;
});
$('btn-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('diag-out').textContent); $('btn-copy').lastChild.textContent = 'Copiato'; setTimeout(() => ($('btn-copy').lastChild.textContent = 'Copia'), 1500); } catch { /* ignora */ }
});
