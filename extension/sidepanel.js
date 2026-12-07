import { Chess } from './lib/chess.js';
import { Engine } from './engine.js';
import { recentGames, gameIdOf, scout } from './chesscom.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => Math.round(x * 100) + '%';

// ---------- Tab & impostazioni ----------
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  $('tab-game').hidden = b.dataset.tab !== 'game';
  $('tab-scout').hidden = b.dataset.tab !== 'scout';
}));
chrome.storage.local.get('me').then(({ me }) => { if (me) $('me').value = me; });
$('me').addEventListener('change', () => chrome.storage.local.set({ me: $('me').value.trim() }));

async function pageInfo() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https:\/\/www\.chess\.com\//.test(tab.url || '')) return null;
  try { return await chrome.tabs.sendMessage(tab.id, { type: 'getPageInfo' }); } catch { return { url: tab.url, players: [] }; }
}
const me = () => $('me').value.trim();

// ---------- Analisi partita ----------
let games = [], engine = null, run = 0, R = null;

async function loadList() {
  if (!me()) { $('game-status').textContent = 'Inserisci prima il tuo username.'; return null; }
  $('game-status').textContent = 'Carico le tue partite terminate…';
  try { games = await recentGames(me(), { months: 2, max: 40 }); } catch (e) { $('game-status').textContent = e.status === 403 || e.status === 429 ? 'chess.com ha rifiutato la richiesta (troppe richieste). Riprova tra qualche minuto.' : 'Errore: ' + e.message; return null; }
  $('game-status').textContent = games.length ? '' : 'Nessuna partita trovata.';
  const ul = $('game-list'); ul.innerHTML = '';
  games.slice(0, 15).forEach((g, i) => {
    const white = g.white.username.toLowerCase() === me().toLowerCase();
    const opp = white ? g.black : g.white, mine = white ? g.white : g.black;
    const li = document.createElement('li');
    li.innerHTML = `${white ? '⬜' : '⬛'} vs <b>${esc(opp.username)}</b> (${opp.rating}) · ${esc(g.time_class)} · ${esc(mine.result)}`;
    li.addEventListener('click', () => analyzeGame(g));
    ul.appendChild(li);
  });
  return games;
}
$('btn-refresh').addEventListener('click', loadList);

$('btn-current').addEventListener('click', async () => {
  const info = await pageInfo();
  if (!info || !info.gameId) { $('game-status').textContent = 'Apri una pagina di partita su chess.com (…/game/live/ID).'; return; }
  const list = games.length ? games : await loadList();
  if (!list) return;
  const g = list.find((x) => gameIdOf(x) === info.gameId);
  if (!g) {
    $('game-status').textContent = 'Partita non trovata tra quelle terminate (o ancora in corso). ' +
      'L\'analisi con motore è disattivata durante una partita in corso, per rispetto del fair play.';
    return;
  }
  analyzeGame(g);
});

const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

async function analyzeGame(g) {
  const my = ++run;
  if (engine) engine.destroy();
  engine = new Engine();
  const chess = new Chess();
  try { chess.loadPgn(g.pgn); } catch (e) { $('game-status').textContent = 'PGN non valido.'; return; }
  const hist = chess.history({ verbose: true });
  const rep = new Chess();
  const fens = [rep.fen()], sans = [];
  for (const m of hist) { rep.move(m.san); fens.push(rep.fen()); sans.push(m.san); }
  const finalOver = rep.isGameOver(), finalMate = rep.isCheckmate();

  const white = g.white.username.toLowerCase() === me().toLowerCase();
  R = { g, fens, sans, hist, an: [], cur: 0, white };
  $('review').hidden = false; $('game-status').textContent = '';
  $('review-head').innerHTML = `<b>${esc(g.white.username)}</b> (${g.white.rating}) vs <b>${esc(g.black.username)}</b> (${g.black.rating}) · ${esc(g.time_class)}`;
  $('acc').textContent = ''; $('best').innerHTML = ''; $('mistakes').innerHTML = '';
  render();

  for (let i = 0; i < fens.length; i++) {
    if (my !== run) return;
    const isLast = i === fens.length - 1;
    if (isLast && finalOver) { R.an[i] = null; }
    else R.an[i] = await engine.analyze(fens[i], 450);
    $('bar').style.width = Math.round(((i + 1) / fens.length) * 100) + '%';
    if (i === R.cur || i % 4 === 0) { drawGraph(); showBest(); }
  }
  if (my !== run) return;
  R.finalMate = finalMate; R.finalTurn = rep.turn();
  summarize(); drawGraph(); showBest();
}

// cp dal punto di vista del bianco per la posizione i
function evalWhite(i) {
  const a = R.an[i];
  const turn = R.fens[i].split(' ')[1];
  if (!a) { // posizione terminale
    if (i === R.fens.length - 1 && R.finalMate) return turn === 'w' ? -10000 : 10000;
    return 0;
  }
  if (!a.length) return 0;
  return turn === 'w' ? a[0].cp : -a[0].cp;
}

const CLS = [[2, 'best', 'Ottima'], [5, 'good', 'Buona'], [10, 'inacc', 'Imprecisione'], [20, 'mistake', 'Errore'], [101, 'blunder', 'Svista']];
function classify(i) { // mossa i (da fens[i] a fens[i+1])
  const a = R.an[i], b = R.an[i + 1];
  if (!a || !a.length || b === undefined) return null;
  const turn = R.fens[i].split(' ')[1];
  const sign = turn === 'w' ? 1 : -1;
  const before = winPct(a[0].cp);
  const after = winPct(sign * evalWhite(i + 1));
  const loss = Math.max(0, before - after);
  const played = R.hist[i];
  const uci = played.from + played.to + (played.promotion || '');
  const isTop = a[0].pv[0] === uci;
  const c = isTop ? CLS[0] : CLS.find((x) => loss <= x[0]);
  return { loss, acc: Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)), cls: c[1], label: isTop ? 'Migliore' : c[2], isTop };
}

function summarize() {
  const mine = { w: [], b: [] };
  R.cl = R.hist.map((_, i) => classify(i));
  R.cl.forEach((c, i) => { if (c) mine[i % 2 === 0 ? 'w' : 'b'].push(c.acc); });
  const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : '–');
  $('acc').innerHTML = `Precisione: ⬜ <b>${avg(mine.w)}%</b> · ⬛ <b>${avg(mine.b)}%</b>`;
  const ul = $('mistakes'); ul.innerHTML = '';
  R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && (x.c.cls === 'blunder' || x.c.cls === 'mistake'))
    .sort((a, b) => b.c.loss - a.c.loss).slice(0, 8).forEach(({ c, i }) => {
      const li = document.createElement('li');
      li.innerHTML = `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} <b>${esc(R.sans[i])}</b> <span class="tag t-${c.cls}">${c.label}</span> −${c.loss.toFixed(0)}% · migliore: <b>${esc(sanOf(i, R.an[i][0].pv[0]))}</b>`;
      li.addEventListener('click', () => { R.cur = i; render(); });
      ul.appendChild(li);
    });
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
function pvSan(i, pv, n = 5) {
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

function showBest() {
  if (!R) return;
  const i = R.cur, a = R.an[i], ol = $('best'); ol.innerHTML = '';
  const turn = R.fens[i].split(' ')[1];
  if (a === undefined) { ol.innerHTML = '<li class="ev">analisi in corso…</li>'; return; }
  if (a === null) { ol.innerHTML = '<li class="ev">Partita terminata.</li>'; return; }
  const played = R.hist[i], uci = played ? played.from + played.to + (played.promotion || '') : null;
  a.forEach((l) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>${esc(sanOf(i, l.pv[0]))}</b> <span class="ev">${fmt(l, turn)} · prof. ${l.depth}</span><br><span class="ev">${esc(pvSan(i, l.pv))}</span>` +
      (l.pv[0] === uci ? ' <span class="tag t-best">giocata</span>' : '');
    ol.appendChild(li);
  });
  if (played && !a.some((l) => l.pv[0] === uci)) {
    const li = document.createElement('li'); li.innerHTML = `Giocata: <b>${esc(R.sans[i])}</b>`; ol.appendChild(li);
  }
}

const COLORS = ['#5fd35f', '#5aa0e6', '#e6a23c'];
function sqXY(sq, flip) {
  const f = 'abcdefgh'.indexOf(sq[0]), r = +sq[1] - 1;
  return flip ? [7 - f + 0.5, r + 0.5] : [f + 0.5, 7 - r + 0.5];
}
function arrow(from, to, color, flip, w = 0.17) {
  const [x1, y1] = sqXY(from, flip), [x2, y2] = sqXY(to, flip);
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  const hl = 0.38, ex = x2 - ux * hl, ey = y2 - uy * hl, px = -uy, py = ux;
  return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" opacity=".8"/>` +
    `<polygon points="${x2},${y2} ${ex + px * 0.2},${ey + py * 0.2} ${ex - px * 0.2},${ey - py * 0.2}" fill="${color}" opacity=".85"/>`;
}
function render() {
  if (!R) return;
  const i = R.cur, c = new Chess(R.fens[i]);
  const bd = $('board'); bd.innerHTML = '';
  const last = i > 0 ? R.hist[i - 1] : null;
  const flip = !R.white;
  const rows = c.board();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f;
    const p = rows[rr][ff], sq = 'abcdefgh'[ff] + (8 - rr);
    const d = document.createElement('div');
    d.className = (rr + ff) % 2 ? 'd' : 'l';
    if (last && (sq === last.from || sq === last.to)) d.style.background = '#cdd26a';
    if (p) { const im = document.createElement('img'); im.src = `pieces/${p.color}${p.type}.svg`; d.appendChild(im); }
    bd.appendChild(d);
  }
  // frecce: 3 migliori + giocata se è un errore
  let svg = '';
  const a = R.an[i];
  const cl = R.cl && i < R.hist.length ? R.cl[i] : null;
  if (a && a.length) {
    a.slice().reverse().forEach((l, k) => { const idx = a.length - 1 - k; svg += arrow(l.pv[0].slice(0, 2), l.pv[0].slice(2, 4), COLORS[idx], flip, idx === 0 ? 0.2 : 0.14); });
    if (cl && (cl.cls === 'mistake' || cl.cls === 'blunder' || cl.cls === 'inacc')) { const m = R.hist[i]; svg += arrow(m.from, m.to, '#e05b4b', flip, 0.12); }
  }
  $('arrows').innerHTML = svg;
  // barra valutazione
  const ew = R.an[i] !== undefined ? evalWhite(i) : 0;
  const wp = winPct(ew);
  $('evalfill').style.height = (flip ? 100 - wp : wp) + '%';
  $('evalfill').style.background = flip ? '#222' : '#f0f0f0';
  $('evalbar').style.background = flip ? '#f0f0f0' : '#222';
  $('evaltxt').textContent = Math.abs(ew) >= 9000 ? '#' : (ew / 100).toFixed(1);
  const pcl = R.cl && i > 0 ? R.cl[i - 1] : null;
  $('ply-label').textContent = i === 0 ? 'Posizione iniziale' : `${Math.ceil(i / 2)}${i % 2 ? '.' : '...'} ${R.sans[i - 1]}`;
  $('pos-info').innerHTML = (pcl ? `<span class="tag t-${pcl.cls}">${pcl.label}</span>${pcl.isTop ? '' : ` (−${pcl.loss.toFixed(0)}%)`} · ` : '') +
    `Valutazione: <b>${R.an[i] !== undefined ? (R.an[i] && R.an[i].length ? fmt(R.an[i][0], c.turn()) : '0.00') : '…'}</b>`;
  showBest();
}
$('prev').addEventListener('click', () => { if (R && R.cur > 0) { R.cur--; render(); } });
$('next').addEventListener('click', () => { if (R && R.cur < R.fens.length - 1) { R.cur++; render(); } });
document.addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (e.key === 'ArrowLeft') $('prev').click(); if (e.key === 'ArrowRight') $('next').click(); });

function drawGraph() {
  if (!R) return;
  const n = R.fens.length, W = 300, H = 70;
  const pts = [];
  for (let i = 0; i < n; i++) if (R.an[i] !== undefined) pts.push([W * i / Math.max(1, n - 1), H - H * winPct(evalWhite(i)) / 100]);
  $('graph').innerHTML = `<line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#555"/>` +
    (pts.length ? `<polyline fill="none" stroke="#81b64c" stroke-width="1.5" points="${pts.map((p) => p.join(',')).join(' ')}"/>` : '');
}

// ---------- Scouting ----------
$('btn-detect').addEventListener('click', async () => {
  const info = await pageInfo();
  if (!info) { $('scout-status').textContent = 'Apri una pagina di chess.com.'; return; }
  const m = me().toLowerCase();
  const opp = info.profileUser || (info.players || []).find((p) => p.toLowerCase() !== m);
  if (opp) { $('opp').value = opp; $('scout-status').textContent = 'Rilevato: ' + opp; }
  else $('scout-status').textContent = 'Avversario non rilevato: scrivilo a mano.';
});
$('btn-scout').addEventListener('click', async () => {
  const u = $('opp').value.trim().replace(/^@/, '');
  if (!u) return;
  $('scout-out').innerHTML = '';
  try {
    const r = await scout(u, (s) => ($('scout-status').textContent = s));
    $('scout-status').textContent = '';
    $('scout-out').innerHTML = renderScout(r);
  } catch (e) { $('scout-status').textContent = 'Errore: ' + e.message + ' (utente inesistente?)'; }
});

const wdl = (a) => `<div class="wdl" title="${a.w}V ${a.d}P ${a.l}S"><i class="w" style="width:${a.n ? a.w / a.n * 100 : 0}%"></i><i class="dr" style="width:${a.n ? a.d / a.n * 100 : 0}%"></i><i class="lo" style="width:${a.n ? a.l / a.n * 100 : 0}%"></i></div>`;
const date = (t) => (t ? new Date(t * 1000).toLocaleDateString('it-IT') : '–');
const kv = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;

function renderScout(r) {
  const p = r.profile, s = r.stats;
  const ratings = ['chess_rapid', 'chess_blitz', 'chess_bullet', 'chess_daily'].filter((k) => s[k]).map((k) => {
    const x = s[k], rec = x.record || {};
    return kv(k.replace('chess_', ''), `${x.last.rating} (best ${x.best ? x.best.rating : '–'}) · ${rec.win || 0}V/${rec.draw || 0}P/${rec.loss || 0}S`);
  }).join('');
  const country = p.country ? p.country.split('/').pop() : '–';
  const opens = (l) => l.length ? l.map((o) => `<div>${esc(o.name)} <span class="ev">· ${o.n} partite · ${pct(o.pct)}</span>${wdl(o)}</div>`).join('') : '<span class="ev">dati insufficienti</span>';
  const form = r.form.map((x) => ({ w: '🟢', d: '⚪', l: '🔴' }[x])).join('');
  const tcRows = r.timeClasses.map((t) => kv(t.k, `${t.n} partite · ${pct(t.pct)} · rating medio ${Math.round(t.avgMe)}`)).join('');
  const how = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ') || '–';
  const o = r.overall, deg = (o.w / Math.max(1, o.n)) * 360, deg2 = deg + (o.d / Math.max(1, o.n)) * 360;
  const tiles = `<div class="tiles">
    <div class="tile"><b>${pct(o.pct)}</b><span>punteggio</span></div>
    <div class="tile"><b>${pct(r.asWhite.pct)}</b><span>col bianco</span></div>
    <div class="tile"><b>${pct(r.asBlack.pct)}</b><span>col nero</span></div></div>
    <div class="card" style="text-align:center"><div class="donut" style="background:conic-gradient(var(--acc) 0 ${deg}deg,#888 ${deg}deg ${deg2}deg,var(--bad) ${deg2}deg 360deg)"></div>
    <span class="ev">${o.w} vittorie · ${o.d} patte · ${o.l} sconfitte</span></div>`;
  if (!r.sample) return (r.warning ? `<div class="warnbox">${esc(r.warning)}</div>` : '<div class="warnbox">Nessuna partita recente trovata.</div>') + `<div class="card"><h4>Profilo</h4><b>${esc(p.username)}</b> ${p.title ? `<span class="tag t-good">${esc(p.title)}</span>` : ''}${kv('Paese', country)}${kv('Iscritto dal', date(p.joined))}${kv('Ultimo accesso', date(p.last_online))}${kv('Stato', p.status || '–')}</div><div class="card"><h4>Rating</h4>${ratings || '—'}</div>`;
  return (r.warning ? `<div class="warnbox">${esc(r.warning)}</div>` : '') + tiles + `
  <div class="card"><h4>Profilo</h4>
    <b>${esc(p.username)}</b> ${p.title ? `<span class="tag t-good">${esc(p.title)}</span>` : ''} ${p.name ? '· ' + esc(p.name) : ''}
    ${kv('Paese', country)}${kv('Iscritto dal', date(p.joined))}${kv('Ultimo accesso', date(p.last_online))}
    ${kv('Stato', p.status || '–')}${kv('Follower', p.followers ?? '–')}${p.is_streamer ? kv('Streamer', 'sì') : ''}
  </div>
  <div class="card"><h4>Rating</h4>${ratings || '<span class="ev">nessuna statistica</span>'}</div>
  <div class="card"><h4>Ultime ${r.sample} partite (3 mesi)</h4>
    Totale ${wdl(r.overall)}${pct(r.overall.pct)} punteggio
    ${kv('Col bianco', `${r.asWhite.n} · ${pct(r.asWhite.pct)}`)}${kv('Col nero', `${r.asBlack.n} · ${pct(r.asBlack.pct)}`)}
    ${kv('Forma (ultime 10)', '')}<div>${form}</div>
    ${kv('Lunghezza media', Math.round(r.avgPlies) + ' mosse')}
    ${kv('Differenza rating avversari', (r.avgOppDiff > 0 ? '+' : '') + Math.round(r.avgOppDiff))}
  </div>
  <div class="card"><h4>Ritmi di gioco</h4>${tcRows}</div>
  <div class="card"><h4>Aperture – col bianco</h4>${opens(r.openingsWhite)}</div>
  <div class="card"><h4>Aperture – col nero</h4>${opens(r.openingsBlack)}</div>
  <div class="card"><h4>Come vince / perde</h4>${kv('Vince per', '')}<div class="ev">${esc(how(r.winHow))}</div>${kv('Perde per', '')}<div class="ev">${esc(how(r.lossHow))}</div></div>
  <div class="card"><h4>Riepilogo e consigli</h4><ul class="tips">${r.tips.map((t) => `<li>${esc(t)}</li>`).join('') || '<li>Nessuna tendenza rilevante.</li>'}</ul></div>`;
}
