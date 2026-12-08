import { t } from './i18n.js';
// Componenti grafici (stringhe HTML/SVG pure, senza dipendenze dal DOM): icone, anelli, ciambelle, grafici.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  chart: '<path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-7"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  download: '<path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/>',
  first: '<path d="M7 5v14M18 6l-8 6 8 6z"/>',
  prev: '<path d="M15 6l-6 6 6 6"/>',
  next: '<path d="M9 6l6 6-6 6"/>',
  last: '<path d="M17 5v14M6 6l8 6-8 6z"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  swords: '<path d="M4 4l9 9M4 4v4M4 4h4M20 4l-9 9M20 4v4M20 4h-4M9 15l-4 4M15 15l4 4"/>',
  book: '<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10"/>',
  trend: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>',
  crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
};
export const icon = (n, size = 18, cls = '') =>
  `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

export const TC_ICON = { bullet: 'bolt', blitz: 'flame', rapid: 'clock', daily: 'sun' };

// Logo: re stilizzato.
export const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9bd25a"/><stop offset="1" stop-color="#5d8a34"/></linearGradient></defs><rect width="32" height="32" rx="8" fill="url(#lg)"/><path d="M16 5v4m-2-2h4M10 24h12l1-3H9zM11 21c-1-4 0-7 5-7s6 3 5 7" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';

// Avatar con iniziale e colore stabile.
export function avatar(name, size = 44) {
  let h = 0; for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return `<div class="avatar" style="width:${size}px;height:${size}px;background:linear-gradient(135deg,hsl(${hue} 55% 46%),hsl(${(hue + 40) % 360} 60% 34%));font-size:${Math.round(size * 0.45)}px">${esc(String(name).slice(0, 1).toUpperCase() || '?')}</div>`;
}

// Anello di precisione (0-100).
export function ring(value, { size = 64, label = '', color } = {}) {
  const r = 26, c = 2 * Math.PI * r, v = value == null ? 0 : Math.max(0, Math.min(100, value));
  const col = color || (v >= 85 ? 'var(--c-best)' : v >= 70 ? 'var(--c-good)' : v >= 55 ? 'var(--c-inacc)' : 'var(--c-blunder)');
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" class="ring-bg"/><circle cx="32" cy="32" r="${r}" class="ring-fg" stroke="${col}" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/></svg><b>${value == null ? '–' : Math.round(v)}</b>${label ? `<span>${esc(label)}</span>` : ''}</div>`;
}

// Ciambella V/P/S con percentuale al centro.
export function donut({ w, d, l }, { size = 104, center = '' } = {}) {
  const n = w + d + l || 1, R = 40, C = 2 * Math.PI * R;
  const seg = (v, col, off) => `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${col}" stroke-width="12" stroke-dasharray="${(C * v / n).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-C * off / n).toFixed(2)}" transform="rotate(-90 50 50)"/>`;
  return `<div class="donut" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${R}" fill="none" stroke="var(--surface-3)" stroke-width="12"/>${seg(w, 'var(--c-best)', 0)}${seg(d, 'var(--c-draw)', w)}${seg(l, 'var(--c-blunder)', w + d)}</svg><b>${esc(center)}</b></div>`;
}

// Barra V/P/S impilata.
export const wdlBar = (a, h = 8) => `<div class="wdl" style="height:${h}px" title="${t('u.wdl', { w: a.w, d: a.d, l: a.l })}"><i style="width:${a.n ? a.w / a.n * 100 : 0}%;background:var(--c-best)"></i><i style="width:${a.n ? a.d / a.n * 100 : 0}%;background:var(--c-draw)"></i><i style="width:${a.n ? a.l / a.n * 100 : 0}%;background:var(--c-blunder)"></i></div>`;

// Barra di punteggio 0..1 colorata in base al valore.
export const scoreBar = (p) => `<div class="sbar"><i style="width:${Math.round(p * 100)}%;background:${p >= 0.6 ? 'var(--c-best)' : p >= 0.45 ? 'var(--c-inacc)' : 'var(--c-blunder)'}"></i></div>`;

// Punti del grafico (utili ai test): x in [0,W], y in [0,H].
export function chartPoints(values, W, H, min, max) {
  const n = values.length, span = Math.max(1e-9, max - min);
  return values.map((v, i) => [n === 1 ? 0 : (W * i) / (n - 1), H - ((v - min) / span) * H]);
}

// Grafico a area: area chiara sopra la linea centrale = vantaggio del bianco, scura sotto.
export function evalChart(values, cur, marks = [], { W = 300, H = 84 } = {}) {
  if (!values.length) return `<svg viewBox="0 0 ${W} ${H}"></svg>`;
  const pts = chartPoints(values, W, H, 0, 100), mid = H / 2;
  const line = pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ');
  const area = `M0,${mid} L${pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' L')} L${pts[pts.length - 1][0].toFixed(1)},${mid} Z`;
  const cx = values.length > 1 ? (W * cur) / (values.length - 1) : 0;
  const dots = marks.map((m) => pts[m.i] ? `<circle cx="${pts[m.i][0].toFixed(1)}" cy="${pts[m.i][1].toFixed(1)}" r="2.6" fill="var(--c-${m.cls})" stroke="var(--surface)" stroke-width="1"/>` : '').join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${t('u.evoChart')}">
    <defs><clipPath id="up"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="dn"><rect x="0" y="${mid}" width="${W}" height="${mid}"/></clipPath></defs>
    <rect width="${W}" height="${H}" fill="var(--chart-bg)"/>
    <path d="${area}" fill="var(--chart-white)" clip-path="url(#up)"/><path d="${area}" fill="var(--chart-black)" clip-path="url(#dn)"/>
    <line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--border-strong)" stroke-dasharray="3 3"/>
    <polyline points="${line}" fill="none" stroke="var(--text)" stroke-opacity=".55" stroke-width="1.2" stroke-linejoin="round"/>
    ${dots}<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="0" y2="${H}" stroke="var(--accent-2)" stroke-width="1.5"/></svg>`;
}

// Mini grafico a linee con area sfumata (rating).
export function sparkArea(values, { W = 300, H = 70, color = 'var(--accent-2)', id = 'sp' } = {}) {
  if (values.length < 2) return '';
  const min = Math.min(...values), max = Math.max(...values), pad = Math.max(2, (max - min) * 0.12);
  const pts = chartPoints(values, W, H, min - pad, max + pad), line = pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ');
  const last = pts[pts.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" class="chart"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <path d="M0,${H} L${line.replace(/ /g, ' L')} L${W},${H} Z" fill="url(#${id})"/><polyline points="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.5" fill="${color}" stroke="var(--surface)" stroke-width="1.5"/></svg>`;
}

// Simboli delle classificazioni (badge sulla scacchiera).
export const BADGE = { best: ['★', 'best'], good: ['✓', 'good'], inacc: ['?!', 'inacc'], mistake: ['?', 'mistake'], blunder: ['??', 'blunder'], brill: ['!!', 'brill'] };

// Grafico del tempo speso per mossa: barre verso l'alto (bianco) e verso il basso (nero), scala radice.
export function timeChart(used, troubleFlags, cur, { W = 300, H = 90 } = {}) {
  if (!used || !used.length) return '';
  const n = used.length, bw = W / n, mid = H / 2, max = Math.max(1, ...used), sc = (v) => (Math.sqrt(v) / Math.sqrt(max)) * (mid - 3);
  const bars = used.map((v, i) => {
    const h = Math.max(0.8, sc(v)), x = i * bw, white = i % 2 === 0;
    const y = white ? mid - h : mid, col = troubleFlags[i] ? 'var(--c-blunder)' : white ? 'var(--text)' : 'var(--accent-2)';
    return `<rect data-ply="${i + 1}" x="${(x + bw * 0.12).toFixed(2)}" y="${y.toFixed(2)}" width="${Math.max(0.8, bw * 0.76).toFixed(2)}" height="${h.toFixed(2)}" rx="1" fill="${col}" fill-opacity="${white ? 0.8 : 0.9}"/>`;
  }).join('');
  const c = cur >= 1 && cur <= n ? `<rect x="${((cur - 1) * bw).toFixed(2)}" y="0" width="${bw.toFixed(2)}" height="${H}" fill="var(--accent-2)" fill-opacity=".14"/>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${t('u.timeChart')}"><rect width="${W}" height="${H}" fill="var(--chart-bg)"/>${c}<line x1="0" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--border-strong)"/>${bars}</svg>`;
}
