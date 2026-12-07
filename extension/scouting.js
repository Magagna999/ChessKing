import { timeUsed, sideStats } from './clock.js';
const lc = (s) => String(s).toLowerCase();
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
// Mosse SAN di un PGN (senza intestazioni, commenti, varianti, numeri e risultato).
export function movesOf(pgn) {
  const body = String(pgn || '').replace(/^\s*(\[[^\]]*\]\s*)+/, '').replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ');
  return body.split(/\s+/).filter((t) => t && !/^\d+\.(\.\.)?$/.test(t) && !/^\d+\.{1,3}/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t) && !t.startsWith('$'));
}
export function fmtLine(m) { return m.map((x, i) => (i % 2 === 0 ? `${i / 2 + 1}.${x}` : x)).join(' '); }

function repertoire(rows) {
  const parsed = rows.map((r) => ({ r, m: movesOf(r.g.pgn) })).filter((x) => x.m.length >= 1);
  const group = (list, keyFn, topN) => {
    const m = new Map();
    list.forEach((x) => { const k = keyFn(x); if (k === null) return; const e = m.get(k) || { key: k, n: 0, w: 0, d: 0, l: 0 }; e.n++; e[x.r.o]++; m.set(k, e); });
    return [...m.values()].map((e) => ({ ...e, pct: (e.w + e.d / 2) / e.n })).sort((a, b) => b.n - a.n).slice(0, topN);
  };
  const W = parsed.filter((x) => x.r.white), B = parsed.filter((x) => !x.r.white);
  const share = (arr, total) => arr.map((e) => ({ ...e, share: total ? e.n / total : 0 }));
  const out = {
    whiteFirst: share(group(W, (x) => x.m[0], 4), W.length),
    linesWhite: share(group(W.filter((x) => x.m.length >= 6), (x) => fmtLine(x.m.slice(0, 6)), 5), W.length),
    linesBlack: share(group(B.filter((x) => x.m.length >= 6), (x) => fmtLine(x.m.slice(0, 6)), 5), B.length),
    blackVs: {},
  };
  ['e4', 'd4'].forEach((f) => {
    const sub = B.filter((x) => x.m[0] === f && x.m[1]);
    if (sub.length) out.blackVs[f] = share(group(sub, (x) => x.m[1], 3), sub.length);
  });
  return out;
}

// Gestione del tempo dell'avversario dai [%clk] dei suoi PGN (solo partite con orologio e cadenza a tempo).
export function clockProfile(rows) {
  const per = rows.map((r) => { const t = timeUsed(r.g.pgn); if (!t) return null; const s = sideStats(t, r.white ? 0 : 1); return s ? { s, t, r } : null; }).filter(Boolean);
  if (per.length < 5) return null;
  const moves = per.reduce((a, p) => a + p.s.moves, 0);
  const allUsed = per.flatMap((p) => p.t.used.filter((_, i) => i % 2 === (p.r.white ? 0 : 1)));
  return {
    games: per.length,
    avgUsed: allUsed.reduce((a, b) => a + b, 0) / (allUsed.length || 1),
    quickShare: allUsed.filter((u) => u < 2).length / (allUsed.length || 1),
    troubleShare: per.filter((p) => p.s.troubleMoves > 0).length / per.length,
    avgMinClockPct: per.reduce((a, p) => a + p.s.minClock / p.t.base, 0) / per.length,
    moves,
  };
}

// Scontri diretti (visti dal giocatore osservato) con `me` nel campione scaricato.
export function headToHead(rows, me) {
  if (!me) return null;
  const m = lc(me);
  const list = rows.filter((r) => lc(r.opp.username) === m);
  const n = list.length, w = list.filter((r) => r.o === 'w').length, d = list.filter((r) => r.o === 'd').length;
  return { n, scouted: { w, d, l: n - w - d }, games: list.slice(0, 5).map((r) => ({ o: r.o, white: r.white, tc: r.tc, t: r.g.end_time, url: r.g.url })) };
}

// Rating nel tempo sul ritmo più giocato (ordine cronologico).
export function ratingTrend(rows) {
  if (!rows.length) return null;
  const cnt = {};
  rows.forEach((r) => { cnt[r.tc] = (cnt[r.tc] || 0) + 1; });
  const tc = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
  const pts = rows.filter((r) => r.tc === tc && r.me.rating).map((r) => [r.g.end_time, r.me.rating]).sort((a, b) => a[0] - b[0]);
  if (pts.length < 2) return null;
  const first = pts[0][1], last = pts[pts.length - 1][1];
  return { tc, pts, first, last, delta: last - first, min: Math.min(...pts.map((p) => p[1])), max: Math.max(...pts.map((p) => p[1])) };
}

function plies(g) {
  const mv = (g.pgn || '').replace(/\{[^}]*\}/g, '').match(/\d+\.(?!\.)/g);
  return mv ? mv.length : 0;
}

// Calcolo puro (nessuna rete / nessuna API del browser): testabile con Node.
export function computeScout(user, games, profile, stats = {}, warning = null, me = null) {
  const u = lc(user);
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
  result.repertoire = repertoire(rows);
  result.h2h = headToHead(rows, me);
  result.clock = clockProfile(rows);
  result.ratingTrend = ratingTrend(rows);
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
  if (r.ratingTrend && r.ratingTrend.pts.length >= 15) {
    const d = r.ratingTrend.delta;
    if (d >= 40) t.push(`Rating in crescita nel ritmo ${r.ratingTrend.tc}: +${d} nel periodo.`);
    if (d <= -40) t.push(`Rating in calo nel ritmo ${r.ratingTrend.tc}: ${d} nel periodo.`);
  }
  const ck = r.clock;
  if (ck && ck.games >= 10) {
    if (ck.troubleShare >= 0.4) t.push(`Finisce spesso in zeitnot (${pct(ck.troubleShare)} delle partite sotto i 10 s): complica la posizione e mantieni il tuo tempo.`);
    else if (ck.troubleShare <= 0.1) t.push('Gestisce bene il tempo: raramente scende in zeitnot, il solo orologio non basterà.');
    if (ck.quickShare >= 0.5) t.push(`Gioca molto in fretta (${pct(ck.quickShare)} delle mosse in meno di 2 s): mosse inattese e posizioni complesse lo mettono in difficoltà.`);
  }
  const rp = r.repertoire;
  if (rp && r.sample >= 20) {
    const wf = rp.whiteFirst[0];
    if (wf && wf.share >= 0.5 && r.asWhite.n >= 10) t.push(`Col bianco apre con 1.${wf.key} nel ${pct(wf.share)} dei casi.`);
    Object.entries(rp.blackVs).forEach(([f, arr]) => {
      const top = arr[0];
      if (top && top.n >= 5 && top.share >= 0.5) t.push(`Contro 1.${f} il nero risponde ${top.key} nel ${pct(top.share)} dei casi (${top.n} partite, ${pct(top.pct)} di punteggio).`);
    });
  }
  const f = r.form, wins = f.filter((x) => x === 'w').length, loss = f.filter((x) => x === 'l').length;
  if (f.length >= 8 && loss >= 6) t.push('Forma recente negativa: possibile tilt, tende a giocare più nervosamente.');
  if (f.length >= 8 && wins >= 7) t.push('In grande forma recente: non sottovalutarlo.');
  if (r.profile.status && r.profile.status !== 'basic' && r.profile.status !== 'premium' && r.profile.status !== 'staff' && r.profile.status !== 'mod' && r.profile.status !== 'founder') {
    t.push('Stato account anomalo su chess.com: ' + r.profile.status + '.');
  }
  return t;
}
