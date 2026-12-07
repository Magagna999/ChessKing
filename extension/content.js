// Legge dalla pagina chess.com solo informazioni di contesto (ID partita, nomi giocatori).
// Non legge né invia mosse: l'analisi con engine avviene solo su partite già terminate.
function pageInfo() {
  const url = location.href;
  const m = location.pathname.match(/\/(?:game\/)?(live|daily)\/(?:game\/)?(\d+)/) ||
            location.pathname.match(/\/analysis\/game\/(live|daily)\/(\d+)/);
  const names = [];
  const sel = [
    '[data-test-element="user-tagline-username"]',
    '.user-username-component',
    '.player-component .user-username-component',
    'a.user-username-component',
  ].join(',');
  document.querySelectorAll(sel).forEach((el) => {
    const t = (el.textContent || '').trim();
    if (t && !names.includes(t)) names.push(t);
  });
  const profile = location.pathname.match(/^\/member\/([^/]+)/);
  return {
    url,
    gameType: m ? m[1] : null,
    gameId: m ? m[2] : null,
    players: names.slice(0, 2),
    profileUser: profile ? profile[1] : null,
  };
}
chrome.runtime.onMessage.addListener((msg, _s, send) => {
  if (msg && msg.type === 'getPageInfo') send(pageInfo());
});

// Indizio di "partita finita": compare un pannello/elemento "game over". È solo un suggerimento per anticipare il
// controllo dell'archivio; la partita viene comunque analizzata solo quando risulta terminata su chess.com.
(function watchGameOver() {
  const idOf = () => (location.pathname.match(/\/(?:game\/)?(?:live|daily)\/(?:game\/)?(\d+)/) || [])[1] || null;
  let hinted = null, lastPath = location.pathname, timer = null;
  const check = () => {
    if (location.pathname !== lastPath) { lastPath = location.pathname; hinted = null; }
    const id = idOf();
    if (!id || hinted === id) return;
    if (document.querySelector('[class*="game-over"], [data-cy*="game-over"], [class*="gameOver"]')) {
      hinted = id;
      try { chrome.runtime.sendMessage({ type: 'gameOverHint', gameId: id }).catch(() => {}); } catch { /* estensione ricaricata */ }
    }
  };
  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(check, 800); })
    .observe(document.body, { childList: true, subtree: true });
})();
