import { $, errText, pieceSrc, TC_LABEL, date, kv, me, pageInfo, pct, resName, setStatus } from './shared.js';
import { Chess } from '../lib/chess.js';
import { TC_ICON, avatar, donut, esc, icon, scoreBar, sparkArea, wdlBar } from '../ui.js';
import { fmtSecs } from '../clock.js';
import { prepPlan, sansOfLine } from '../prep.js';
import { scout } from '../chesscom.js';
import { lineItems, mergeItems } from '../training.js';
import { t } from '../i18n.js';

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
  } catch (e) { $('scout-out').innerHTML = ''; $('scout-empty').hidden = false; setStatus($('scout-status'), errText(e), true); }
  finally { $('btn-scout').disabled = false; }
};
$('btn-scout').addEventListener('click', doScout);
$('opp').addEventListener('keydown', (e) => { if (e.key === 'Enter') doScout(); });

const PALETTE = ['#e5534b', '#f08a3c', '#f2c231', '#5ba4f0', '#b565c8', '#8fc552', '#8b9180'];

// Una scheda «card» con titolo h4 diventa una sezione richiudibile (chiusa di default).
const fold = (html) => html.replace(/^<div class="card"><h4>(.*?)<\/h4>/s, '<details class="card"><summary>$1</summary>').replace(/<\/div>$/, '</details>');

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
  // Gerarchia: il primo consiglio "sfruttabile" (punto debole, trappole, tempo…) diventa il consiglio principale; gli altri restano più sobri.
  const keyIdx = Math.max(0, r.tips.findIndex((tp) => POS.test(tp)));
  const key = r.tips[keyIdx], others = r.tips.filter((_, i) => i !== keyIdx);
  const tips = `<div class="card"><h4>${icon('bulb', 14)}${t('p.tipsH')}</h4>
    ${key ? `<div class="keytip"><img class="coach" src="mascots/teach-s.jpg" alt="" width="56" height="56"><div><small>${t('p.keyTip')}</small><p>${esc(key)}</p></div></div>` : ''}
    <ul class="tips">${others.map((tp) => `<li class="${POS.test(tp) ? 'pos' : ''}">${icon(POS.test(tp) ? 'target' : 'info', 16)}<span>${esc(tp)}</span></li>`).join('') || (key ? '' : '<li>' + icon('info', 16) + '<span>' + t('p.noTrend') + '</span></li>')}</ul></div>`;

  const lineView = (line, flip) => line ? `<details class="lineprev" data-line="${esc(line.key)}" data-flip="${flip ? 1 : 0}"><summary><code>${esc(line.key)}</code><span class="ev">${t('pp.show')}</span></summary><div class="mini"></div><button type="button" class="link learn" data-learn="${esc(line.key)}" data-white="${flip ? 0 : 1}">${icon('target', 14)}<span>${t('pp.learn')}</span></button></details>` : '';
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

  const opens = (l) => l.length ? l.map((x) => `<div class="orow"><div class="t"><b>${esc(x.name)}</b><button type="button" class="opgo" data-opening="${esc(x.name)}" title="${esc(t('op.guide'))}" aria-label="${esc(t('op.guide'))}">${icon('book', 14)}</button><span class="ev">${x.n}× · ${pct(x.pct)}</span></div>${scoreBar(x.pct)}</div>`).join('') : '<span class="ev">' + t('p.noData') + '</span>';
  const openCards = `<details class="card"><summary>${icon('book', 14)}${t('p.opWhite')}</summary>${opens(r.openingsWhite)}</details>
    <details class="card"><summary>${icon('book', 14)}${t('p.opBlack')}</summary>${opens(r.openingsBlack)}</details>`;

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

  // «In sintesi»: tre righe da leggere subito; il resto sta sotto, con le sezioni di dettaglio chiuse.
  const sumRow = (ic, html) => `<li>${icon(ic, 16)}<div>${html}</div></li>`;
  const sumPrep = pp && pp.asWhite ? esc(t('pp.play', { m: pp.asWhite.move, p: pct(pp.asWhite.pct), n: pp.asWhite.n })) : '';
  const summary = `<div class="card sumcard"><h4>${icon('target', 14)}${t('p.sumH')}</h4><ul class="tips">
    ${sumRow('chart', esc(t('p.sumRec', { p: pct(o.pct), n: r.sample, w: pct(r.asWhite.pct), b: pct(r.asBlack.pct) })))}
    ${sumPrep ? sumRow('crown', sumPrep) : ''}</ul></div>`;
  return warn + hero + summary + tips + prep + overview + fold(ratings) + fold(tcCard) + fold(clockCard) + trend + h2h + openCards + rep + fold(how);
}
// Posizione finale di una linea (SAN) su una piccola scacchiera.
function miniBoard(line, flip) {
  const c = new Chess(); let last = null;
  for (const s of sansOfLine(line)) { try { last = c.move(s); } catch { break; } }
  const rows = c.board();
  let h = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const rr = flip ? 7 - r : r, ff = flip ? 7 - f : f, p = rows[rr][ff], sq = 'abcdefgh'[ff] + (8 - rr);
    h += `<div class="${(rr + ff) % 2 ? 'd' : 'l'}${last && (sq === last.from || sq === last.to) ? ' hl' : ''}">${p ? `<img src="${pieceSrc(p)}" alt="">` : ''}</div>`;
  }
  return h;
}
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (d.classList && d.classList.contains('lineprev') && d.open) { const m = d.querySelector('.mini'); if (!m.firstChild) m.innerHTML = miniBoard(d.dataset.line, d.dataset.flip === '1'); }
}, true);


// «Impara questa linea»: ogni tua mossa della linea diventa un esercizio in Allenati.
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('[data-learn]');
  if (!b || !me()) return;
  e.preventDefault();
  const items = lineItems(b.dataset.learn, b.dataset.white === '1', me(), b.dataset.opp || $('opp').value.trim() || '?', Date.now(), !!b.dataset.book);
  const { 'tr:items': old = [] } = await chrome.storage.local.get('tr:items');
  await chrome.storage.local.set({ 'tr:items': mergeItems(old, items) });
  b.querySelector('span').textContent = t('pp.learned', { n: items.length }); b.disabled = true;
});
