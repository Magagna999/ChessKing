import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { IT, EN } from '../extension/locales/index.js';
import { t, setLang, detectLang } from '../extension/i18n.js';

const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('stesse chiavi in it ed en', () => {
  assert.deepEqual(Object.keys(IT).sort(), Object.keys(EN).sort());
});
test('stessi segnaposto in it ed en', () => {
  for (const k of Object.keys(IT)) assert.equal(ph(EN[k]), ph(IT[k]), k);
});
test('ogni chiave usata nel codice o in HTML esiste', () => {
  const dir = new URL('../extension/', import.meta.url);
  const src = [...readdirSync(dir).filter((f) => /\.(js|html)$/.test(f) && f !== 'locales'), ...readdirSync(new URL('views/', dir)).map((f) => 'views/' + f)].map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const used = new Set();
  for (const m of src.matchAll(/\bt(?:r)?\(\s*'([a-z]+\.[\w.]+)'/g)) used.add(m[1]);
  for (const m of src.matchAll(/data-i18n[\w-]*="([^"]+)"/g)) used.add(m[1]);
  for (const m of src.matchAll(/'([a-z]\.[a-zA-Z0-9]+)'/g)) if (IT[m[1]] !== undefined) used.add(m[1]);
  assert.ok(used.size > 50);
  for (const k of used) if (!k.endsWith('.')) assert.ok(k in IT, 'manca ' + k);
});
test('ogni chiave del dizionario è usata (nessuna orfana)', () => {
  const dir = new URL('../extension/', import.meta.url);
  const src = [...readdirSync(dir).filter((f) => /\.(js|html)$/.test(f) && f !== 'locales'), ...readdirSync(new URL('views/', dir)).map((f) => 'views/' + f)].map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const dyn = ['res.', 'a.', 'p.w', 'p.d', 'p.l', 'pr.phase.', 'pr.e.', 'pp.', 'eg.', 'pc.', 'pt.'];  // chiavi costruite dinamicamente
  for (const k of Object.keys(IT)) if (!dyn.some((d) => k.startsWith(d)) && !k.startsWith('p.t') && !src.includes(`'${k}'`) && !src.includes(`"${k}"`)) assert.fail('orfana ' + k);
});
test('t() sostituisce i segnaposto e torna all’italiano / chiave', () => {
  setLang('en');
  assert.equal(t('s.short', { n: 4 }), '4 losses in ≤20 moves: falls for early traps/attacks.');
  assert.equal(t('nonexistent.key'), 'nonexistent.key');
  setLang('it');
  assert.match(t('s.short', { n: 4 }), /^4 sconfitte/);
});
test('detectLang', () => {
  assert.equal(detectLang(null, 'it-IT'), 'it');
  assert.equal(detectLang(null, 'en-US'), 'en');
  assert.equal(detectLang('it', 'en-US'), 'it');
  assert.equal(detectLang('xx', 'fr'), 'en');
});
