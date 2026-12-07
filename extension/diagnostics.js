// Rapporto diagnostico copiabile: aiuta a capire cosa non funziona senza accesso al browser dell'utente.
import { Engine } from './engine.js';
import { ApiError, getArchives } from './chesscom.js';
import { errLog } from './errlog.js';

const t = async (name, fn, out) => {
  const t0 = performance.now();
  try { const r = await fn(); out.push(`✔ ${name} (${Math.round(performance.now() - t0)} ms)${r ? ' – ' + r : ''}`); }
  catch (e) { out.push(`✘ ${name}: ${e.status ? 'HTTP ' + e.status : ''} ${e.message || e}`); }
};

export async function runDiagnostics({ pageInfo, me }) {
  const out = [`ChessKing ${chrome.runtime.getManifest().version} · Chrome ${(navigator.userAgent.match(/Chrome\/([\d.]+)/) || [])[1] || '?'}`];
  const user = me || 'hikaru';

  await t('Pagina attiva / content script', async () => {
    const i = await pageInfo();
    if (!i) throw new Error('nessuna scheda chess.com attiva');
    return `url=${i.url ? new URL(i.url).pathname : '?'} gameId=${i.gameId || '–'} tipo=${i.gameType || '–'} giocatori=[${(i.players || []).join(', ')}] profilo=${i.profileUser || '–'}`;
  }, out);

  await t(`API profilo (${user})`, async () => {
    const r = await fetch(`https://api.chess.com/pub/player/${user.toLowerCase()}`);
    if (!r.ok) throw new ApiError(r.status, 'profilo');
    return 'ok';
  }, out);

  await t(`API archivi (${user})`, async () => {
    const a = await getArchives(user);
    return `${a.length} mesi, ultimo ${a[a.length - 1] ? a[a.length - 1].split('/').slice(-2).join('/') : '–'}`;
  }, out);

  await t('Analisi automatica', async () => {
    const s = await chrome.storage.local.get(['auto']);
    return s.auto === false ? 'disattivata' : 'attiva';
  }, out);

  await t('Motore Stockfish', async () => {
    const e = new Engine();
    try {
      const r = await e.analyze('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 300);
      return `profondità ${r[0] ? r[0].depth : '?'}, ${r.length} linee, mossa ${r[0] ? r[0].pv[0] : '?'}`;
    } finally { e.destroy(); }
  }, out);

  await t('Archivio locale', async () => {
    const all = await chrome.storage.local.get(null);
    const keys = Object.keys(all);
    return `${keys.filter((k) => k.startsWith('an:') && k !== 'an:index').length} analisi in cache, ${keys.filter((k) => k.startsWith('cc:') && k !== 'cc:index').length} mesi in cache, username ${all.me ? 'impostato' : 'non impostato'}`;
  }, out);

  const errs = errLog();
  out.push(errs.length ? `Errori ignorati (${errs.length}):\n  ` + errs.join('\n  ') : 'Errori ignorati: nessuno');
  return out.join('\n');
}
