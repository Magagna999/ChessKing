// Logica pura di valutazione mosse (nessuna dipendenza dal DOM / dal motore).
export const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

// cp dal punto di vista del bianco per la posizione i. an[i]: array MultiPV (side-to-move pov), null = terminale.
export function evalWhite(R, i) {
  const a = R.an[i];
  const turn = R.fens[i].split(' ')[1];
  if (!a) {
    if (i === R.fens.length - 1 && R.finalMate) return turn === 'w' ? -10000 : 10000;
    return 0;
  }
  if (!a.length) return 0;
  return turn === 'w' ? a[0].cp : -a[0].cp;
}

const CLS = [[2, 'best', 'Ottima'], [5, 'good', 'Buona'], [10, 'inacc', 'Imprecisione'], [20, 'mistake', 'Errore'], [101, 'blunder', 'Svista']];

// Classifica la mossa i (da fens[i] a fens[i+1]).
export function classify(R, i) {
  const a = R.an[i], b = R.an[i + 1];
  if (!a || !a.length || b === undefined) return null;
  const turn = R.fens[i].split(' ')[1];
  const sign = turn === 'w' ? 1 : -1;
  const before = winPct(a[0].cp);
  const after = winPct(sign * evalWhite(R, i + 1));
  const loss = Math.max(0, before - after);
  const played = R.hist[i];
  const uci = played.from + played.to + (played.promotion || '');
  const isTop = a[0].pv[0] === uci;
  const c = isTop ? CLS[0] : CLS.find((x) => loss <= x[0]);
  const missedMate = !isTop && a[0].mate !== null && a[0].mate > 0 && !(a.some((l) => l.pv[0] === uci && l.mate !== null && l.mate > 0));
  return {
    loss, isTop, missedMate,
    acc: Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)),
    cls: c[1], label: isTop ? 'Migliore' : c[2],
  };
}

// Quanti dei primi plies sono "di teoria": mosse entro 5% di perdita nelle prime `maxPlies` mosse.
export function bookPlies(R, maxPlies = 8) {
  let n = 0;
  for (let i = 0; i < Math.min(maxPlies, R.hist.length); i++) {
    const c = classify(R, i);
    if (!c || c.loss > 5) break;
    n++;
  }
  return n;
}

export function accuracy(R, cl) {
  const mine = { w: [], b: [] };
  cl.forEach((c, i) => { if (c) mine[i % 2 === 0 ? 'w' : 'b'].push(c.acc); });
  const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
  return { w: avg(mine.w), b: avg(mine.b) };
}
