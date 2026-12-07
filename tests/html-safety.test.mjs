// Controllo statico: nei template HTML i campi che arrivano dall'esterno (nomi, titoli, messaggi d'errore…)
// devono passare da esc(). Evita che una dimenticanza diventi un XSS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const files = ['ui.js', 'app.js', ...readdirSync('extension/views').map((f) => 'views/' + f)];
const UNTRUSTED = /\b(username|name|title|country|status|message|msg|warning|tp|url|opening|eco)\b/;
const SAFE_WRAPPER = /^\s*(esc|avatar|t|icon|kv|pct|date|col)\(/;

const exprs = (line) => {
  const out = []; let i = 0;
  while ((i = line.indexOf('${', i)) !== -1) {
    let d = 1, j = i + 2;
    for (; j < line.length && d; j++) { if (line[j] === '{') d++; else if (line[j] === '}') d--; }
    out.push(line.slice(i + 2, j - 1)); i = j;
  }
  return out;
};

test('i campi esterni nei template HTML sono sempre protetti da esc()', () => {
  const bad = [];
  for (const f of files) {
    readFileSync('extension/' + f, 'utf8').split('\n').forEach((line, n) => {
      if (!/<[a-z/]/i.test(line) || !line.includes('${')) return; // solo righe che producono HTML
      if (/\bh`/.test(line)) return; // template h`…`: l'escape è automatico (testato in html.test.mjs)
      if (/\ba\.download\b/.test(line) || /^\s*(const ckey|\/\/)/.test(line)) return;
      for (const e of exprs(line)) {
        // espressioni annidate (template dentro template) sono analizzate a parte quando contengono HTML
        if (UNTRUSTED.test(e) && !SAFE_WRAPPER.test(e) && !/^[^.]*\bt\(/.test(e) && !/esc\(/.test(e)) bad.push(`${f}:${n + 1}  \${${e.slice(0, 70)}}`);
      }
    });
  }
  assert.deepEqual(bad, [], 'interpolazioni non protette:\n' + bad.join('\n'));
});
