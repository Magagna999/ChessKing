import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { withPanel, setStore, getStore } from './helpers.mjs';

const T = { timeout: 150000 };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

for (const scheme of ['dark', 'light']) for (const lang of ['it', 'en', 'es', 'de', 'fr']) {
  test(`smoke ${scheme}/${lang}: schede, traduzioni e nessun errore`, T, () => withPanel(async ({ page, errors, reload }) => {
    await setStore(page, { lang }); await reload();
    for (const tab of ['game', 'scout', 'progress', 'train']) { await page.click(`[data-tab=${tab}]`); assert.equal(await page.isVisible(`#tab-${tab}`), true, tab); }
    const raw = await page.evaluate(() => [...document.querySelectorAll('[data-i18n],[data-i18n-ph]')].filter((e) => /^[a-z]+\.[a-zA-Z.]+$/.test((e.textContent || e.placeholder).trim())).length);
    assert.equal(raw, 0, 'chiavi non tradotte visibili');
    await page.fill('#me', 'x'); await page.dispatchEvent('#me', 'change');
    await page.click('[data-tab=game]'); await page.click('#btn-refresh');
    await page.waitForFunction(() => document.getElementById('game-list').children.length > 0);
    assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
    assert.deepEqual(errors, []);
  }, { lang, scheme }));
}

// Test indipendenti (ognuno ha il suo profilo Chromium): ne girano 2 alla volta.
describe('e2e', { concurrency: 2 }, () => {
// Attende che il testo di un elemento corrisponda (le viste si aggiornano in modo asincrono: niente letture immediate).
const until = (page, sel, re) => page.waitForFunction(([q, src]) => new RegExp(src).test(document.querySelector(q)?.textContent || ''), [sel, re.source], { timeout: 10000 });

test('API che rifiuta (403): messaggio d’errore, nessuna eccezione', T, () => withPanel(async ({ page, errors }) => {
  await page.fill('#me', 'x'); await page.dispatchEvent('#me', 'change'); await page.click('#btn-refresh');
  await page.waitForFunction(() => document.getElementById('game-status').textContent.length > 0);
  assert.match(await page.innerText('#game-status'), /chess\.com/);
  assert.deepEqual(errors, []);
}, { mock: { status: 403 } }));

test('analisi completa: precisione, mosse migliori, PGN, immagine e statistiche', T, () => withPanel(async ({ page, errors }) => {
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li');
  await page.click('#game-list li:nth-child(1)');
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });
  assert.equal(await page.locator('#acc .accbox').count(), 2);
  assert.ok(await page.locator('#best li').count() >= 3);
  assert.ok(await page.locator('#mistakes li').count() >= 1);
  const [pgn] = await Promise.all([page.waitForEvent('download'), page.click('#btn-pgn')]);
  const txt = readFileSync(await pgn.path(), 'utf8');
  assert.match(txt, /\[Annotator "ChessKing"\]/); assert.match(txt, /\[%eval /);
  const [img] = await Promise.all([page.waitForEvent('download'), page.click('#btn-share')]);
  const png = readFileSync(await img.path());
  assert.equal(png.subarray(1, 4).toString(), 'PNG'); assert.ok(png.length > 20000);
  // statistiche ed esercizi registrati
  await page.waitForFunction(async () => ((await chrome.storage.local.get('st:records'))['st:records'] || []).length === 1);
  await page.click('[data-tab=progress]'); await page.waitForSelector('#prog-out .card');
  assert.match(await page.innerText('#prog-out'), /1 partite? analizzat/i);
  assert.ok(((await getStore(page, 'tr:items')) || []).length >= 1, 'esercizi creati dagli errori');
  assert.deepEqual(errors, []);
}));

test('scouting: consigli, piano di preparazione e anteprima linea', T, () => withPanel(async ({ page, errors }) => {
  await page.click('[data-tab=scout]'); await page.fill('#opp', 'Marco'); await page.click('#btn-scout');
  await page.waitForSelector('.tips');
  assert.ok(await page.locator('.tips li').count() >= 1);
  await page.waitForSelector('.lineprev'); await page.click('.lineprev summary');
  await page.waitForSelector('.lineprev .mini img');
  assert.ok(await page.locator('.lineprev .mini img').count() >= 10);
  assert.deepEqual(errors, []);
}));

test('sicurezza: dati di chess.com con HTML non vengono eseguiti', T, () => withPanel(async ({ page, errors }) => {
  await page.click('[data-tab=scout]'); await page.fill('#opp', 'Marco'); await page.click('#btn-scout');
  await page.waitForSelector('.hero h3');
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.equal(await page.locator('.hero img[src="x"]').count(), 0);
  assert.match(await page.innerText('.hero h3'), /<img src=x/);
  assert.deepEqual(errors, []);
}, { mock: { profile: { username: '<img src=x onerror="window.__xss=1">', title: '<b>GM</b>', name: '<script>window.__xss=2</script>' } } }));

test('allenamento: risposta giusta da tastiera, sbagliata con il mouse, riepilogo e ripasso', T, () => withPanel(async ({ page, errors, reload }) => {
  const base = { me: 'giulia', ev: '+0.30', loss: 14, ply: 10, opp: 'marco', t: 1, box: 0, due: 0, tactic: null, missedMate: false };
  await setStore(page, { me: 'Giulia', 'tr:items': [
    { ...base, id: 'a:0', fen: START, white: true, good: ['e2e4', 'd2d4'], bestSan: 'e4', played: 'a2a3', playedSan: 'a3' },
    { ...base, id: 'b:1', fen: AFTER_E4, white: false, good: ['e7e5'], bestSan: 'e5', played: 'a7a6', playedSan: 'a6', loss: 20 }] });
  await reload(); await page.click('[data-tab=train]'); await page.click('#t-start');
  const sq = async (name, flip) => { const f = 'abcdefgh'.indexOf(name[0]), r = +name[1] - 1; await page.click(`#tboard > div:nth-child(${(flip ? r : 7 - r) * 8 + (flip ? 7 - f : f) + 1})`); };
  // 1° (perdita maggiore): nero, da tastiera
  await until(page, '#tfind', /Nero/);
  for (const s of ['e7', 'e5']) { await page.focus(`#tboard [data-sq=${s}]`); await page.keyboard.press('Enter'); }
  await until(page, '#tfeed', /Esatto/);
  await page.click('#t-next');
  // 2°: bianco, mossa sbagliata col mouse
  await until(page, '#tfind', /Bianco/);
  await sq('a2', false); await sq('a3', false);
  await until(page, '#tfeed', /Non è questa/);
  await page.click('#t-next');
  await until(page, '#train-home', /1 su 2/);
  await until(page, '#train-home', /1 giorno di fila/);   // serie di allenamento
  assert.match(await page.textContent('#train-home'), /Oggi 2\/5/);
  const items = await getStore(page, 'tr:items');
  assert.equal(items.find((x) => x.id === 'b:1').box, 1);
  assert.equal(items.find((x) => x.id === 'a:0').box, 0);
  assert.deepEqual(errors, []);
}));

test('progressi: riepilogo con dati salvati e azzeramento', T, () => withPanel(async ({ page, errors, reload }) => {
  const recs = [64, 61, 70, 66, 72, 69].map((a, i) => ({ id: 'd' + i, me: 'giulia', t: i, white: i % 2 === 0, tc: 'blitz', opp: 'x', score: a > 65 ? 1 : 0, acc: a, moves: 30, opening: 'Italian Game',
    eg: { type: 'rook', ply: 50, loss: 3, n: 10 }, ph: { opening: 1, middle: 6, end: 3 }, k: { blunder: 1, mistake: 1, inacc: 2, brill: 0 } }));
  await setStore(page, { me: 'Giulia', 'st:records': recs }); await reload();
  await page.click('[data-tab=progress]'); await page.waitForSelector('#prog-out .card');
  const txt = await page.innerText('#prog-out');
  assert.match(txt, /6 partite analizzate/i); assert.match(txt, /Mediogioco/); assert.match(txt, /Finale di torri/); assert.match(txt, /Italian Game/);
  page.on('dialog', (d) => d.accept());
  await page.click('#btn-reset'); await page.waitForSelector('#prog-empty:not([hidden])');
  assert.equal(await getStore(page, 'st:records'), undefined);
  assert.deepEqual(errors, []);
}));

test('lingua: il cambio si salva e sopravvive al ricaricamento', T, () => withPanel(async ({ page, errors }) => {
  const label = () => page.locator('[data-tab=scout]').innerText();
  const it = await label();
  await page.click('#btn-settings');
  assert.equal(await page.isVisible('#tab-settings'), true);
  await Promise.all([page.waitForEvent('load'), page.selectOption('#lang', 'en')]);
  await page.waitForSelector('body[data-ready]', { state: 'attached' });
  assert.equal(await getStore(page, 'lang'), 'en');
  assert.equal(await page.inputValue('#lang'), 'en');
  assert.notEqual(await label(), it);
  await page.reload(); await page.waitForSelector('body[data-ready]', { state: 'attached' });
  await page.click('#btn-settings');
  assert.equal(await page.inputValue('#lang'), 'en');
  await page.click('#btn-settings');
  assert.equal(await page.isVisible('#tab-game'), true); // il secondo clic torna alla scheda precedente
  assert.deepEqual(errors, []);
}));

test('tema scacchiera e pulsante Lichess dopo un’analisi', T, () => withPanel(async ({ ctx, page, errors, reload }) => {
  await ctx.route('https://lichess.org/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>lichess</title>' }));
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li');
  await page.click('#game-list li:nth-child(1)');
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });

  await page.click('#btn-settings'); await page.click('#themes button[data-b=blue]'); await page.click('#btn-settings');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.board), 'blue');
  assert.equal(await getStore(page, 'board'), 'blue');
  await reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.board), 'blue');

  // il ricaricamento riporta alla lista: riapre la partita (analisi in cache) e prova Lichess
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li'); await page.click('#game-list li:nth-child(1)');
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });
  const [tab] = await Promise.all([ctx.waitForEvent('page'), page.click('#btn-lichess')]);
  await tab.waitForURL(/lichess\.org/, { timeout: 5000 }).catch(() => {});
  assert.match(tab.url(), /lichess\.org|chrome-error/); // la rete è simulata: basta che la scheda si apra
  assert.ok((await page.innerText('#game-status')).length > 0);
  assert.deepEqual(errors, []);
}));

test('dati: esporta, azzera e reimporta il backup', T, () => withPanel(async ({ page, errors, reload }) => {
  const recs = [64, 70, 66].map((a, i) => ({ id: 'd' + i, me: 'giulia', t: i, white: true, tc: 'blitz', opp: 'x', score: 1, acc: a, moves: 30, opening: 'Italian Game', ph: { opening: 1, middle: 2, end: 3 }, k: { blunder: 0, mistake: 0, inacc: 0, brill: 0 } }));
  await setStore(page, { me: 'Giulia', 'st:records': recs, 'tr:items': [{ id: 'x1', me: 'giulia', t: 1, box: 2 }] }); await reload();
  await page.click('[data-tab=progress]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btn-export')]);
  assert.match(dl.suggestedFilename(), /^chessking-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await dl.path();
  await page.evaluate(() => chrome.storage.local.remove(['st:records', 'tr:items']));
  await page.setInputFiles('#file-import', file);
  await page.waitForFunction(() => /3/.test(document.getElementById('data-status').textContent));   // l'importazione è terminata
  assert.equal((await getStore(page, 'st:records')).length, 3);
  assert.equal((await getStore(page, 'tr:items'))[0].box, 2);
  assert.match(await page.innerText('#data-status'), /3/);
  // file sbagliato: messaggio d'errore, dati intatti
  const bad = path.join(path.dirname(file), 'bad.json'); writeFileSync(bad, '{"x":1}');
  await page.setInputFiles('#file-import', bad);
  await page.waitForFunction(() => document.getElementById('data-status').classList.contains('err'));
  assert.equal((await getStore(page, 'st:records')).length, 3);
  assert.deepEqual(errors, []);
}));

test('tastiera: elenco partite raggiungibile con Tab e apribile con Invio', T, () => withPanel(async ({ page, errors }) => {
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li');
  assert.equal(await page.getAttribute('#game-list li', 'role'), 'button');
  await page.focus('#game-list li:nth-child(1)');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#review:not([hidden])');
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });
  await page.waitForSelector('#mistakes li');
  assert.equal(await page.getAttribute('#mistakes li', 'tabindex'), '0');
  assert.deepEqual(errors, []);
}));

test('analisi: stima del tempo rimanente e annullamento', T, () => withPanel(async ({ page, errors }) => {
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li');
  await page.click('#game-list li:nth-child(1)');
  await page.waitForFunction(() => /rimanenti/.test(document.getElementById('prog-label').textContent), null, { timeout: 60000 });
  await page.click('#btn-cancel');
  assert.equal(await page.isVisible('#game-list'), true);
  assert.equal(await page.isVisible('#review'), false);
  assert.deepEqual(errors, []);
}));

test('analisi approfondita della posizione corrente a revisione completata', T, () => withPanel(async ({ page, errors }) => {
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li');
  await page.click('#game-list li:nth-child(1)');
  assert.equal(await page.isDisabled('#btn-deep'), true); // durante l'analisi non è disponibile
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });
  await page.click('#next'); await page.click('#next');
  await page.waitForFunction(() => !document.getElementById('btn-deep').disabled);
  await page.click('#btn-deep');
  await page.waitForFunction(() => /profondità|depth/i.test(document.getElementById('best').textContent), null, { timeout: 30000 });
  assert.equal(await page.isDisabled('#btn-deep'), true); // già approfondita
  assert.ok(await page.locator('#best li').count() >= 2);
  // barra compatta: compare quando la scacchiera esce dalla vista e riporta su con un clic
  assert.equal(await page.isVisible('#peek'), false);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForSelector('#peek', { state: 'visible' });
  assert.match(await page.innerText('#peek'), /Migliore:/);
  await page.click('#peek');
  await page.waitForSelector('#peek', { state: 'hidden' });
  assert.deepEqual(errors, []);
}));

test('prima apertura: il campo username è evidenziato finché non si scrive', T, () => withPanel(async ({ page, errors }) => {
  await page.waitForSelector('.account.attn');
  await page.fill('#me', 'Giulia');
  assert.equal(await page.locator('.account.attn').count(), 0);
  assert.deepEqual(errors, []);
}));

// Content script su pagine chess.com simulate (nessun accesso al sito vero): layout diversi, nessun errore.
const FIX = {
  '/game/live/9999': '<main><div class="player-component"><a class="user-username-component">Giulia</a></div><div class="player-component"><span data-test-element="user-tagline-username">Marco</span></div><div class="game-over-modal"></div></main>',
  '/game/live/8888': '<main><p>layout sconosciuto, nessun nome giocatore</p></main>',
  '/member/Marco': '<main><h1>Profilo</h1></main>',
};
test('content script: legge giocatori, ID partita e profilo dalle pagine, anche con layout ignoto', T, () => withPanel(async ({ ctx, page, errors }) => {
  await ctx.route('https://www.chess.com/**', (r) => { const p = new URL(r.request().url()).pathname; r.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><title>t</title>${FIX[p] || '<main></main>'}` }); });
  const info = async (path) => {
    const tab = await ctx.newPage(); await tab.goto('https://www.chess.com' + path);
    await tab.waitForLoadState('load');
    // il content script parte a document_idle: si ritenta finché risponde (nessuna attesa fissa)
    const r = await page.waitForFunction(async () => { const [t] = await chrome.tabs.query({ url: 'https://www.chess.com/*' }); try { return await chrome.tabs.sendMessage(t.id, { type: 'getPageInfo' }); } catch { return false; } }, null, { timeout: 15000, polling: 250 }).then((h) => h.jsonValue());
    await tab.close(); return r;
  };
  const g = await info('/game/live/9999');
  assert.deepEqual([g.gameId, g.gameType, g.players], ['9999', 'live', ['Giulia', 'Marco']]);
  const u = await info('/game/live/8888');
  assert.deepEqual([u.gameId, u.players], ['8888', []]);       // layout ignoto: nessun nome, ma nessun errore
  const p = await info('/member/Marco');
  assert.deepEqual([p.gameId, p.profileUser], [null, 'Marco']);
  assert.deepEqual(errors, []);
}));

test('analisi automatica: la partita aperta su chess.com, appena presente nell’archivio, viene analizzata da sola', T, () => withPanel(async ({ ctx, page, id, errors }) => {
  await ctx.route('https://www.chess.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>t</title><main><a class="user-username-component">Giulia</a><a class="user-username-component">Marco</a><div class="game-over-modal"></div></main>' }));
  const tab = await ctx.newPage(); await tab.goto('https://www.chess.com/game/live/9999'); await tab.waitForLoadState('load');
  const tabId = await page.evaluate(async () => (await chrome.tabs.query({ url: 'https://www.chess.com/*' }))[0].id);
  await setStore(page, { me: 'Giulia', auto: true });
  await page.goto(`chrome-extension://${id}/sidepanel.html?tabId=${tabId}`);       // il pannello osserva la scheda chess.com indicata
  await page.waitForSelector('#review:not([hidden])', { timeout: 60000 });          // l'analisi parte senza premere nulla
  assert.match(await page.innerText('#watch-text'), /archivio|analisi|trovata|found/i);
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });
  assert.equal(await page.locator('#acc .accbox').count(), 2);
  assert.deepEqual(errors, []);
}));

test('confronto con i maestri: spento di default, nessuna richiesta; acceso mostra le mosse dei maestri', T, () => withPanel(async ({ ctx, page, errors }) => {
  const asked = [];
  await ctx.route('https://explorer.lichess.ovh/**', (r) => {
    asked.push(r.request().url());
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ white: 60, draws: 30, black: 10,
      moves: [{ uci: 'e2e4', san: 'e4', white: 40, draws: 20, black: 10 }, { uci: 'd2d4', san: 'd4', white: 20, draws: 10, black: 0 }],
      topGames: [{ id: 'AbCd1234', white: { name: '<b>Kasparov</b>', rating: 2851 }, black: { name: 'Topalov', rating: 2700 }, year: 1999 }] }) });
  });
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('#btn-refresh'); await page.waitForSelector('#game-list li');
  await page.click('#game-list li:nth-child(1)');
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });
  assert.equal(await page.isHidden('#masters-sec'), true);
  assert.equal(asked.length, 0); // spento: nessuna posizione esce dal pannello
  // il permesso vero richiede una finestra di Chrome: qui lo simuliamo come «concesso»
  await page.evaluate(() => { chrome.permissions.request = async () => true; });
  await page.click('#btn-settings'); await page.click('#masters-on + .sw'); await page.click('#btn-settings');
  await page.waitForSelector('#masters .mlines li', { timeout: 15000 });
  assert.match(await page.textContent('#masters'), /e4/);
  assert.match(await page.textContent('#masters .mgames'), /<b>Kasparov<\/b>/); // il testo esterno è mostrato come testo, non come HTML
  assert.equal(await page.locator('#masters .mgames b').count(), 0);
  assert.ok(asked.length >= 1 && asked.every((u) => !/marco|giulia/i.test(u) && !/%200%20\d/.test(u))); // niente username né contatori
  await page.click('#btn-settings'); await page.click('#masters-on + .sw');
  assert.equal(await page.isHidden('#masters-sec'), true);
  assert.deepEqual(errors, []);
}));

test('schemi ricorrenti: compaiono nei progressi solo con abbastanza partite', T, () => withPanel(async ({ page, errors, reload }) => {
  const rec = (i) => ({ id: 'r' + i, me: 'giulia', t: 1000 + i, white: i % 2 === 0, tc: 'blitz', opp: 'x', score: 1, acc: 80, oppAcc: 70, moves: 40, eg: null, opening: 'Italian', ph: { opening: 1, middle: 6, end: 1 }, k: { blunder: 1, mistake: 0, inacc: 0, brill: 0 } });
  await setStore(page, { me: 'Giulia', 'st:records': Array.from({ length: 6 }, (_, i) => rec(i)) });
  await reload(); await page.click('[data-tab=progress]'); await page.waitForSelector('#prog-out .card');
  assert.doesNotMatch(await page.textContent('#prog-out'), /Cosa si ripete/);
  await setStore(page, { 'st:records': Array.from({ length: 16 }, (_, i) => rec(i)) });
  await reload(); await page.click('[data-tab=progress]'); await page.waitForSelector('#prog-out .card');
  const txt = await page.textContent('#prog-out');
  assert.match(txt, /Cosa si ripete/); assert.match(txt, /Mediogioco/i); assert.match(txt, /almeno una svista/);
  assert.deepEqual(errors, []);
}));

test('allenamento di oggi: al massimo 5 esercizi, mai più di 2 per partita', T, () => withPanel(async ({ page, errors, reload }) => {
  const base = { me: 'giulia', ev: '+0.30', loss: 14, ply: 10, opp: 'marco', t: 1, box: 0, due: 0, tactic: null, missedMate: false, fen: START, white: true, good: ['e2e4'], bestSan: 'e4', played: 'a2a3', playedSan: 'a3' };
  await setStore(page, { me: 'Giulia', 'tr:items': Array.from({ length: 9 }, (_, i) => ({ ...base, id: `g${i % 3}:${i}` })) });
  await reload(); await page.click('[data-tab=train]'); await page.click('#t-start');
  let seen = 0;
  while (await page.isVisible('#train-play') && seen < 12) { await page.click('#t-show'); seen++; await page.click('#t-next'); }
  assert.equal(seen, 5);
  assert.deepEqual(errors, []);
}));

test('impara questa linea: la linea di preparazione diventa esercizi', T, () => withPanel(async ({ page, errors }) => {
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('[data-tab=scout]'); await page.fill('#opp', 'Marco'); await page.click('#btn-scout');
  await page.waitForSelector('.lineprev');
  await page.click('.lineprev summary'); await page.click('.lineprev .learn');
  await page.waitForFunction(() => /Aggiunta/.test(document.querySelector('.lineprev .learn').textContent));
  const items = await getStore(page, 'tr:items');
  assert.ok(items.length >= 2 && items.every((x) => x.kind === 'line' && x.me === 'giulia' && x.good.length === 1));
  assert.deepEqual(errors, []);
}));

test('aperture: ricerca, anteprima, impara e link dall\'avversario', T, () => withPanel(async ({ page, errors }) => {
  await page.fill('#me', 'Giulia'); await page.dispatchEvent('#me', 'change');
  await page.click('[data-tab=openings]');
  await page.waitForSelector('.opfam');
  assert.ok((await page.locator('.opfam').count()) > 100);
  await page.fill('#op-q', 'Najdorf');
  await page.waitForSelector('#op-out .lineprev');
  await page.click('#op-out .lineprev summary');
  await page.waitForSelector('#op-out .lineprev .mini img');
  await page.click('#op-out .lineprev .learn[data-white="0"]');
  await page.waitForFunction(() => /Aggiunta/.test(document.querySelector('#op-out .learn[data-white="0"]').textContent));
  const items = await getStore(page, 'tr:items');
  assert.ok(items.length >= 2 && items.every((x) => x.kind === 'line' && x.book && x.white === false));
  // dall'avversario: il pulsante apre la scheda Aperture sulla variante
  await page.click('[data-tab=scout]'); await page.fill('#opp', 'Marco'); await page.click('#btn-scout');
  await page.waitForSelector('.opgo', { state: 'attached' });
  await page.evaluate(() => document.querySelectorAll('details.card').forEach((d) => { d.open = true; }));   // le aperture dell'avversario sono chiuse di default
  await page.waitForSelector('.opgo', { state: 'visible' });
  await page.click('.opgo >> nth=0');
  await page.waitForSelector('#op-back');
  assert.ok(await page.isVisible('#tab-openings'));
  assert.ok(await page.locator('#op-out details[open]').count() >= 1);
  assert.deepEqual(errors, []);
}));

test('barra delle schede: il nome della scheda attiva non è mai troncato (tutte le lingue)', T, async () => {
  for (const lang of ['it', 'en', 'es', 'de', 'fr']) {
    await withPanel(async ({ page, errors }) => {
      await page.evaluate((l) => chrome.storage.local.set({ lang: l }), lang); await page.reload(); await page.waitForSelector('body[data-ready]', { state: 'attached' });
      for (const tab of ['game', 'scout', 'progress', 'train', 'openings']) {
        await page.click(`.tab[data-tab=${tab}]`);
        const cut = await page.evaluate((n) => { const el = document.querySelector(`.tab[data-tab=${n}] span:last-child`); return el.scrollWidth > el.clientWidth || el.clientWidth === 0; }, tab);
        assert.equal(cut, false, `${lang}/${tab}`);
      }
      assert.deepEqual(errors, []);
    }, { lang });
  }
});

test('aperture: la guida scritta compare nella famiglia e nella lingua scelta', T, async () => {
  for (const [lang, re] of [['it', /L'idea/], ['en', /The idea/]]) {
    await withPanel(async ({ page, errors }) => {
      await page.evaluate((l) => chrome.storage.local.set({ lang: l }), lang); await page.reload(); await page.waitForSelector('body[data-ready]', { state: 'attached' });
      await page.click('[data-tab=openings]'); await page.waitForSelector('.opfam');
      await page.click('.opfam[data-fam="Ruy Lopez"]');
      await page.waitForSelector('#op-out .tips');
      assert.match(await page.innerText('#op-out .tips'), re);
      await page.click('#op-back'); await page.click('.opfam[data-fam="Queen\'s Gambit Declined"]');   // le «sorelle» usano la stessa guida
      await page.waitForSelector('#op-out .tips');
      assert.match(await page.innerText('#op-out .tips'), re);
      assert.deepEqual(errors, []);
    }, { lang });
  }
});

const SHORT = '[White "Ann"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
test('PGN incollato: partita non terminata rifiutata; terminata analizzata senza salvare statistiche', T, () => withPanel(async ({ page, errors }) => {
  await page.click('#more-src summary');
  await page.fill('#pgn-in', '[Result "*"]\n\n1. e4 e5 2. Nf3 *'); await page.click('#btn-pgn-go');
  assert.match(await page.textContent('#game-status'), /non è terminata/);
  await page.fill('#pgn-in', 'testo a caso'); await page.click('#btn-pgn-go');
  assert.match(await page.textContent('#game-status'), /PGN valido/);
  await page.fill('#pgn-in', SHORT); await page.click('#btn-pgn-go');
  await page.waitForFunction(() => document.getElementById('progress').classList.contains('done'), null, { timeout: 120000 });
  assert.equal(await page.isVisible('#review'), true);
  assert.equal((await getStore(page, 'st:records')) === undefined || (await getStore(page, 'st:records')).length === 0, true);   // di altri: niente statistiche
  assert.deepEqual(errors, []);
}));

test('Lichess: partite caricate solo dopo il permesso e riconosciute come tue', T, () => withPanel(async ({ ctx, page, errors }) => {
  const asked = [];
  await ctx.route('https://lichess.org/**', (r) => {
    asked.push(r.request().url());
    const j = { id: 'AbCd1234', variant: 'standard', speed: 'blitz', status: 'mate', winner: 'white', lastMoveAt: 1.76e12, pgn: '[White "Ann"]\n[Black "Bob"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0', players: { white: { user: { name: 'Ann' }, rating: 1700 }, black: { user: { name: 'Bob' }, rating: 1650 } } };
    r.fulfill({ status: 200, contentType: 'application/x-ndjson', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(j) + '\n' });
  });
  assert.equal(asked.length, 0);
  await page.evaluate(() => { chrome.permissions.request = async () => false; });
  await page.click('#more-src summary'); await page.fill('#lichess-user', 'Ann'); await page.click('#btn-lichess-games');
  assert.match(await page.textContent('#game-status'), /Permesso non concesso/); assert.equal(asked.length, 0);
  await page.evaluate(() => { chrome.permissions.request = async () => true; chrome.permissions.contains = async () => true; });
  await page.click('#btn-lichess-games'); await page.waitForSelector('#game-list li');
  assert.match(await page.textContent('#game-list li'), /Bob/);                  // l'avversario è Bob: «Ann» sono io
  assert.ok(asked.length === 1 && /user\/Ann\?/.test(asked[0]) && !/giulia/i.test(asked[0]));
  assert.deepEqual(errors, []);
}));

});
