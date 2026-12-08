import { $, S, TC_LABEL, hasMe, me, pct, setStatus } from './shared.js';
import { esc, icon, ring, scoreBar, sparkArea } from '../ui.js';
import { gameIdOf } from '../chesscom.js';
import { gameRecord, summarizeProgress } from '../progress.js';
import { makeItems, mergeItems } from '../training.js';
import { h, raw } from '../html.js';
import { findPatterns } from '../patterns.js';
import { t } from '../i18n.js';
import { logErr } from '../errlog.js';
import { buildBackup, mergeBackup, parseBackup } from '../backup.js';

// ---------- Progressi nel tempo ----------
export async function recordProgress() {
  if (!S.R || !S.R.cl) return;
  const m = me().toLowerCase();
  if (!m || !hasMe(S.R.g)) return;
  try {
    const rec = { ...gameRecord(S.R, S.R.cl, gameIdOf(S.R.g) || S.R.g.url), me: m };
    const { 'st:records': all = [] } = await chrome.storage.local.get('st:records');
    const next = [rec, ...all.filter((x) => !(x.id === rec.id && x.me === m))].sort((a, b) => b.t - a.t).slice(0, 400);
    await chrome.storage.local.set({ 'st:records': next });
    const items = makeItems(S.R, S.R.cl, gameIdOf(S.R.g) || S.R.g.url, m);
    if (items.length) {
      const { 'tr:items': old = [] } = await chrome.storage.local.get('tr:items');
      await chrome.storage.local.set({ 'tr:items': mergeItems(old, items) });
    }
  } catch (e) { logErr('progressi', e); }
}

export async function renderProgress() {
  const out = $('prog-out');
  const m = me().toLowerCase();
  const { 'st:records': all = [] } = await chrome.storage.local.get('st:records');
  const s = summarizeProgress(all.filter((x) => x.me === m));
  $('prog-empty').hidden = !!s;
  if (!s) { out.innerHTML = m ? '' : `<div class="warnbox">${icon('info', 18)}<span>${t('pr.needMe')}</span></div>`; return; }
  const ph = ['opening', 'middle', 'end'], maxPh = Math.max(...ph.map((p) => s.phases[p] || 0), 1);
  const trendTxt = s.trend === null ? '' : s.trend >= 2 ? t('pr.trendUp', { d: s.trend }) : s.trend <= -2 ? t('pr.trendDown', { d: s.trend }) : t('pr.trendFlat');
  const trendCls = s.trend === null ? '' : s.trend >= 2 ? 'up' : s.trend <= -2 ? 'down' : '';
  const pv = (p) => ({ ...p.vars, phase: p.vars.phase && t('pr.phase.' + p.vars.phase).replace(/ \(.*\)$/, ''), side: p.vars.side && t(p.vars.side === 'w' ? 'p.white' : 'p.black').toLowerCase(), tc: p.vars.tc && (TC_LABEL[p.vars.tc] || p.vars.tc) });
  const pats = findPatterns(all.filter((x) => x.me === m));
  const patCard = pats.length ? String(h`<div class="card"><h4>${raw(icon('flame', 14))}${t('pt.title')}</h4><ul class="tips">${pats.map((p) => h`<li>${raw(icon('target', 16))}<div>${t('pt.' + p.key, pv(p))}<br><small class="ev">${t('pt.' + p.key + 'Tip')}</small></div></li>`)}</ul></div>`) : '';
  const hero = `<div class="card"><h4>${icon('trend', 14)}${t('pr.games', { n: s.n })}</h4>
    <div class="overview">${ring(Math.round(s.avgAcc), { size: 84 })}<div class="legend2">
      <div>${t('pr.avgAcc')}<b>${Math.round(s.avgAcc)}%</b></div><div>${t('pr.best')}<b>${Math.round(s.best)}%</b></div><div>${t('pr.worst')}<b>${Math.round(s.worst)}%</b></div><div>${t('pr.score')}<b>${pct(s.score)}</b></div></div></div>
    ${trendTxt ? `<p class="trend ${trendCls}">${esc(trendTxt)}</p>` : ''}</div>`;
  const chart = s.series.length >= 2 ? `<div class="card"><h4>${icon('chart', 14)}${t('pr.chartH')}</h4>${sparkArea(s.series.map((x) => x.acc), { id: 'pg', color: 'var(--accent)' })}</div>` : '';
  const phases = `<div class="card"><h4>${icon('target', 14)}${t('pr.phaseH')}</h4>${ph.map((p) => {
    const v = s.phases[p];
    return v === null ? '' : `<div class="orow"><div class="t"><b>${t('pr.phase.' + p)}</b><span class="ev">${t('pr.phaseUnit', { v: v.toFixed(1) })}</span></div><div class="sbar"><i style="width:${Math.round((v / maxPh) * 100)}%;background:${p === s.worstPhase ? 'var(--c-blunder)' : 'var(--accent-2)'}"></i></div></div>`;
  }).join('')}${s.worstPhase ? `<p class="trend down coachline"><img src="mascots/teach-s.jpg" alt="" width="40" height="40"><span>${esc(t('pr.phaseTip', { p: t('pr.phase.' + s.worstPhase) }))}</span></p>` : ''}</div>`;
  const errs = `<div class="card"><h4>${icon('alert', 14)}${t('pr.errH')}</h4><div class="chips">${['blunder', 'mistake', 'inacc', 'brill'].map((x) => `<span class="chipc"><i style="background:var(--c-${x})"></i>${t('pr.e.' + x)} <b>${s.per100[x]}</b></span>`).join('')}</div></div>`;
  const line = (label, x, book = false) => `<div class="orow"><div class="t"><b>${esc(label)}</b>${book ? `<button type="button" class="opgo" data-opening="${esc(label)}" title="${esc(t('op.guide'))}" aria-label="${esc(t('op.guide'))}">${icon('book', 14)}</button>` : ''}<span class="ev">${t('pr.lineAcc', { n: x.n, a: Math.round(x.acc), p: pct(x.pct) })}</span></div>${scoreBar(x.pct)}</div>`;
  const split = `<div class="card"><h4>${icon('swords', 14)}${t('pr.splitH')}</h4>${s.byColor.map((x) => line(t(x.key === 'w' ? 'p.white' : 'p.black'), x)).join('')}${s.byTc.map((x) => line(TC_LABEL[x.key] || x.key, x)).join('')}</div>`;
  const egW = s.endgames.filter((x) => x.n >= 2).sort((a, b) => b.loss - a.loss)[0];
  const ends = s.endgames.length ? `<div class="card"><h4>${icon('crown', 14)}${t('pr.endH')}</h4>${s.endgames.map((x) => `<div class="orow"><div class="t"><b>${t('eg.' + x.type)}</b><span class="ev">${t('pr.endLine', { n: x.n, l: x.loss.toFixed(1), p: pct(x.pct) })}</span></div>${scoreBar(x.pct)}</div>`).join('')}${egW ? `<p class="trend down">${esc(t('pr.endTip', { e: t('eg.' + egW.type) }))}</p>` : ''}</div>` : '';
  const opens = `<div class="card"><h4>${icon('book', 14)}${t('pr.openH')}</h4>${s.weakOpenings.length ? s.weakOpenings.map((x) => line(x.key, x, true)).join('') : `<span class="ev">${t('pr.openNone')}</span>`}</div>`;
  out.innerHTML = hero + patCard + chart + phases + errs + split + ends + opens + `<button id="btn-reset" class="link">${icon('refresh', 14)}<span>${t('pr.reset')}</span></button>`;
  $('btn-reset').addEventListener('click', async () => { if (confirm(t('pr.resetAsk'))) { await chrome.storage.local.remove('st:records'); renderProgress(); } });
}


// ---------- Esporta / importa ----------
$('btn-export').addEventListener('click', async () => {
  const b = buildBackup(await chrome.storage.local.get(null), chrome.runtime.getManifest().version);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' }));
  a.download = 'chessking-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('btn-import').addEventListener('click', () => $('file-import').click());
$('file-import').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const b = parseBackup(await f.text());
    const cur = await chrome.storage.local.get(['st:records', 'tr:items', 'tr:days']);
    await chrome.storage.local.set(mergeBackup(cur, b));
    setStatus($('data-status'), t('pr.importOk', { r: b.records.length, i: b.items.length }));
    renderProgress();
  } catch (err) { setStatus($('data-status'), t('pr.importBad'), true); logErr('import', err); }
});
