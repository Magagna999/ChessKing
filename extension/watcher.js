// Avvio automatico dell'analisi a fine partita.
// Logica pura (dipendenze iniettate) → testabile con timer finti.
//
// Il motore parte SOLO quando la partita compare tra quelle terminate nell'archivio pubblico di chess.com:
// finché la partita è in corso non c'è nulla da trovare e nessuna analisi viene avviata (fair play).

export const BURST = [0, 6000, 15000, 30000, 60000, 120000];   // dopo un "indizio" di fine partita
export const SLOW_MS = 120000, SLOW_MAX = 10;                  // controllo lento di riserva
export const BACKOFF_MAX = 300000;

export function createAutoAnalyzer(deps) {
  const { getInfo, getMe, isEnabled, fetchGames, gameIdOf, onFound, onStatus = () => {},
    schedule = (fn, ms) => setTimeout(fn, ms), cancel = (id) => clearTimeout(id) } = deps;

  let gameId, timer = null, inflight = false, plan = [], slowLeft = 0, backoff = 0;
  const done = new Set();

  const clear = () => { if (timer !== null) cancel(timer); timer = null; };
  const next = () => {
    clear();
    if (!gameId || done.has(gameId)) return;
    let ms;
    if (plan.length) ms = plan.shift();
    else if (slowLeft > 0) { slowLeft--; ms = SLOW_MS; }
    else { onStatus({ state: 'idle', text: 'Controllo automatico terminato. Premi “Analizza partita aperta” a fine partita.' }); return; }
    ms = Math.max(ms, backoff);
    timer = schedule(check, ms);
  };

  async function check() {
    timer = null;
    if (inflight) return next();
    if (!isEnabled()) { onStatus({ state: 'off', text: 'Avvio automatico disattivato.' }); return; }
    const me = getMe();
    if (!me) { onStatus({ state: 'need-me', text: 'Inserisci il tuo username per l’analisi automatica.' }); return; }
    if (!gameId) return;
    inflight = true;
    const id = gameId;
    try {
      const games = await fetchGames(me);
      if (id !== gameId) return;            // pagina cambiata durante la richiesta
      backoff = 0;
      const g = games.find((x) => gameIdOf(x) === id);
      if (g) { done.add(id); clear(); onStatus({ state: 'found', text: 'Partita terminata: analisi in avvio…' }); Promise.resolve(onFound(g)).catch(() => {}); return; }
      onStatus({ state: 'waiting', text: 'In attesa che la partita termini e compaia su chess.com…' });
    } catch (e) {
      backoff = e && (e.status === 403 || e.status === 429) ? Math.min(BACKOFF_MAX, Math.max(30000, backoff * 2)) : backoff;
      onStatus({ state: 'error', text: e && (e.status === 403 || e.status === 429) ? 'chess.com limita le richieste: riprovo con calma.' : 'Controllo non riuscito, riprovo.' });
    } finally { inflight = false; }
    if (id === gameId) next();
  }

  // La pagina attiva è cambiata (o il pannello si è aperto): rivaluta la partita corrente.
  async function pageChanged() {
    let info = null;
    try { info = await getInfo(); } catch { /* nessuna pagina */ }
    const id = info && info.gameId ? String(info.gameId) : null;
    if (id === gameId) return;
    clear(); gameId = id; backoff = 0;
    if (!id) { onStatus({ state: 'none', text: '' }); return; }
    if (!isEnabled()) { onStatus({ state: 'off', text: '' }); return; }
    if (!getMe()) { onStatus({ state: 'need-me', text: 'Inserisci il tuo username per l’analisi automatica.' }); return; }
    if (done.has(id)) { onStatus({ state: 'found', text: 'Questa partita è già stata analizzata.' }); return; }
    plan = [3000]; slowLeft = SLOW_MAX;      // primo controllo subito dopo l'apertura (partita già finita?), poi lento
    onStatus({ state: 'waiting', text: 'Sorveglio la partita: l’analisi parte da sola a fine partita.' });
    next();
  }

  // Indizio dalla pagina: sembra che la partita sia finita → controlli ravvicinati.
  function hint(id) {
    if (!id || String(id) !== gameId || done.has(gameId)) return;
    clear(); plan = BURST.slice(); next();
  }

  return { pageChanged, hint, reset: () => { clear(); gameId = undefined; return pageChanged(); }, stop: () => { clear(); gameId = null; plan = []; slowLeft = 0; }, _state: () => ({ gameId, plan: plan.length, slowLeft, backoff, done: [...done] }) };
}
