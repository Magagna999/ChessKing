// Traduce un errore (di rete o dell'API chess.com) in una chiave di messaggio comprensibile all'utente.
export function errKey(e) {
  const s = e && e.status;
  if (s === 404) return 'err.404';
  if (s === 403 || s === 429) return 'err.limit';
  if (s >= 500) return 'err.server';
  if (!s && e && (e.name === 'TypeError' || /failed to fetch|network/i.test(e.message || ''))) return 'err.net';
  return null;
}
