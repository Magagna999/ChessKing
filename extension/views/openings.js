// Scheda «Aperture»: elenco delle famiglie, ricerca, varianti con anteprima della posizione e «Impara questa linea».
// L'anteprima (details.lineprev) e il pulsante [data-learn] sono gestiti da scout.js, che li ascolta su tutto il documento.
import { $ } from './shared.js';
import { esc, icon } from '../ui.js';
import { loadBook } from '../openings.js';
import { t, getLang } from '../i18n.js';

let guides = {}, book = null, cur = null, focus = null;      // famiglia aperta e variante da evidenziare
const MAX_ROWS = 60;

const moves = (sans) => sans.map((s, i) => (i % 2 ? s : `${i / 2 + 1}.${s}`)).join(' ');

function rowView(r, open) {
  const line = r.sans.join(' '), label = r.short || r.name;
  const btn = (white) => `<button type="button" class="link learn" data-learn="${esc(line)}" data-white="${white ? 1 : 0}" data-opp="${esc(r.name)}" data-book="1">${icon('target', 14)}<span>${t(white ? 'op.learnW' : 'op.learnB')}</span></button>`;
  return `<details class="lineprev"${open ? ' open' : ''} data-line="${esc(line)}" data-flip="0" data-row="${esc(r.name)}"><summary><span class="opn">${esc(label)}</span><span class="ev">${esc(r.eco)}</span></summary>
    <div class="mini"></div><code class="opmoves">${esc(moves(r.sans))}</code><div class="learnrow">${btn(true)}${btn(false)}</div></details>`;
}

function famList(list) {
  const mark = (f) => (guideFor(f.name) ? icon('bulb', 13) : '');
  return list.map((f) => `<button type="button" class="opfam" data-fam="${esc(f.name)}"><b>${esc(f.name)} ${mark(f)}</b><span class="ev">${esc(f.eco)} · ${t(f.count === 1 ? 'op.n1' : 'op.n', { n: f.count })}</span></button>`).join('');
}

// Guida scritta (idea, piano, cosa evitare): italiano e inglese; le altre lingue mostrano l'inglese.
// La guida di una famiglia vale anche per le sue «sorelle» (es. «Queen's Gambit Declined» usa quella di «Queen's Gambit»).
function guideFor(name) {
  if (guides[name]) return guides[name];
  const k = Object.keys(guides).filter((x) => name.startsWith(x + ' ')).sort((a, b) => b.length - a.length)[0];
  return k ? guides[k] : null;
}
function guideCard(name) {
  const g = guideFor(name); if (!g) return '';
  const [idea, plan, watch] = g[getLang() === 'it' ? 'it' : 'en'];
  const item = (ic, k, txt) => `<li>${icon(ic, 16)}<div><b>${t(k)}</b><br>${esc(txt)}</div></li>`;
  return `<div class="card"><h4>${icon('bulb', 14)}${t('op.gTitle')}</h4><ul class="tips">${item('target', 'op.gIdea', idea)}${item('crown', 'op.gPlan', plan)}${item('alert', 'op.gWatch', watch)}</ul></div>`;
}

function render() {
  const out = $('op-out'), q = $('op-q').value.trim();
  if (!book) { out.innerHTML = `<span class="ev">${t('op.loading')}</span>`; return; }
  if (q) {
    const { families, rows } = book.search(q, { maxRows: MAX_ROWS });
    out.innerHTML = !families.length && !rows.length ? `<span class="ev">${t('op.none')}</span>`
      : (families.length ? `<div class="sec2">${t('op.families')}</div><div class="opfams">${famList(families.slice(0, 30))}</div>` : '')
      + (rows.length ? `<div class="sec2">${t('op.variants')}</div>${rows.map((r) => rowView(r, false)).join('')}` : '');
    return;
  }
  if (cur) {
    const f = book.family(cur);
    if (f) {
      const shown = f.rows.slice(0, MAX_ROWS), fr = focus && f.rows.find((r) => r.name === focus);
      if (fr && !shown.includes(fr)) shown.splice(MAX_ROWS - 1, 1, fr);   // la variante cercata è sempre visibile
      out.innerHTML = `<button type="button" class="link" id="op-back">${icon('prev', 14)}<span>${t('op.back')}</span></button>
        <h3 class="oph">${esc(f.name)} <span class="ev">${esc(f.eco)}</span></h3>
        ${guideCard(f.name)}
        ${shown.map((r) => rowView(r, r.name === focus)).join('')}
        ${f.rows.length > shown.length ? `<p class="ev">${t('op.more', { n: f.rows.length - shown.length })}</p>` : ''}`;
      const hit = out.querySelector('details[open]'); if (hit) hit.scrollIntoView({ block: 'center' });
      return;
    }
  }
  const main = book.families.filter((f) => guides[f.name]);
  const grp = (c) => book.families.filter((f) => f.eco[0] === c && !guides[f.name]);
  out.innerHTML = `<p class="ev">${t('op.intro', { n: book.size })}</p>`
    + (main.length ? `<div class="opgroup">${t('op.main')}</div><div class="opfams">${famList(main)}</div>` : '')
    + [['A', 'op.grpA'], ['B', 'op.grpB'], ['C', 'op.grpC'], ['D', 'op.grpD'], ['E', 'op.grpE']].map(([c, k]) => `<div class="opgroup">${t(k)}</div><div class="opfams">${famList(grp(c))}</div>`).join('')
    + `<p class="ev small">${t('op.src')}</p>`;
}

export async function showOpenings() {
  render();
  if (!book) { try { book = await loadBook(); guides = (await import('../data/guides.js')).GUIDES; } catch { $('op-out').innerHTML = `<span class="ev err">${t('op.err')}</span>`; return; } render(); }
}

/** Apre la scheda Aperture sulla variante che corrisponde al nome (come lo scrive chess.com). */
export async function openOpening(name) {
  try { book = book || await loadBook(); guides = (await import('../data/guides.js')).GUIDES; } catch { return; }
  const row = book.lookup(name), fam = row && book.familyOf(row);
  $('op-q').value = '';
  cur = fam ? fam.name : null; focus = row ? row.name : null;
  document.querySelector('.tab[data-tab="openings"]').click();
}

$('op-q').addEventListener('input', () => { cur = null; focus = null; render(); });
$('op-out').addEventListener('click', (e) => {
  const f = e.target.closest('[data-fam]');
  if (f) { cur = f.dataset.fam; focus = null; $('op-q').value = ''; render(); window.scrollTo(0, 0); return; }
  if (e.target.closest('#op-back')) { cur = null; focus = null; render(); }
});
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-opening]');
  if (b) { e.preventDefault(); openOpening(b.dataset.opening); }
});
