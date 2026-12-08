// Scheda «Maestri»: cosa giocano i maestri nella posizione che stai guardando (funzione facoltativa, vedi masters.js).
import { $, S } from './shared.js';
import { h } from '../html.js';
import { t } from '../i18n.js';
import { createMasters, mastersErrText } from '../masters.js';
import { logErr } from '../errlog.js';

const client = createMasters();
let enabled = false, seq = 0, timer = 0;

export function setMastersEnabled(on) {
  enabled = !!on; $('masters-sec').hidden = !enabled;
  if (!enabled) { clearTimeout(timer); seq++; client.clear(); $('masters').innerHTML = ''; } else refreshMasters();
}

const bar = (m) => h`<span class="wdl" title="${t('ms.wdl', { w: m.w, d: m.d, b: m.b })}"><i class="w" style="width:${m.w}%"></i><i class="d" style="width:${m.d}%"></i><i class="b" style="width:${m.b}%"></i></span>`;
const moveRow = (m, uci) => h`<li class="${m.uci === uci ? 'me' : ''}"><b class="san">${m.san}</b><span class="n">${t('ms.games', { n: m.games.toLocaleString() })} · ${m.share}%</span>${bar(m)}</li>`;
const gameRow = (g) => {
  const id = /^[A-Za-z0-9]{8,12}$/.test(g.id) ? g.id : '';
  const label = h`${g.white}${g.wr ? ` (${g.wr})` : ''} – ${g.black}${g.br ? ` (${g.br})` : ''} · ${g.year || ''}`;
  return id ? h`<li><a href="https://lichess.org/${id}" target="_blank" rel="noopener noreferrer">${label}</a></li>` : h`<li>${label}</li>`;
};

function paint(s, i) {
  const played = S.R.hist[i], uci = played ? played.from + played.to + (played.promotion || '') : null;
  const hit = uci && s.moves.find((m) => m.uci === uci);
  $('masters').innerHTML = String(!s.total ? h`<p class="note">${t('ms.none')}</p>` : h`<ul class="mlines">${s.moves.map((m) => moveRow(m, uci))}</ul>
    ${uci ? h`<p class="note">${hit ? t('ms.played', { n: hit.games.toLocaleString(), p: hit.share }) : t('ms.notPlayed')}</p>` : ''}
    ${s.games.length ? h`<h4 class="sub">${t('ms.top')}</h4><ul class="mgames">${s.games.map(gameRow)}</ul>` : ''}`);
}

export function refreshMasters() {
  if (!enabled || !S.R) return;
  const i = S.R.cur, fen = S.R.fens[i], my = ++seq;
  clearTimeout(timer); $('masters').innerHTML = `<p class="note">${t('ms.loading')}</p>`;
  timer = setTimeout(async () => { // piccola attesa: scorrendo le mosse con le frecce non si invia una richiesta per ogni posizione
    try { const s = await client.get(fen); if (my === seq) paint(s, i); }
    catch (e) { logErr('masters', e); if (my === seq) $('masters').innerHTML = String(h`<p class="note">${mastersErrText(e)}</p>`); }
  }, 350);
}
