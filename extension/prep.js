// Piano di preparazione contro l'avversario (logica pura) a partire dal risultato di computeScout.
const wavg = (arr) => { const n = arr.reduce((s, e) => s + e.n, 0); return n ? { n, pct: arr.reduce((s, e) => s + e.n * e.pct, 0) / n } : null; };

export function prepPlan(r, { minN = 4 } = {}) {
  const rp = r && r.repertoire;
  if (!rp || r.sample < 15) return null;
  const plan = { asWhite: null, asBlack: null, pace: [] };

  // Io col bianco, lui col nero: scelgo 1.e4 o 1.d4 dove lui rende di meno.
  const vs = Object.entries(rp.blackVs).map(([f, arr]) => ({ f, a: wavg(arr), top: arr[0], arr })).filter((x) => x.a && x.a.n >= minN);
  if (vs.length) {
    vs.sort((a, b) => a.a.pct - b.a.pct);
    const best = vs[0];
    plan.asWhite = {
      move: best.f, n: best.a.n, pct: best.a.pct, other: vs[1] ? { move: vs[1].f, pct: vs[1].a.pct } : null,
      expect: best.arr.slice(0, 2).map((e) => ({ reply: e.key, n: e.n, share: e.share, pct: e.pct })),
      line: rp.linesBlack[0] || null,
    };
  }
  // Io col nero, lui col bianco: cosa aspettarmi e dove è più debole.
  const wf = rp.whiteFirst.filter((e) => e.n >= minN);
  if (wf.length) {
    const weak = wf.slice().sort((a, b) => a.pct - b.pct)[0];
    plan.asBlack = {
      expect: { move: wf[0].key, share: wf[0].share, n: wf[0].n, pct: wf[0].pct },
      weak: weak.key !== wf[0].key && weak.pct < 0.5 ? { move: weak.key, pct: weak.pct, n: weak.n } : null,
      line: rp.linesWhite[0] || null,
    };
  }
  const ck = r.clock;
  if (ck) {
    if (ck.troubleShare >= 0.4) plan.pace.push('zeit');
    else if (ck.quickShare >= 0.5) plan.pace.push('fast');
    if (ck.troubleShare <= 0.1 && ck.quickShare < 0.5) plan.pace.push('calm');
  }
  const to = r.lossHow && r.lossHow.timeout ? r.lossHow.timeout / Math.max(1, r.overall.l) : 0;
  if (to > 0.3 && !plan.pace.includes('zeit')) plan.pace.push('zeit');
  return plan.asWhite || plan.asBlack || plan.pace.length ? plan : null;
}

// "1.e4 e5 2.Nf3 Nc6" → ['e4','e5','Nf3','Nc6']
export const sansOfLine = (line) => String(line || '').split(/\s+/).map((x) => x.replace(/^\d+\./, '')).filter(Boolean);
