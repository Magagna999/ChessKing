import { $, S, clickable, kv, me, outcomeOf } from './shared.js';
import { TC_ICON, avatar, esc, icon, ring, timeChart } from '../ui.js';
import { TACTIC_TXT, accuracy } from '../analysis.js';
import { fmtSecs, sideStats, timeUsed, troubleLimit } from '../clock.js';
import { t } from '../i18n.js';
import { classify } from './game.js';
import { goto, render, sanOf } from './board.js';
import { loadBook } from '../openings.js';

// ---------- Intestazione partita e striscioline giocatori ----------
export function renderHead() {
  const g = S.R.g, w = g.white, b = g.black;
  const res = w.result === 'win' ? '1–0' : b.result === 'win' ? '0–1' : '½–½';
  const pl = (p, c) => `<div class="pl">${avatar(p.username, 40)}<b>${esc(p.username)}</b><small><span class="dot ${c}"></span>${p.rating}</small></div>`;
  const mn = me().toLowerCase(), mine = [w, b].find((p) => p.username.toLowerCase() === mn);
  const oc = mine ? outcomeOf(mine.result) : null;
  const banner = oc === 'w' || oc === 'l'
    ? `<div class="mood ${oc}"><img src="mascots/${oc === 'w' ? 'victory' : 'defeat'}-s.jpg" alt="" width="64" height="64"><div><b>${t(oc === 'w' ? 'p.won' : 'p.lost')}</b><span>${t(oc === 'w' ? 'p.wonS' : 'p.lostS')}</span></div></div>` : '';
  $('review-head').innerHTML = `${banner}${pl(w, 'w')}<div class="pl"><span class="vs">${res}</span><small>${icon(TC_ICON[g.time_class] || 'clock', 12)} ${esc(g.time_class)}</small></div>${pl(b, 'b')}`;
  const strip = (p, c) => `<span class="dot ${c}"></span>${esc(p.username)} <small>${p.rating}</small>`;
  openingLink();
  $('strip-top').innerHTML = S.R.white ? strip(b, 'b') : strip(w, 'w');
  $('strip-bot').innerHTML = S.R.white ? strip(w, 'w') : strip(b, 'b');
}

// Nome dell'apertura giocata (dal libro Lichess) con il link alla scheda Aperture.
async function openingLink() {
  const box = $('rv-opening'), R = S.R;
  box.innerHTML = '';
  try {
    const book = await loadBook(), row = R && R.sans && book.identify(R.sans);
    if (row && S.R === R) box.innerHTML = `<button type="button" class="link" data-opening="${esc(row.name)}">${icon('book', 14)}<span>${esc(row.eco)} · ${esc(row.name)}</span></button>`;
  } catch { /* il libro è un extra: senza, la revisione resta com'è */ }
}

export function timeClick(e) {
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

export const CL_CLASS = (c) => (c.tactic && c.tactic.type === 'brilliant' ? 'brill' : c.cls);

export function summarize() {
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

export const tacticTag = (c) => (c && c.tactic ? `<span class="tag t-${c.tactic.type === 'brilliant' ? 'brill' : 'tac'}">${t({ hang: 'p.tHang', missed: 'p.tMissed', brilliant: 'p.tBrill' }[c.tactic.type])}</span>` : '');

export function renderMoves() {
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
