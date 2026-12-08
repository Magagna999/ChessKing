import { $, S, arrow, pieceImg, uciMove } from './shared.js';
import { BADGE, esc, evalChart, timeChart } from '../ui.js';
import { Chess } from '../lib/chess.js';
import { winPct } from '../analysis.js';
import { troubleLimit } from '../clock.js';
import { t } from '../i18n.js';
import { refreshMasters } from './masters.js';
import { evalWhite, updateDeep } from './game.js';
import { CL_CLASS, renderMoves, tacticTag, timeClick } from './review.js';

export function sanOf(i, uci, pvIdx = 0, pv) {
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
export function showBest() {
  if (!S.R) return;
  updatePeek(); refreshMasters();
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

export function render() {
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
export const goto = (n) => { if (S.R) { S.R.cur = Math.max(0, Math.min(S.R.fens.length - 1, n)); render(); } };
$('prev').addEventListener('click', () => goto(S.R.cur - 1));
$('next').addEventListener('click', () => goto(S.R.cur + 1));
$('first').addEventListener('click', () => goto(0));
$('last').addEventListener('click', () => goto(S.R.fens.length - 1));
document.addEventListener('keydown', (e) => {
  if (!S.R || $('review').hidden || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') goto(S.R.cur - 1); else if (e.key === 'ArrowRight') goto(S.R.cur + 1);
  else if (e.key === 'Home') goto(0); else if (e.key === 'End') goto(S.R.fens.length - 1);
});

export function drawGraph() {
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
