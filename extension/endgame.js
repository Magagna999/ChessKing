// Riconoscimento del tipo di finale dal materiale (logica pura).
const VAL = { q: 9, r: 5, b: 3, n: 3 };
export function material(fen) {
  const cnt = { w: { q: 0, r: 0, b: 0, n: 0, p: 0 }, b: { q: 0, r: 0, b: 0, n: 0, p: 0 } };
  for (const ch of String(fen).split(' ')[0]) {
    const lo = ch.toLowerCase();
    if (cnt.w[lo] === undefined) continue;
    cnt[ch === lo ? 'b' : 'w'][lo]++;
  }
  const pieces = (s) => VAL.q * s.q + VAL.r * s.r + VAL.b * s.b + VAL.n * s.n;
  return { cnt, total: pieces(cnt.w) + pieces(cnt.b) };
}

// 'pawn' | 'rook' | 'queen' | 'bishop' | 'knight' | 'minor' | 'rookminor' | 'other'
export function endgameType(fen) {
  const { cnt } = material(fen);
  const s = ['q', 'r', 'b', 'n'].reduce((a, k) => { a[k] = cnt.w[k] + cnt.b[k]; return a; }, /** @type {Record<string, number>} */ ({}));
  const minors = s.b + s.n;
  if (!s.q && !s.r && !minors) return 'pawn';
  if (s.q && !s.r && !minors) return 'queen';
  if (!s.q && s.r && !minors) return 'rook';
  if (!s.q && !s.r && minors) return s.n === 0 ? 'bishop' : s.b === 0 ? 'knight' : 'minor';
  if (!s.q && s.r && minors) return 'rookminor';
  return 'other';
}

// Prima posizione (indice in fens, ≥ minPly) in cui il materiale non-pedone totale scende a `limit` o meno.
export function endgameStart(fens, { minPly = 20, limit = 20 } = {}) {
  for (let i = minPly; i < fens.length; i++) if (material(fens[i]).total <= limit) return i;
  return -1;
}
