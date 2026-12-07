// Client per le API pubbliche di chess.com + calcolo del profilo avversario.
const API = 'https://api.chess.com/pub';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastCall = 0;
export class ApiError extends Error { constructor(status, path) { super(`chess.com ${status} su ${path}`); this.status = status; } }

// Richieste una alla volta e distanziate: l'API pubblica blocca i client troppo aggressivi.
async function get(path, { cache = false } = {}) {
  const key = 'cc:' + path;
  if (cache) { const c = (await chrome.storage.local.get(key))[key]; if (c) return c; }
  const wait = 350 - (Date.now() - lastCall);
  if (wait > 0) await sleep(wait);
  lastCall = Date.now();
  let r = await fetch(API + path, { headers: { Accept: 'application/json' } });
  if (r.status === 429) { await sleep(2000); lastCall = Date.now(); r = await fetch(API + path, { headers: { Accept: 'application/json' } }); }
  if (!r.ok) throw new ApiError(r.status, path);
  const j = await r.json();
  if (cache) { try { await chrome.storage.local.set({ [key]: j }); } catch { /* quota */ } }
  return j;
}
const lc = (s) => String(s).toLowerCase();

export async function getArchives(user) { return (await get(`/player/${lc(user)}/games/archives`)).archives; }

// Scarica dal mese più recente a ritroso, fermandosi appena ha `max` partite.
// I mesi conclusi vengono messi in cache (non cambiano più); il mese corrente no.
export async function recentGames(user, { months = 3, max = 300 } = {}) {
  const arch = (await getArchives(user)).slice(-months).reverse();
  const now = new Date(), cur = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const out = [];
  for (const url of arch) {
    const m = url.match(/\/(\d{4})\/(\d{2})$/);
    const d = await get(`/player/${lc(user)}/games/${m[1]}/${m[2]}`, { cache: `${m[1]}/${m[2]}` !== cur });
    out.push(...d.games.sort((a, b) => b.end_time - a.end_time));
    if (out.length >= max) break;
  }
  return out;
}

export function gameIdOf(g) { const m = (g.url || '').match(/(\d+)$/); return m ? m[1] : null; }

// ---------- Scouting ----------
const WIN = ['win'];
const DRAW = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
const score = (r) => (WIN.includes(r) ? 1 : DRAW.includes(r) ? 0.5 : 0);
const outcome = (r) => (WIN.includes(r) ? 'w' : DRAW.includes(r) ? 'd' : 'l');

function openingName(g) {
  const m = (g.pgn || '').match(/\[ECOUrl "[^"]*\/openings\/([^"]+)"\]/);
  if (!m) return 'Sconosciuta';
  const parts = m[1].split('-');
  const cut = parts.findIndex((p) => /\d/.test(p));
  return (cut > 0 ? parts.slice(0, cut) : parts).slice(0, 4).join(' ');
}
function plies(g) {
  const mv = (g.pgn || '').replace(/\{[^}]*\}/g, '').match(/\d+\.(?!\.)/g);
  return mv ? mv.length : 0;
}

export async function scout(user, onStatus = () => {}) {
  const u = lc(user);
  onStatus('Scarico profilo e statistiche…');
  const [profile, stats] = await Promise.all([get(`/player/${u}`), get(`/player/${u}/stats`).catch(() => ({}))]);
  onStatus('Scarico le partite recenti…');
  let games = [], warning = null;
  try { games = await recentGames(u, { months: 3, max: 300 }); }
  catch (e) {
    warning = e.status === 403 || e.status === 429
      ? 'chess.com ha rifiutato la richiesta delle partite (limite di frequenza). Riprova tra qualche minuto: profilo e rating sono comunque validi.'
      : 'Impossibile scaricare le partite recenti (' + e.message + ').';
  }
  games = games.filter((g) => g.rules === 'chess').slice(0, 300);

  const rows = games.map((g) => {
    const white = lc(g.white.username) === u;
    const me = white ? g.white : g.black, opp = white ? g.black : g.white;
    return { g, white, me, opp, res: me.result, o: outcome(me.result), opening: openingName(g), tc: g.time_class, plies: plies(g) };
  });

  const agg = (list) => {
    const n = list.length, w = list.filter((r) => r.o === 'w').length, d = list.filter((r) => r.o === 'd').length;
    return { n, w, d, l: n - w - d, pct: n ? (w + d / 2) / n : 0 };
  };
  const byOpening = (list) => {
    const m = {};
    list.forEach((r) => { (m[r.opening] ||= []).push(r); });
    return Object.entries(m).map(([name, l]) => ({ name, ...agg(l) })).sort((a, b) => b.n - a.n).slice(0, 5);
  };
  const tcs = {};
  rows.forEach((r) => { (tcs[r.tc] ||= []).push(r); });
  const timeClasses = Object.entries(tcs).map(([k, l]) => ({ k, ...agg(l), avgOpp: avg(l.map((r) => r.opp.rating)), avgMe: avg(l.map((r) => r.me.rating)) })).sort((a, b) => b.n - a.n);
  const lossHow = {}, winHow = {};
  rows.forEach((r) => { if (r.o === 'l') lossHow[r.res] = (lossHow[r.res] || 0) + 1; if (r.o === 'w') winHow[r.opp.result] = (winHow[r.opp.result] || 0) + 1; });

  const white = rows.filter((r) => r.white), black = rows.filter((r) => !r.white);
  const result = {
    profile, stats, warning, sample: rows.length,
    overall: agg(rows), asWhite: agg(white), asBlack: agg(black),
    openingsWhite: byOpening(white), openingsBlack: byOpening(black),
    // Aperture affrontate dall'avversario quando ha il nero = come risponde al tuo 1.e4/1.d4
    timeClasses, lossHow, winHow,
    form: rows.slice(0, 10).map((r) => r.o),
    avgPlies: avg(rows.map((r) => r.plies)),
    shortLosses: rows.filter((r) => r.o === 'l' && r.plies <= 20).length,
    avgOppDiff: avg(rows.map((r) => r.opp.rating - r.me.rating)),
    last: rows[0] ? rows[0].g.end_time : null,
  };
  result.tips = tips(result);
  return result;
}
function avg(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; }

function pct(x) { return Math.round(x * 100) + '%'; }
function tips(r) {
  const t = [];
  if (r.sample < 20) t.push('Campione piccolo (' + r.sample + ' partite): le tendenze sono poco affidabili.');
  const o = r.overall;
  if (r.sample >= 20) {
    if (r.asWhite.n >= 8 && r.asBlack.n >= 8) {
      const diff = r.asWhite.pct - r.asBlack.pct;
      if (Math.abs(diff) > 0.1) t.push(`Rende meglio col ${diff > 0 ? 'bianco' : 'nero'} (${pct(Math.max(r.asWhite.pct, r.asBlack.pct))} vs ${pct(Math.min(r.asWhite.pct, r.asBlack.pct))}): se puoi scegliere, il suo lato debole è il ${diff > 0 ? 'nero' : 'bianco'}.`);
    }
    const total = Object.values(r.lossHow).reduce((a, b) => a + b, 0);
    if (total >= 5) {
      const to = (r.lossHow.timeout || 0) / total, rs = (r.lossHow.resigned || 0) / total, mt = (r.lossHow.checkmated || 0) / total;
      if (to > 0.3) t.push(`Perde spesso a tempo (${pct(to)} delle sconfitte): tende a gestire male il clock, mantieni complessità e pressione.`);
      if (mt > 0.4) t.push(`Molte sconfitte per matto (${pct(mt)}): spesso trascura la sicurezza del re, cerca l'attacco.`);
      if (rs > 0.6) t.push('Abbandona facilmente nelle posizioni inferiori: un vantaggio solido spesso basta.');
    }
    if (r.shortLosses >= 3) t.push(`${r.shortLosses} sconfitte in ≤20 mosse: cade in trappole/attacchi precoci.`);
    if (r.avgPlies && r.avgPlies < 28) t.push('Partite mediamente brevi: stile aggressivo/tattico.');
    if (r.avgPlies > 45) t.push('Partite lunghe: stile posizionale, buon finale; evita semplificazioni senza vantaggio.');
  }
  const ow = r.openingsWhite[0], ob = r.openingsBlack[0];
  if (ow && ow.n >= 5) t.push(`Col bianco gioca soprattutto ${ow.name} (${ow.n} partite, ${pct(ow.pct)} di punteggio): preparati una linea contro di essa.`);
  if (ob && ob.n >= 5) t.push(`Col nero risponde spesso con ${ob.name} (${ob.n} partite, ${pct(ob.pct)}): valuta di evitarla o prepararti in anticipo.`);
  const weakW = r.openingsWhite.filter((x) => x.n >= 4).sort((a, b) => a.pct - b.pct)[0];
  if (weakW && weakW.pct < 0.4) t.push(`Con ${weakW.name} (bianco) ha solo ${pct(weakW.pct)}: è un suo punto debole.`);
  const weakB = r.openingsBlack.filter((x) => x.n >= 4).sort((a, b) => a.pct - b.pct)[0];
  if (weakB && weakB.pct < 0.4) t.push(`Con ${weakB.name} (nero) ha solo ${pct(weakB.pct)}: è un suo punto debole.`);
  const f = r.form, wins = f.filter((x) => x === 'w').length, loss = f.filter((x) => x === 'l').length;
  if (f.length >= 8 && loss >= 6) t.push('Forma recente negativa: possibile tilt, tende a giocare più nervosamente.');
  if (f.length >= 8 && wins >= 7) t.push('In grande forma recente: non sottovalutarlo.');
  if (r.profile.status && r.profile.status !== 'basic' && r.profile.status !== 'premium' && r.profile.status !== 'staff' && r.profile.status !== 'mod' && r.profile.status !== 'founder') {
    t.push('Stato account anomalo su chess.com: ' + r.profile.status + '.');
  }
  return t;
}
