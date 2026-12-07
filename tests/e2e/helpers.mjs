// Utilità per i test end-to-end: Chromium con l'estensione caricata e API di chess.com simulate.
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
export const EXT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../extension');

const H = (eco) => `[Event "Live Chess"]\n[White "Giulia"]\n[Black "Marco"]\n[ECOUrl "https://www.chess.com/openings/${eco}"]\n\n`;
const LINES = [
  H('Italian-Game-Two-Knights-Defense') + '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Nxd5 6. Nxf7 Kxf7 7. Qf3+ Ke6 8. Nc3 Nb4 9. O-O c6 10. d4 Kd7 11. Bf4 Bd6 12. Rad1 1-0',
  H('Sicilian-Defense-Najdorf-Variation') + '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7 1-0',
  H('French-Defense-Advance-Variation') + '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. Be2 cxd4 7. cxd4 Nh6 8. b3 Nf5 9. Bb2 Bd7 1-0',
  H('Queens-Gambit-Declined') + '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 1-0',
  H('Kings-Indian-Defense-Classical-Variation') + '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. O-O Nc6 8. d5 Ne7 9. Ne1 Nd7 1-0',
];
const RES = ['win', 'win', 'resigned', 'timeout', 'win', 'checkmated', 'win', 'win', 'abandoned', 'win'];
const mk = (i, marcoWhite) => {
  const r = RES[(i * 3) % RES.length], marcoWins = r === 'win';
  const marco = { username: 'Marco', rating: 1480 + (i % 12) * 6, result: marcoWins ? 'win' : r };
  const rival = { username: 'Giulia', rating: 1500 + (i % 7) * 4, result: marcoWins ? 'resigned' : 'win' };
  return { url: 'https://www.chess.com/game/live/' + (900 + i), pgn: LINES[(i * 7 + (marcoWhite ? 1 : 0)) % LINES.length], rules: 'chess', time_class: i % 3 ? 'blitz' : 'rapid',
    end_time: 1760000000 + i * 5000, white: marcoWhite ? marco : rival, black: marcoWhite ? rival : marco };
};
export const GAME_ID = '9999';
export const REVIEW = { ...mk(1, false), pgn: LINES[0], white: { username: 'Giulia', rating: 1500, result: 'win' }, black: { username: 'Marco', rating: 1492, result: 'resigned' }, url: `https://www.chess.com/game/live/${GAME_ID}`, end_time: 1769000000 };
export const GAMES = [REVIEW, ...Array.from({ length: 60 }, (_, i) => mk(i, i % 2 === 0))];

export async function mockApi(ctx, { profile = {}, status = 200 } = {}) {
  await ctx.route('https://api.chess.com/**', (r) => {
    const u = r.request().url(), j = (o) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
    if (status !== 200) return j({});
    if (u.endsWith('/archives')) return j({ archives: ['https://api.chess.com/pub/player/marco/games/2026/12'] });
    if (u.includes('/games/')) return j({ games: GAMES });
    if (u.endsWith('/stats')) return j({ chess_blitz: { last: { rating: 1512 }, best: { rating: 1620 }, record: { win: 410, loss: 380, draw: 40 } } });
    return j({ username: 'Marco', joined: 1500000000, last_online: 1765000000, status: 'basic', country: 'https://api.chess.com/pub/country/IT', followers: 12, ...profile });
  });
}

// Esegue fn({ ctx, page, id, errors }) con un profilo pulito; poi chiude e ripulisce.
export async function withPanel(fn, { lang = 'it', mock = {}, scheme = 'dark' } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'ck-e2e-'));
  const ctx = await chromium.launchPersistentContext(dir, { headless: false, viewport: { width: 440, height: 900 }, locale: lang === 'it' ? 'it-IT' : 'en-US',
    args: ['--headless=new', '--no-sandbox', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
  try {
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker');
    const id = sw.url().split('/')[2];
    await mockApi(ctx, mock);
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of (403|429)/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`chrome-extension://${id}/sidepanel.html`);
    await page.waitForSelector('body[data-ready]', { state: 'attached' });
    return await fn({ ctx, page, id, errors, reload: async () => { await page.reload(); await page.waitForSelector('body[data-ready]', { state: 'attached' }); } });
  } finally { await ctx.close(); rmSync(dir, { recursive: true, force: true }); }
}

export const setStore = (page, obj) => page.evaluate((o) => chrome.storage.local.set(o), obj);
export const getStore = (page, key) => page.evaluate((k) => chrome.storage.local.get(k).then((r) => r[k]), key);
