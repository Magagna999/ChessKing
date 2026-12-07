// Contrasto WCAG AA (4.5:1 per il testo) per le coppie di colori usate nel pannello, in tema scuro e chiaro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../extension/sidepanel.css', import.meta.url), 'utf8');
const vars = (block) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const dark = vars(css.slice(css.indexOf(':root{'), css.indexOf('@media (prefers-color-scheme:light)')));
const lightStart = css.indexOf('@media (prefers-color-scheme:light)');
const light = { ...dark, ...vars(css.slice(lightStart, css.indexOf('}', css.indexOf('{', lightStart + 40) + 1))) };

const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const PAIRS = [['text', 'bg'], ['text', 'surface'], ['text', 'surface-2'], ['muted', 'bg'], ['muted', 'surface'], ['muted', 'surface-2'],
  ['accent-2', 'bg'], ['accent-2', 'surface'], ['accent-ink', 'accent'], ['accent-text', 'bg'], ['accent-text', 'surface']];

for (const [name, v] of [['scuro', dark], ['chiaro', light]]) {
  test(`contrasto AA tema ${name}`, () => {
    const low = PAIRS.filter(([f, b]) => v[f] && v[b] && ratio(v[f], v[b]) < 4.5).map(([f, b]) => `${f} su ${b}: ${ratio(v[f], v[b]).toFixed(2)}`);
    assert.deepEqual(low, []);
  });
}
