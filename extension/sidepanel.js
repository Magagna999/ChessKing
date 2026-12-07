import { Chess } from './lib/chess.js';
import { Engine } from './engine.js';
import { recentGames, gameIdOf, scout } from './chesscom.js';
import { runDiagnostics } from './diagnostics.js';
import { winPct, evalWhite as evalWhiteImpl, classify as classifyImpl, accuracy, annotatedPgn, TACTIC_TXT } from './analysis.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (x) => Math.round(x * 100) + '%';

// ---------- Tab & impostazioni ----------
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
  $('tab-game').hidden = b.dataset.tab !== 'game';
  $('tab-scout').hidden = b.dataset.tab !== 'scout';
}));
chrome.storage.local.get(['me', 'speed']).then(({ me, speed }) => { if (me) $('me').value = me; if (speed) $('speed').value = speed; });
$('speed').addEventListener('change', () => chrome.storage.local.set({ speed: $('speed').value }));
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


async function saveCache(key, an) {
  try {
    const { 'an:index': idx = [] } = await chrome.storage.local.get('an:index');
    const next = [key, ...idx.filter((k) => k !== key)];
    const drop = next.splice(15);
    if (drop.length) await chrome.storage.local.remove(drop);
    await chrome.storage.local.set({ [key]: an, 'an:index': next });
  } catch { /* quota */ }
}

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
  $('review').hidden = false; $('game-status').textContent = ''; $('btn-pgn').disabled = true;
  $('review-head').innerHTML = `<b>${esc(g.white.username)}</b> (${g.white.rating}) vs <b>${esc(g.black.username)}</b> (${g.black.rating}) · ${esc(g.time_class)}`;
  $('acc').textContent = ''; $('best').innerHTML = ''; $('mistakes').innerHTML = '';
  render();

  const movetime = +$('speed').value;
  const ckey = `an:${gameIdOf(g) || g.url}:${movetime}`;
  const cached = (await chrome.storage.local.get(ckey))[ckey];
  if (cached && cached.length === fens.length) {
    R.an = cached;
    $('bar').style.width = '100%'; $('game-status').textContent = 'Analisi salvata (cache).';
  } else {
    for (let i = 0; i < fens.length; i++) {
      if (my !== run) return;
      const isLast = i === fens.length - 1;
      if (isLast && finalOver) { R.an[i] = null; }
      else R.an[i] = await engine.analyze(fens[i], movetime);
      $('bar').style.width = Math.round(((i + 1) / fens.length) * 100) + '%';
      if (i === R.cur || i % 4 === 0) { drawGraph(); showBest(); }
    }
    if (my !== run) return;
    saveCache(ckey, R.an);
  }
  if (my !== run) return;
  R.finalMate = finalMate; R.finalTurn = rep.turn();
  summarize(); drawGraph(); showBest();
}

const evalWhite = (i) => evalWhiteImpl(R, i);
const classify = (i) => classifyImpl(R, i);

$('btn-pgn').addEventListener('click', () => {
  if (!R || !R.cl) return;
  const txt = annotatedPgn(R, R.cl, R.g.pgn, (i, u) => sanOf(i, u));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'application/x-chess-pgn' }));
  a.download = `${R.g.white.username}_vs_${R.g.black.username}_${gameIdOf(R.g) || 'partita'}.pgn`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

function summarize() {
  R.cl = R.hist.map((_, i) => classify(i));
  const ac = accuracy(R, R.cl);
  $('acc').innerHTML = `Precisione: ⬜ <b>${ac.w ?? '–'}%</b> · ⬛ <b>${ac.b ?? '–'}%</b>`;
  renderMoves();
  $('btn-pgn').disabled = false;
  const br = R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && x.c.tactic && x.c.tactic.type === 'brilliant');
  $('brilliants').innerHTML = br.length ? '<h3>Mosse brillanti</h3>' : '';
  br.forEach(({ i }) => { const b = document.createElement('button'); b.className = 'mv c-best'; b.textContent = `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${R.sans[i]} !!`; b.addEventListener('click', () => { R.cur = i; render(); }); $('brilliants').appendChild(b); });
  const ul = $('mistakes'); ul.innerHTML = '';
  R.cl.map((c, i) => ({ c, i })).filter((x) => x.c && (x.c.cls === 'blunder' || x.c.cls === 'mistake' || x.c.missedMate || (x.c.tactic && x.c.tactic.type !== 'brilliant')))
    .sort((a, b) => b.c.loss - a.c.loss).slice(0, 8).forEach(({ c, i }) => {
      const li = document.createElement('li');
      li.innerHTML = `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} <b>${esc(R.sans[i])}</b> <span class="tag t-${c.cls}">${c.label}</span>${c.missedMate ? ' <span class="tag t-blunder">matto mancato</span>' : ''}${tacticTag(c)} −${c.loss.toFixed(0)}% · migliore: <b>${esc(sanOf(i, R.an[i][0].pv[0]))}</b>`;
      li.addEventListener('click', () => { R.cur = i; render(); });
      ul.appendChild(li);
    });
}

const tacticTag = (c) => (c && c.tactic ? ` <span class="tag t-${c.tactic.type === 'brilliant' ? 'brill' : 'tac'}">${{ hang: 'pezzo in presa', missed: 'occasione mancata', brilliant: 'brillante' }[c.tactic.type]}</span>` : '');

function renderMoves() {
  const box = $('moves'); box.innerHTML = '';
  R.sans.forEach((san, i) => {
    if (i % 2 === 0) { const n = document.createElement('span'); n.className = 'mn'; n.textContent = `${i / 2 + 1}.`; box.appendChild(n); }
    const c = R.cl ? R.cl[i] : null;
    const b = document.createElement('button');
    b.className = 'mv' + (c ? ' c-' + c.cls : '') + (R.cur === i + 1 ? ' on' : '');
    b.textContent = san + (c && c.tactic && c.tactic.type === 'brilliant' ? ' !!' : '') + (c && (c.missedMate || (c.tactic && c.tactic.type !== 'brilliant')) ? ' ⚠' : '');
    b.title = c ? `${c.label}${c.missedMate ? ' – matto mancato' : ''}${c.tactic ? ' – ' + TACTIC_TXT[c.tactic.type](c.tactic) : ''}` : '';
    b.addEventListener('click', () => { R.cur = i + 1; render(); });
    box.appendChild(b);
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
  $('pos-info').innerHTML = (pcl ? `<span class="tag t-${pcl.cls}">${pcl.label}</span>${tacticTag(pcl)}${pcl.isTop ? '' : ` (−${pcl.loss.toFixed(0)}%)`} · ` : '') +
    `Valutazione: <b>${R.an[i] !== undefined ? (R.an[i] && R.an[i].length ? fmt(R.an[i][0], c.turn()) : '0.00') : '…'}</b>`;
  if (R.cl) renderMoves();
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
    const r = await scout(u, (s) => ($('scout-status').textContent = s), me());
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
  const rp = r.repertoire || { whiteFirst: [], linesWhite: [], linesBlack: [], blackVs: {} };
  const row = (e, label) => `<div class="line"><span>${esc(label)}</span><span class="ev">${e.n}× · ${pct(e.share)} · punteggio ${pct(e.pct)}</span></div>`;
  const repCard = (rp.whiteFirst.length || Object.keys(rp.blackVs).length) ? `
  <div class="card"><h4>Repertorio – prima mossa col bianco</h4>${rp.whiteFirst.map((e) => row(e, '1.' + e.key)).join('')}</div>
  ${Object.entries(rp.blackVs).map(([f, arr]) => `<div class="card"><h4>Col nero contro 1.${esc(f)}</h4>${arr.map((e) => row(e, '1...' + e.key)).join('')}</div>`).join('')}
  <div class="card"><h4>Linee più giocate (bianco)</h4>${rp.linesWhite.map((e) => row(e, e.key)).join('') || '<span class="ev">dati insufficienti</span>'}</div>
  <div class="card"><h4>Linee più giocate (nero)</h4>${rp.linesBlack.map((e) => row(e, e.key)).join('') || '<span class="ev">dati insufficienti</span>'}</div>` : '';
  const h = r.h2h;
  const h2hCard = h ? (h.n
    ? `<div class="card"><h4>Scontri diretti con te</h4>${kv('Partite nel campione', h.n)}${kv('Lui: V / P / S', `${h.scouted.w} / ${h.scouted.d} / ${h.scouted.l}`)}<div class="ev">${h.games.map((g) => `<a href="${esc(g.url)}" target="_blank" rel="noopener">${{ w: '🟢', d: '⚪', l: '🔴' }[g.o]} ${g.white ? 'bianco' : 'nero'} · ${esc(g.tc)} · ${date(g.t)}</a>`).join('<br>')}</div></div>`
    : '<div class="card"><h4>Scontri diretti con te</h4><span class="ev">Nessuna partita contro di te nel campione recente.</span></div>') : '';
  const tr = r.ratingTrend;
  const trendCard = tr ? (() => {
    const W = 300, H = 60, xs = tr.pts.map((p) => p[0]), x0 = xs[0], x1 = xs[xs.length - 1] || x0 + 1, span = Math.max(1, tr.max - tr.min);
    const pts = tr.pts.map((p) => `${((p[0] - x0) / Math.max(1, x1 - x0) * W).toFixed(1)},${(H - 4 - (p[1] - tr.min) / span * (H - 8)).toFixed(1)}`).join(' ');
    return `<div class="card"><h4>Rating (${esc(tr.tc)})</h4><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:60px"><polyline fill="none" stroke="#5aa0e6" stroke-width="1.5" points="${pts}"/></svg>
      ${kv('Inizio → fine', `${tr.first} → ${tr.last} (${tr.delta > 0 ? '+' : ''}${tr.delta})`)}${kv('Min / max', `${tr.min} / ${tr.max}`)}</div>`;
  })() : '';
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
  ${trendCard}${h2hCard}${repCard}
  <div class="card"><h4>Riepilogo e consigli</h4><ul class="tips">${r.tips.map((t) => `<li>${esc(t)}</li>`).join('') || '<li>Nessuna tendenza rilevante.</li>'}</ul></div>`;
}

// ---------- Diagnostica ----------
$('btn-diag').addEventListener('click', async () => {
  $('diag-out').textContent = 'In corso…'; $('btn-copy').disabled = true;
  $('diag-out').textContent = await runDiagnostics({ pageInfo, me: me() });
  $('btn-copy').disabled = false;
});
$('btn-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('diag-out').textContent); $('btn-copy').textContent = 'Copiato ✔'; setTimeout(() => ($('btn-copy').textContent = 'Copia'), 1500); } catch { /* ignora */ }
});
