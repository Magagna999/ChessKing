import { $, S, arrow, me } from './shared.js';
import { Chess } from '../lib/chess.js';
import { esc, icon } from '../ui.js';
import { grade, isCorrect, pickDue, sanFor } from '../training.js';
import { t } from '../i18n.js';

// ---------- Allenamento ----------
async function loadItems() { return ((await chrome.storage.local.get('tr:items'))['tr:items'] || []).filter((x) => x.me === me().toLowerCase()); }
export async function trainHome(msg = '') {
  const all = await loadItems(), due = pickDue(all, me(), Date.now(), 10);
  $('train-empty').hidden = all.length > 0; $('train-play').hidden = true;
  const out = $('train-home');
  if (!all.length) { out.innerHTML = ''; return; }
  const learned = all.filter((x) => x.box >= 3).length;
  out.innerHTML = (msg ? `<div class="callout">${icon('info', 18)}<p>${esc(msg)}</p></div>` : '') + `<div class="tstats"><div class="tile"><b>${due.length}</b><span>${t('tr.due')}</span></div><div class="tile"><b>${all.length}</b><span>${t('tr.total')}</span></div><div class="tile"><b>${learned}</b><span>${t('tr.mastered')}</span></div></div>`
    + (due.length ? `<button id="t-start" class="btn primary block"><span>${t('tr.start')}</span></button>` : `<div class="callout">${icon('info', 18)}<p>${t('tr.none')}</p></div>`);
  if (due.length) $('t-start').addEventListener('click', () => trainStart(due, all));
}
function trainStart(list, items) { S.T = { list, i: 0, ok: 0, items }; $('train-home').innerHTML = ''; $('train-play').hidden = false; trainShow(); }
$('t-quit').addEventListener('click', () => { S.T = null; trainHome(); });
const tFlip = () => !S.T.list[S.T.i].white;
function trainShow() {
  const it = S.T.list[S.T.i]; S.T.item = it; S.T.sel = null; S.T.done = false;
  $('tbar').style.width = (S.T.i / S.T.list.length) * 100 + '%';
  $('tdot').className = 'dotc ' + (it.white ? 'w' : 'b');
  $('tfind').textContent = t(it.white ? 'tr.findW' : 'tr.findB');
  $('tctx').textContent = t('tr.ctx', { opp: it.opp, m: Math.floor(it.ply / 2) + 1 });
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
    if (p) { const im = document.createElement('img'); im.src = `pieces/${p.color}${p.type}.svg`; im.alt = ''; d.appendChild(im); }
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
  f.innerHTML = ok ? `${icon('check', 16)} ${t('tr.ok')}<small>${esc(t('tr.okSub', { san, ev: it.ev }))}</small>`
    : `${icon('alert', 16)} ${t('tr.no')}<small>${esc(t('tr.noSub', { best: it.bestSan, ev: it.ev, played: it.playedSan, loss: Math.round(it.loss) }))}</small>`;
  if (!ok) { const b = it.good[0]; $('tarrows').innerHTML = arrow(b.slice(0, 2), b.slice(2, 4), 'var(--arrow-1)', flip, 0.2); }
  $('t-show').hidden = true; $('t-next').hidden = false;
  $('t-next').firstElementChild.textContent = S.T.i + 1 >= S.T.list.length ? t('tr.again') : t('tr.next');
  const upd = grade(it, ok);
  const all = ((await chrome.storage.local.get('tr:items'))['tr:items'] || []).map((x) => (x.id === upd.id && x.me === upd.me ? upd : x));
  await chrome.storage.local.set({ 'tr:items': all });
}
$('t-show').addEventListener('click', () => {
  if (!S.T || S.T.done) return;
  const it = S.T.item; S.T.done = true;
  const b = it.good[0]; $('tarrows').innerHTML = arrow(b.slice(0, 2), b.slice(2, 4), 'var(--arrow-1)', tFlip(), 0.2);
  const f = $('tfeed'); f.hidden = false; f.className = 'tfeed no';
  f.innerHTML = `${icon('info', 16)} ${esc(it.bestSan)}<small>${esc(t('tr.noSub', { best: it.bestSan, ev: it.ev, played: it.playedSan, loss: Math.round(it.loss) }))}</small>`;
  $('t-show').hidden = true; $('t-next').hidden = false;
  $('t-next').firstElementChild.textContent = S.T.i + 1 >= S.T.list.length ? t('tr.again') : t('tr.next');
  chrome.storage.local.get('tr:items').then(({ 'tr:items': a = [] }) => chrome.storage.local.set({ 'tr:items': a.map((x) => (x.id === it.id && x.me === it.me ? grade(it, false) : x)) }));
});
$('t-next').addEventListener('click', () => {
  if (S.T.i + 1 >= S.T.list.length) {
    $('train-play').hidden = true;
    const msg = t('tr.done', { ok: S.T.ok, n: S.T.list.length }); S.T = null;
    trainHome(msg); return;
  }
  S.T.i++; trainShow();
});

