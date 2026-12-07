// Immagine di riepilogo da condividere. shareData è pura (testabile); drawShare usa solo l'API Canvas 2D.
import { accuracy, winPct, evalWhite } from './analysis.js';
import { openingName } from './scouting.js';

export function shareData(R, cl) {
  const ac = accuracy(R, cl);
  const counts = (par) => {
    const k = { brill: 0, blunder: 0, mistake: 0, inacc: 0 };
    cl.forEach((c, i) => { if (!c || i % 2 !== par) return; if (c.tactic && c.tactic.type === 'brilliant') k.brill++; else if (k[c.cls] !== undefined) k[c.cls]++; });
    return k;
  };
  const w = R.g.white, b = R.g.black;
  const series = R.fens.map((_, i) => (R.an[i] !== undefined ? winPct(evalWhite(R, i)) : 50));
  const marks = [];
  cl.forEach((c, i) => { if (c && (c.cls === 'blunder' || c.cls === 'mistake')) marks.push({ i: i + 1, par: i % 2 }); });
  return {
    white: { name: w.username, rating: w.rating, acc: ac.w, k: counts(0) }, black: { name: b.username, rating: b.rating, acc: ac.b, k: counts(1) },
    result: w.result === 'win' ? '1–0' : b.result === 'win' ? '0–1' : '½–½', tc: R.g.time_class || '', opening: openingName(R.g),
    date: R.g.end_time || 0, series, marks, meWhite: !!R.white,
  };
}

const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const accColor = (a) => (a >= 85 ? '#8fc552' : a >= 70 ? '#f2c231' : a >= 55 ? '#f08a3c' : '#e5534b');

export function drawShare(c, d, logo, L) {
  const W = 1080, H = 1080, F = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0e1030'); g.addColorStop(1, '#3a2a8f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.05; c.fillStyle = '#fff';
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) c.fillRect(x * 135, y * 135, 135, 135);
  c.globalAlpha = 1;
  // intestazione
  if (logo) { c.save(); rr(c, 60, 52, 84, 84, 20); c.clip(); c.drawImage(logo, 60, 52, 84, 84); c.restore(); }
  c.fillStyle = '#ffd666'; c.font = `800 52px ${F}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('ChessKing', 164, 94);
  c.fillStyle = '#b8bcf0'; c.font = `500 26px ${F}`; c.textAlign = 'right';
  c.fillText([d.tc && d.tc[0].toUpperCase() + d.tc.slice(1), d.date ? new Date(d.date * 1000).toLocaleDateString(L.locale) : ''].filter(Boolean).join(' · '), 1020, 94);
  // giocatori
  const pl = (p, x, al, white) => {
    c.textAlign = al; c.fillStyle = '#fff'; c.font = `700 44px ${F}`; c.fillText(p.name.slice(0, 16), x, 210);
    c.fillStyle = '#b8bcf0'; c.font = `500 28px ${F}`; c.fillText((white ? '○ ' : '● ') + (p.rating || ''), x, 252);
  };
  pl(d.white, 60, 'left', true); pl(d.black, 1020, 'right', false);
  c.textAlign = 'center'; c.fillStyle = '#ffd666'; c.font = `800 72px ${F}`; c.fillText(d.result, 540, 226);
  // anelli di precisione
  const ring = (cx, cy, p, name) => {
    c.lineWidth = 22; c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(cx, cy, 110, 0, Math.PI * 2); c.stroke();
    if (p !== null && p !== undefined) { c.strokeStyle = accColor(p); c.beginPath(); c.arc(cx, cy, 110, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p) / 100); c.stroke(); }
    c.fillStyle = '#fff'; c.font = `800 78px ${F}`; c.textAlign = 'center'; c.fillText(p === null || p === undefined ? '–' : String(p), cx, cy - 6);
    c.fillStyle = '#b8bcf0'; c.font = `600 26px ${F}`; c.fillText(L.acc, cx, cy + 52);
  };
  ring(250, 440, d.white.acc, d.white.name); ring(830, 440, d.black.acc, d.black.name);
  // conteggi
  const chip = (x, y, col, n, label) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.font = `700 30px ${F}`; c.textAlign = 'left'; c.fillText(`${n}`, x + 20, y); c.fillStyle = '#b8bcf0'; c.font = `500 24px ${F}`; c.fillText(label, x + 20 + c.measureText(`${n}`).width + 12 + 0, y + 1); };
  const row = (x, k) => { chip(x, 612, '#e5534b', k.blunder, L.blunder); chip(x, 656, '#f08a3c', k.mistake, L.mistake); chip(x + 215, 612, '#f2c231', k.inacc, L.inacc); chip(x + 215, 656, '#26c2a3', k.brill, L.brill); };
  row(70, d.white.k); row(580, d.black.k);
  // grafico valutazione
  const gx = 60, gy = 720, gw = 960, gh = 250;
  rr(c, gx, gy, gw, gh, 22); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
  c.save(); rr(c, gx, gy, gw, gh, 22); c.clip();
  const n = d.series.length, X = (i) => gx + (gw * i) / Math.max(1, n - 1), Y = (v) => gy + gh - (gh * v) / 100;
  c.beginPath(); c.moveTo(X(0), gy + gh); d.series.forEach((v, i) => c.lineTo(X(i), Y(v))); c.lineTo(X(n - 1), gy + gh); c.closePath();
  c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
  c.strokeStyle = '#ffd666'; c.lineWidth = 4; c.beginPath(); d.series.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)))); c.stroke();
  c.strokeStyle = 'rgba(14,16,48,.5)'; c.lineWidth = 2; c.setLineDash([8, 8]); c.beginPath(); c.moveTo(gx, Y(50)); c.lineTo(gx + gw, Y(50)); c.stroke(); c.setLineDash([]);
  d.marks.forEach((m) => { if (m.i < n) { c.fillStyle = '#e5534b'; c.beginPath(); c.arc(X(m.i), Y(d.series[m.i]), 8, 0, Math.PI * 2); c.fill(); } });
  c.restore();
  // piè di pagina
  c.textAlign = 'left'; c.fillStyle = '#b8bcf0'; c.font = `500 26px ${F}`; c.fillText(d.opening || '', 60, 1022);
  c.textAlign = 'right'; c.fillText(L.footer, 1020, 1022);
}

export function renderShareBlob(d, L, logoSrc) {
  return new Promise((resolve, reject) => {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1080;
    const img = new Image();
    const done = (ok) => { drawShare(cv.getContext('2d'), d, ok ? img : null, L); cv.toBlob((b) => (b ? resolve(b) : reject(new Error('blob'))), 'image/png'); };
    img.onload = () => done(true); img.onerror = () => done(false); img.src = logoSrc;
  });
}
