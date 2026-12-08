// Avvio del pannello laterale: lingua, tema, schede, preferenze, avvio automatico e diagnostica.
import { createAutoAnalyzer } from './watcher.js';
import { recentGames, gameIdOf } from './chesscom.js';
import { runDiagnostics } from './diagnostics.js';
import { HAS_FULL } from './build.js';
import { t, setLang, getLang, detectLang, applyI18n } from './i18n.js';
import { icon, avatar } from './ui.js';
import { analyzeGame } from './views/game.js';
import { $, me, pageInfo } from './views/shared.js';
import { renderProgress } from './views/progress.js';
import { trainHome } from './views/train.js';
import './views/scout.js';
import './views/sources.js';
import { showOpenings } from './views/openings.js';
import { setMastersEnabled } from './views/masters.js';
import { MASTERS_ORIGIN } from './masters.js';


// Lingua: scelta salvata, altrimenti quella del browser (italiano → it, altrimenti en).
setLang(detectLang((await chrome.storage.local.get('lang')).lang, navigator.language));
applyI18n(); $('lang').value = getLang();
// Le schede inattive mostrano solo l'icona: il nome compare al passaggio del mouse.
document.querySelectorAll('.tab').forEach((b) => { b.title = b.textContent.trim(); });
// Tema scacchiera
const setBoard = (b) => { document.documentElement.dataset.board = b; document.querySelectorAll('#themes button').forEach((x) => x.classList.toggle('on', x.dataset.b === b)); };
setBoard((await chrome.storage.local.get('board')).board || 'green');
document.querySelectorAll('#themes button').forEach((x) => x.addEventListener('click', () => { setBoard(x.dataset.b); chrome.storage.local.set({ board: x.dataset.b }); }));
$('lang').addEventListener('change', async () => { await chrome.storage.local.set({ lang: $('lang').value }); location.reload(); });

// ---------- Icone, logo, tab ----------
document.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon, 18); });
$('logo').innerHTML = '<img class="logo" src="icons/logo.png" alt="" width="34" height="34">';
function showTab(name) {
  document.querySelectorAll('.tab').forEach((x) => { const on = x.dataset.tab === name; x.classList.toggle('active', on); x.setAttribute('aria-selected', on); });
  $('tab-game').hidden = name !== 'game';
  $('tab-scout').hidden = name !== 'scout';
  $('tab-progress').hidden = name !== 'progress';
  $('tab-train').hidden = name !== 'train';
  $('tab-openings').hidden = name !== 'openings';
  $('tab-settings').hidden = name !== 'settings';
  $('btn-settings').setAttribute('aria-pressed', name === 'settings');
  if (name === 'progress') renderProgress();
  if (name === 'train') trainHome();
  if (name === 'openings') showOpenings();
}
let lastTab = 'game';
document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { lastTab = b.dataset.tab; showTab(lastTab); }));
$('btn-settings').addEventListener('click', () => showTab($('tab-settings').hidden ? 'settings' : lastTab));
const paintMe = () => { $('me-avatar').innerHTML = $('me').value.trim() ? avatar($('me').value.trim(), 28) : ''; };
chrome.storage.local.get(['me', 'speed', 'auto', 'masters', 'notify']).then(async ({ me, speed, auto: a, masters, notify }) => {
  if (notify === false) $('notify').checked = false;
  if (me) $('me').value = me; if (speed) $('speed').value = speed; if (a === false) $('auto').checked = false;
  paintMe(); auto.reset();
  // confronto con i maestri: resta attivo solo se l'utente l'ha acceso E il permesso è ancora concesso
  if (masters === true && await chrome.permissions.contains({ origins: [MASTERS_ORIGIN] }).catch(() => false)) { $('masters-on').checked = true; setMastersEnabled(true); }
  // prima apertura: evidenzia il campo username, unico passo necessario per iniziare
  if (!me) { document.querySelector('.account').classList.add('attn'); $('me').addEventListener('input', () => document.querySelector('.account').classList.remove('attn'), { once: true }); }
});
$('speed').addEventListener('change', () => chrome.storage.local.set({ speed: $('speed').value }));
$('me').addEventListener('input', paintMe);
$('me').addEventListener('change', () => { chrome.storage.local.set({ me: $('me').value.trim() }); auto.reset(); });
$('masters-on').addEventListener('change', async () => {
  const on = $('masters-on').checked;
  if (on) { // il permesso si chiede solo ora, in risposta al clic dell'utente
    const ok = await chrome.permissions.request({ origins: [MASTERS_ORIGIN] }).catch(() => false);
    if (!ok) { $('masters-on').checked = false; alert(t('ms.denied')); return; }
  } else await chrome.permissions.remove({ origins: [MASTERS_ORIGIN] }).catch(() => {});
  chrome.storage.local.set({ masters: on }); setMastersEnabled(on);
});
$('notify').addEventListener('change', () => chrome.storage.local.set({ notify: $('notify').checked }));
$('auto').addEventListener('change', () => { chrome.storage.local.set({ auto: $('auto').checked }); auto.reset(); });

if (HAS_FULL) {
  $('engine-sel').hidden = false;
  chrome.storage.local.get('engine').then(({ engine: k }) => { if (k === 'full') $('engine-kind').value = 'full'; });
}
$('engine-kind').addEventListener('change', () => chrome.storage.local.set({ engine: $('engine-kind').value }));

// ---------- Analisi automatica a fine partita ----------
function setWatch(s) {
  const el = $('watch');
  el.hidden = !s.text;
  el.className = 'watch ' + s.state;
  $('watch-text').textContent = s.text;
}
const auto = createAutoAnalyzer({
  getInfo: pageInfo, getMe: me, isEnabled: () => $('auto').checked,
  fetchGames: (u) => recentGames(u, { months: new Date().getUTCDate() <= 1 ? 2 : 1, max: 60 }),
  gameIdOf,
  onFound: async (g) => { showTab('game'); await analyzeGame(g); },
  onStatus: setWatch,
});
chrome.runtime.onMessage.addListener((msg) => { if (msg && msg.type === 'gameOverHint') auto.hint(msg.gameId); });
chrome.tabs.onActivated.addListener(() => auto.pageChanged());
chrome.tabs.onUpdated.addListener((_id, ch, tab) => { if (tab.active && (ch.url || ch.status === 'complete')) auto.pageChanged(); });

// Torna all'elenco partite.
// ---------- Diagnostica ----------
$('btn-diag').addEventListener('click', async () => {
  $('diag-out').textContent = t('p.running'); $('btn-copy').disabled = true;
  $('diag-out').textContent = await runDiagnostics({ pageInfo, me: me() });
  $('btn-copy').disabled = false;
});
$('btn-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('diag-out').textContent); $('btn-copy').lastChild.textContent = t('p.copied'); setTimeout(() => ($('btn-copy').lastChild.textContent = t('h.copy')), 1500); } catch { /* ignora */ }
});

document.body.dataset.ready = '1';   // il pannello è pronto: tutti i gestori sono collegati (usato dai test)
