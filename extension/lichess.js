// Partite pubbliche di un utente Lichess (FACOLTATIVO: richiede il permesso per lichess.org, chiesto solo quando l'utente lo vuole).
// Va a Lichess solo il nome utente Lichess inserito dall'utente. Si leggono solo partite TERMINATE.
export const LICHESS_ORIGIN = 'https://lichess.org/*';
export class LichessError extends Error { constructor(status, code) { super('lichess ' + status + (code ? ' ' + code : '')); this.status = status; this.code = code; } }

const SPEED = { ultraBullet: 'bullet', bullet: 'bullet', blitz: 'blitz', rapid: 'rapid', classical: 'rapid', correspondence: 'daily' };
const DONE = new Set(['mate', 'resign', 'stalemate', 'timeout', 'draw', 'outoftime', 'cheat', 'variantEnd']);

/** Una riga NDJSON dell'API → partita nella forma di chess.com (o null se non utilizzabile). */
export function gameFromLichess(j, user) {
  if (!j || !j.pgn || !DONE.has(j.status) || (j.variant && j.variant !== 'standard')) return null;
  const nm = (c) => (j.players && j.players[c] && ((j.players[c].user && j.players[c].user.name) || (j.players[c].aiLevel ? 'Stockfish' : 'Anonimo'))) || '?';
  const loseHow = j.status === 'mate' ? 'checkmated' : j.status === 'outoftime' || j.status === 'timeout' ? 'timeout' : 'resigned';
  const side = (c) => ({ username: nm(c), rating: (j.players[c] && j.players[c].rating) || 0,
    result: !j.winner ? (j.status === 'stalemate' ? 'stalemate' : 'agreed') : j.winner === c ? 'win' : loseHow });
  const u = String(user).toLowerCase();
  return { url: 'https://lichess.org/' + j.id, pgn: j.pgn, rules: 'chess', time_class: SPEED[j.speed] || 'rapid', end_time: Math.floor((j.lastMoveAt || j.createdAt || 0) / 1000),
    white: side('white'), black: side('black'), source: 'lichess', meColor: nm('white').toLowerCase() === u ? 'white' : nm('black').toLowerCase() === u ? 'black' : undefined };
}

export const gamesUrl = (user, max) => `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&finished=true&pgnInJson=true&clocks=true&opening=true`;

export async function lichessGames(user, { max = 40, fetchImpl = (u, o) => fetch(u, o) } = {}) {
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(user)) throw new LichessError(404);
  const r = await fetchImpl(gamesUrl(user, max), { headers: { Accept: 'application/x-ndjson' } });
  if (!r.ok) throw new LichessError(r.status);
  return (await r.text()).split('\n').filter(Boolean).map((l) => { try { return gameFromLichess(JSON.parse(l), user); } catch { return null; } }).filter(Boolean);
}

// ---- Una singola partita (link o ID), per analizzarla come quelle di chess.com ----
const RESERVED = new Set(['analysis', 'insights', 'practice', 'training', 'streamer', 'settings', 'official', 'calendar', 'learn', 'puzzle', 'editor', 'account', 'tournament', 'swiss', 'study', 'video', 'forum', 'team', 'coach', 'broadcast', 'inbox', 'player', 'api', 'game']);
/** ID di una partita Lichess (8 caratteri) da un link «https://lichess.org/AbCdEfGh[/black]» o dall'ID stesso; null se non lo è. */
export function parseLichessId(text) {
  const s = String(text || '').trim();
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?lichess\.org\/(?:embed\/game\/|game\/export\/)?([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:[/?#].*)?$/) || s.match(/^([A-Za-z0-9]{8})$/);
  return m && !RESERVED.has(m[1].toLowerCase()) ? m[1] : null;
}
export const gameUrl = (id) => `https://lichess.org/game/export/${id}?pgnInJson=true&clocks=true&opening=true`;

/**
 * Scarica UNA partita. Solo se è terminata (stato diverso da «created»/«started»): il motore non aiuta mai partite in corso.
 * Errori: 404 (non esiste), 429 (rallenta), code 'unfinished' | 'variant' | 'unusable'.
 */
export async function lichessGame(id, user = '', { fetchImpl = (u, o) => fetch(u, o) } = {}) {
  if (!/^[A-Za-z0-9]{8}$/.test(id)) throw new LichessError(404);
  const r = await fetchImpl(gameUrl(id), { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new LichessError(r.status);
  const j = await r.json();
  if (j.status === 'created' || j.status === 'started') throw new LichessError(200, 'unfinished');
  if (j.variant && j.variant !== 'standard') throw new LichessError(200, 'variant');
  const g = gameFromLichess(j, user);
  if (!g) throw new LichessError(200, 'unusable');
  return g;
}
