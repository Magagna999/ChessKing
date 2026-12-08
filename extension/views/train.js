import { $, S, arrow, me, pieceImg } from './shared.js';
import { Chess } from '../lib/chess.js';
import { esc, icon } from '../ui.js';
import { DAILY_GOAL, addPractice, dayKey, grade, isCorrect, pickDaily, pickDue, sanFor, streak } from '../training.js';
import { t } from '../i18n.js';

// ---------- Allenamento ----------
const loadDays = async () => ((await chrome.storage.local.get('tr:days'))['tr:days'] || {})[me().toLowerCase()] || {};
async function markPractice() {
  const { 'tr:days': all = {} } = await chrome.storage.local.get('tr:days'), m = me().toLowerCase();
  await chrome.storage.local.set({ 'tr:days': { ...all, [m]: addPractice(all[m] || {}, Date.now()) } });
}
async function loadItems() { return ((await chrome.storage.local.get('tr:items'))['tr:items'] || []).filter((x) => x.me === me().toLowerCase()); }
export async function trainHome(msg = '') {
  const all = await loadItems(), due = pickDue(all, me(), Date.now(), 1000), today5 = pickDaily(all, me(), Date.now(), DAILY_GOAL);
  $('train-empty').hidden = all.length > 0; $('train-play').hidden = true;
  const out = $('train-home');
  if (!all.length) { out.innerHTML = ''; return; }
  const learned = all.filter((x) => x.box >= 3).length;
  const days = await loadDays(), st = streak(days), today = days[dayKey(Date.now())] || 0;
  const goal = `<div class="goal"><div class="goalhead"><b>${icon('flame', 16)} ${t(st === 0 ? 'tr.streak0' : st === 1 ? 'tr.streak1' : 'tr.streak', { n: st })}</b><span>${t('tr.today', { n: Math.min(today, DAILY_GOAL), g: DAILY_GOAL })}</span></div><div class="gbar"><i style="width:${Math.min(100, Math.round((today / DAILY_GOAL) * 100))}%"></i></div></div>`;
  out.innerHTML = (msg ? `<div class="callout">${icon('info', 18)}<p>${esc(msg)}</p></div>` : '') + goal + `<div class="tstats"><div class="tile"><b>${due.length}</b><span>${t('tr.due')}</span></div><div class="tile"><b>${all.length}</b><span>${t('tr.total')}</span></div><div class="tile"><b>${learned}</b><span>${t('tr.mastered')}</span></div></div>`
    + (due.length ? `<button id="t-start" class="btn primary block"><span>${t('tr.start')}</span></button>` : `<div class="callout study"><img src="mascots/study-s.jpg" alt="" width="56" height="56"><p>${t('tr.none')}</p></div>`);
  if (due.length) $('t-start').addEventListener('click', () => trainStart(today5, all));
}
function trainStart(list, items) { S.T = { list, i: 0, ok: 0, items }; $('train-home').innerHTML = ''; $('train-play').hidden = false; trainShow(); }
$('t-quit').addEventListener('click', () => { S.T = null; trainHome(); });
const tFlip = () => !S.T.list[S.T.i].white;
function trainShow() {
  const it = S.T.list[S.T.i]; S.T.item = it; S.T.sel = null; S.T.done = false;
  $('tbar').style.width = (S.T.i / S.T.list.length) * 100 + '%';
  $('tdot').className = 'dotc ' + (it.white ? 'w' : 'b');
  $('tfind').textContent = t(it.white ? 'tr.findW' : 'tr.findB');
  $('tctx').textContent = t(it.book ? 'tr.ctxBook' : 'tr.ctx', { opp: it.opp, m: Math.floor(it.ply / 2) + 1 });
  $('tfeed').hidden = true; $('t-next').hidden = true; $('t-show').hidden = false; $('tarrows').innerHTML = '';
  tDraw();
}
function tDraw(mark = {}) {
  const it = S.T.item, c = new Chess(it.fen), flip = tFlip(), bd = $('tboard'); bd.innerHTML = '';
  const rows = c.board();
  const targets = S.T.sel ? c.moves({ square: S.T.sel, verbose: true }).map((m) => m.to) : [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f, p = rows[rr][ff], sq = 'abcdefgh'[ff] + (8 - rr);
    const d = document.createElement('div'); d.className = (rr + ff) % 2 ? 'd' : 'l';
    if (sq === S.T.sel) d.classList.add('sel');
    d.dataset.sq = sq;
    if (targets.includes(sq)) d.classList.add('dot');
    if (mark.ok === sq) d.classList.add('okmv'); if (mark.bad === sq) d.classList.add('badmv');
    if (f === 0) d.insertAdjacentHTML('beforeend', `<span class="co r">${8 - rr}</span>`);
    if (r === 7) d.insertAdjacentHTML('beforeend', `<span class="co f">${'abcdefgh'[ff]}</span>`);
    if (p) d.appendChild(pieceImg(p));
    d.tabIndex = 0; d.setAttribute('role', 'button');
    d.setAttribute('aria-label', t('pc.label', { sq, piece: p ? `${t('pc.' + p.type)} ${t(p.color === 'w' ? 'pc.w' : 'pc.b2')}` : t('pc.empty') }));
    d.addEventListener('click', () => tClick(sq));
    d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); S.T.kb = true; tClick(sq); } });
    bd.appendChild(d);
  }
  if (S.T.kb && S.T.focus) { const el = bd.querySelector(`[data-sq="${S.T.focus}"]`); if (el) el.focus(); }
}
async function tClick(sq) {
  if (!S.T || S.T.done) return;
  S.T.focus = sq;
  const it = S.T.item, c = new Chess(it.fen), p = c.get(sq);
  const mine = it.white ? 'w' : 'b';
  if (S.T.sel && S.T.sel !== sq) {
    const mv = c.moves({ square: S.T.sel, verbose: true }).find((m) => m.to === sq);
    if (mv) { return tAnswer(mv.from + mv.to + (mv.promotion ? 'q' : '')); }
  }
  S.T.sel = p && p.color === mine ? sq : null;
  tDraw();
}
async function tAnswer(uci) {
  const it = S.T.item, ok = isCorrect(it, uci);
  S.T.done = true; S.T.sel = null;
  if (ok) S.T.ok++;
  tDraw(ok ? { ok: uci.slice(2, 4) } : { bad: uci.slice(2, 4) });
  const san = sanFor(it.fen, uci), flip = tFlip();
  const f = $('tfeed'); f.hidden = false; f.className = 'tfeed ' + (ok ? 'ok' : 'no'); f.setAttribute('role', 'status');
  const sub = (it.kind === 'line') ? (ok ? t('tr.lineOk') : t('tr.lineNo', { best: it.bestSan })) : (ok ? t('tr.okSub', { san, ev: it.ev }) : t('tr.noSub', { best: it.bestSan, ev: it.ev, played: it.playedSan, loss: Math.round(it.loss) }));
  f.innerHTML = `${icon(ok ? 'check' : 'alert', 16)} ${t(ok ? 'tr.ok' : 'tr.no')}<small>${esc(sub)}</small>`;
  if (!ok) { const b = it.good[0]; $('tarrows').innerHTML = arrow(b.slice(0, 2), b.slice(2, 4), 'var(--arrow-1)', flip, 0.2); }
  $('t-show').hidden = true; $('t-next').hidden = false;
  $('t-next').firstElementChild.textContent = S.T.i + 1 >= S.T.list.length ? t('tr.again') : t('tr.next');
  const upd = grade(it, ok);
  const all = ((await chrome.storage.local.get('tr:items'))['tr:items'] || []).map((x) => (x.id === upd.id && x.me === upd.me ? upd : x));
  await chrome.storage.local.set({ 'tr:items': all });
  await markPractice();
}
$('t-show').addEventListener('click', () => {
  if (!S.T || S.T.done) return;
  const it = S.T.item; S.T.done = true;
  const b = it.good[0]; $('tarrows').innerHTML = arrow(b.slice(0, 2), b.slice(2, 4), 'var(--arrow-1)', tFlip(), 0.2);
  const f = $('tfeed'); f.hidden = false; f.className = 'tfeed no';
  f.innerHTML = `${icon('info', 16)} ${esc(it.bestSan)}<small>${esc(it.kind === 'line' ? t('tr.lineNo', { best: it.bestSan }) : t('tr.noSub', { best: it.bestSan, ev: it.ev, played: it.playedSan, loss: Math.round(it.loss) }))}</small>`;
  $('t-show').hidden = true; $('t-next').hidden = false;
  $('t-next').firstElementChild.textContent = S.T.i + 1 >= S.T.list.length ? t('tr.again') : t('tr.next');
  chrome.storage.local.get('tr:items').then(({ 'tr:items': a = [] }) => chrome.storage.local.set({ 'tr:items': a.map((x) => (x.id === it.id && x.me === it.me ? grade(it, false) : x)) })).then(markPractice);
});
$('t-next').addEventListener('click', () => {
  if (S.T.i + 1 >= S.T.list.length) {
    $('train-play').hidden = true;
    const msg = t('tr.done', { ok: S.T.ok, n: S.T.list.length }); S.T = null;
    trainHome(msg); return;
  }
  S.T.i++; trainShow();
});


$('train-go').addEventListener('click', () => document.querySelector('.tab[data-tab=game]').click());
