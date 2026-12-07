// Genera gli screenshot 1280x800 per il Chrome Web Store con dati di esempio (richiede `playwright`).
const { chromium } = require('playwright');
const path = require('path');
const dir = path.resolve(__dirname, '../extension'), outDir = path.resolve(__dirname, '../store/screenshots');
require('fs').mkdirSync(outDir, { recursive: true });

const H = (eco) => `[Event "Live Chess"]\n[White "Giulia"]\n[Black "Marco"]\n[ECOUrl "https://www.chess.com/openings/${eco}"]\n\n`;
const LINES = [
  [H('Italian-Game-Two-Knights-Defense') + '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Nb4 9. O-O c6 10. d4 Kd7 11. Bf4 Bd6 12. Rad1 1-0', 'e4'],
  [H('Sicilian-Defense-Najdorf-Variation') + '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7 1-0', 'e4'],
  [H('French-Defense-Advance-Variation') + '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. Be2 cxd4 7. cxd4 Nh6 8. b3 Nf5 9. Bb2 Bd7 1-0', 'e4'],
  [H('Queens-Gambit-Declined') + '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 1-0', 'd4'],
  [H('Kings-Indian-Defense-Classical-Variation') + '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 Ne7 9. Ne1 Nd7 1-0', 'd4'],
];
const RES = ['win', 'win', 'resigned', 'timeout', 'win', 'checkmated', 'win', 'win', 'abandoned', 'win'];
const mk = (i, marcoWhite) => {
  const [pgn] = LINES[(i * 7 + (marcoWhite ? 1 : 0)) % LINES.length];
  const r = RES[(i * 3) % RES.length], marcoWins = r === 'win';
  const marco = { username: 'Marco', rating: 1480 + (i % 12) * 6, result: marcoWins ? 'win' : r === 'win' ? 'win' : r };
  const rival = { username: 'Giulia', rating: 1500 + (i % 7) * 4, result: marcoWins ? 'resigned' : 'win' };
  return { url: 'https://www.chess.com/game/live/' + (900 + i), pgn, rules: 'chess', time_class: i % 3 ? 'blitz' : 'rapid', end_time: 1760000000 + i * 5000,
    white: marcoWhite ? marco : rival, black: marcoWhite ? rival : marco };
};
const games = Array.from({ length: 60 }, (_, i) => mk(i, i % 2 === 0));
const PGN = LINES[0][0];
const REVIEW = { ...mk(1, false), pgn: PGN, white: { username: 'Giulia', rating: 1500, result: 'win' }, black: { username: 'Marco', rating: 1492, result: 'resigned' }, url: 'https://www.chess.com/game/live/9999', end_time: 1769000000 };
games.unshift(REVIEW);

const CAP = (t, s) => `<div style="position:fixed;left:60px;top:300px;width:560px;font:700 44px/1.15 system-ui;color:#fff">${t}<div style="font:400 22px/1.4 system-ui;color:#b8bcf0;margin-top:18px">${s}</div></div>`;
const BG = 'html{background:radial-gradient(circle at 20% 30%,#3b2f8f,#0e1030 60%)!important}body{max-width:440px;margin:0 60px 0 auto!important;background:var(--bg);box-shadow:0 0 60px #000a;min-height:100vh}.tabbar{left:auto!important;right:72px!important;width:416px!important}';

(async () => {
  const ctx = await chromium.launchPersistentContext('/tmp/cks-profile', { headless: false, viewport: { width: 1280, height: 800 }, locale: process.env.LOC || 'it-IT',
    args: ['--headless=new', '--no-sandbox', `--disable-extensions-except=${dir}`, `--load-extension=${dir}`] });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker'); const id = sw.url().split('/')[2];
  await ctx.route('https://api.chess.com/**', (r) => {
    const u = r.request().url(), j = (o) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.endsWith('/archives')) return j({ archives: ['https://api.chess.com/pub/player/marco/games/2026/12'] });
    if (u.includes('/games/')) return j({ games });
    if (u.endsWith('/stats')) return j({ chess_blitz: { last: { rating: 1512 }, best: { rating: 1620 }, record: { win: 410, loss: 380, draw: 40 } }, chess_rapid: { last: { rating: 1560 }, best: { rating: 1601 }, record: { win: 120, loss: 98, draw: 10 } } });
    return j({ username: 'Marco', title: null, joined: 1500000000, last_online: 1765000000, status: 'basic', country: 'https://api.chess.com/pub/country/IT', followers: 12 });
  });
  const page = await ctx.newPage();
  await page.emulateMedia({ colorScheme: process.env.SCHEME || 'dark' });
  const open = async () => { await page.goto(`chrome-extension://${id}/sidepanel.html`); await page.addStyleTag({ content: BG }); };
  const cap = (t, s) => page.evaluate((h) => document.body.insertAdjacentHTML('beforeend', h), CAP(t, s));
  const shot = (n) => page.screenshot({ path: path.join(process.env.OUT || outDir, n) });

  await open();
  if (process.env.FULL) { await page.click('#btn-settings'); await page.waitForSelector('#engine-sel:not([hidden])'); await page.selectOption('#engine-kind', 'full'); await page.click('#btn-settings'); }
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li');
  await page.click('#game-list li:nth-child(1)');
  await page.waitForFunction(() => document.getElementById('bar').style.width === '100%', null, { timeout: 120000 });
  await page.locator('#moves .mv').nth(10).click();
  if (process.env.DEBUG_DEPTH) console.log('DEPTH', (await page.innerText('#best')).replace(/\n+/g, ' | '));
  await page.evaluate(() => { document.getElementById('graph').scrollIntoView({ block: 'start' }); window.scrollBy(0, -150); });
  await cap('Le mosse migliori, in ordine', 'Analisi con Stockfish 19 sulle tue partite finite: frecce, valutazione e varianti.');
  await shot('1-analisi.png');

  await page.evaluate(() => { document.querySelectorAll('div[style*="position:fixed"]').forEach((e) => e.remove()); document.getElementById('best').scrollIntoView({ block: 'start' }); window.scrollBy(0, -150); });
  await cap('Errori, tattiche e matti mancati', 'Svista, pezzi in presa, occasioni mancate e mosse brillanti. Esporta il PGN annotato.');
  await shot('2-errori.png');
  { const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-share')]); await dl.saveAs(path.join(process.env.OUT || outDir, 'share-example.png')); }

  await open();
  await page.click('[data-tab=scout]'); await page.fill('#opp', 'Marco'); await page.click('#btn-scout');
  await page.waitForSelector('.tips'); await page.evaluate(() => window.scrollTo(0, 0));
  await cap('Studia il tuo avversario', 'Profilo, rating, forma recente e consigli automatici dai dati pubblici.');
  await shot('3-scouting.png');

  await page.evaluate(() => { document.querySelectorAll('div[style*="position:fixed"]').forEach((e) => e.remove()); const d=[...document.querySelectorAll('details.card')].find((h) => /Repertorio|Repertoire/.test(h.textContent)); d.open = true; d.scrollIntoView({ block: 'start' }); window.scrollBy(0, -150); });
  await cap('Il suo repertorio di aperture', 'Prima mossa, risposte a 1.e4 e 1.d4, linee più giocate e punteggio.');
  await shot('4-repertorio.png');
  await open();
  await page.click('[data-tab=scout]'); await page.fill('#opp', 'Marco'); await page.click('#btn-scout');
  await page.waitForSelector('.lineprev'); await page.click('.lineprev summary');
  await page.evaluate(() => { const d = document.querySelector('.lineprev'); d.closest('.card').scrollIntoView({ block: 'start' }); window.scrollBy(0, -150); });
  await cap('Piano di preparazione', 'Cosa giocare contro di lui, cosa aspettarti e come usare il suo clock.');
  await page.waitForTimeout(900);
  await shot('6-piano.png');

  // Progressi: dati dimostrativi + partita realmente analizzata sopra
  await page.evaluate(async () => {
    const ops = ['Italian Game', 'Sicilian Defense', 'French Defense', 'Queens Gambit'];
    const accs = [64, 61, 70, 66, 72, 69, 75, 71, 78, 74, 80];
    const recs = accs.map((a, i) => ({ id: 'demo' + i, me: 'giulia', t: 1760000000 + i * 86400, white: i % 2 === 0, tc: i % 3 ? 'blitz' : 'rapid', opp: 'x', score: a > 68 ? 1 : i % 4 === 0 ? 0.5 : 0, result: 'win', acc: a, moves: 32, opening: ops[i % 4], eg: i % 3 === 2 ? null : { type: i % 2 ? 'rook' : 'pawn', ply: 60, loss: 2.5 + (i % 4), n: 12 },
      ph: { opening: 1.2 + (i % 3) * 0.3, middle: 5.5 - i * 0.2, end: 3 + (i % 2) }, k: { blunder: i % 3 === 0 ? 1 : 0, mistake: 1 + (i % 2), inacc: 2, brill: i % 5 === 0 ? 1 : 0 } }));
    const { 'st:records': old = [] } = await chrome.storage.local.get('st:records');
    await chrome.storage.local.set({ 'st:records': [...old, ...recs] });
  });
  await open();
  await page.click('[data-tab=progress]'); await page.waitForSelector('#prog-out .card');
  await page.evaluate(() => window.scrollTo(0, 0));
  await cap('Misura i tuoi progressi', 'Precisione nel tempo, fase in cui perdi più punti e aperture da sistemare.');
  await page.waitForTimeout(1200);
  await shot('5-progressi.png');
  if (process.env.DEBUG_TXT) console.log((await page.innerText('#prog-out')).replace(/\n+/g, ' | '));
  await ctx.close();
})().catch((e) => { console.error(e); process.exit(1); });
