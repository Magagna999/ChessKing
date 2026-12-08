// Altre fonti di partite: PGN incollato e (facoltativo) partite pubbliche di Lichess.
import { $, S, me, setStatus } from './shared.js';
import { analyzeGame, analyzeLichessId, paintList } from './game.js';
import { gameFromPgn, PgnError } from '../pgn.js';
import { LICHESS_ORIGIN, lichessGames, parseLichessId } from '../lichess.js';
import { logErr } from '../errlog.js';
import { t } from '../i18n.js';

$('btn-pgn-go').addEventListener('click', () => {
  let g;
  try { g = gameFromPgn($('pgn-in').value); }
  catch (e) { setStatus($('game-status'), t(e instanceof PgnError ? { empty: 'src.pgnEmpty', unfinished: 'src.pgnUnfinished' }[e.code] || 'src.pgnBad' : 'src.pgnBad'), true); return; }
  // se uno dei giocatori è l'utente, la revisione è dal suo punto di vista e conta per le statistiche; altrimenti dal Bianco, senza statistiche
  const u = me().toLowerCase(), w = g.white.username.toLowerCase() === u, b = g.black.username.toLowerCase() === u;
  g.meColor = b && !w ? 'black' : 'white'; g.noStats = !(w || b);
  $('more-src').open = false; analyzeGame(g);
});

const hasPerm = async () => chrome.permissions.contains({ origins: [LICHESS_ORIGIN] }).catch(() => false);
const showRevoke = async () => { $('btn-lichess-revoke').hidden = !(await hasPerm()); };
chrome.storage.local.get('lichessUser').then(({ lichessUser }) => { if (lichessUser) $('lichess-user').value = lichessUser; showRevoke(); });
$('lichess-user').addEventListener('change', () => chrome.storage.local.set({ lichessUser: $('lichess-user').value.trim() }));

$('btn-lichess-games').addEventListener('click', async () => {
  const user = $('lichess-user').value.trim();
  if (!user) { setStatus($('game-status'), t('src.liNeedUser'), true); return; }
  chrome.storage.local.set({ lichessUser: user });
  // il permesso si chiede solo ora, in risposta al clic
  if (!(await hasPerm()) && !(await chrome.permissions.request({ origins: [LICHESS_ORIGIN] }).catch(() => false))) { setStatus($('game-status'), t('src.liDenied'), true); return; }
  showRevoke(); setStatus($('game-status'), t('p.running'));
  try {
    S.games = await lichessGames(user);
    $('more-src').open = false; paintList();
    if (!S.games.length) setStatus($('game-status'), t('src.liNone'));
  } catch (e) { logErr('lichess', e); setStatus($('game-status'), t(e && e.status === 429 ? 'src.liBusy' : 'src.liErr'), true); }
});
$('btn-lichess-link').addEventListener('click', async () => {
  const id = parseLichessId($('lichess-link').value);
  if (!id) { setStatus($('game-status'), t('src.liBadLink'), true); return; }
  // il permesso si chiede solo ora, in risposta al clic
  if (!(await hasPerm()) && !(await chrome.permissions.request({ origins: [LICHESS_ORIGIN] }).catch(() => false))) { setStatus($('game-status'), t('src.liDenied'), true); return; }
  showRevoke(); analyzeLichessId(id);
});
$('btn-lichess-revoke').addEventListener('click', async () => {
  await chrome.permissions.remove({ origins: [LICHESS_ORIGIN] }).catch(() => {});
  $('btn-lichess-revoke').hidden = true; setStatus($('game-status'), t('src.liRevoked'));
});
