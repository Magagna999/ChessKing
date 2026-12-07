import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mdToHtml, page } from '../scripts/build-privacy.mjs';

test('docs/privacy.html è aggiornata rispetto a PRIVACY.md (esegui: node scripts/build-privacy.mjs)', () => {
  assert.equal(readFileSync('docs/privacy.html', 'utf8'), page(readFileSync('PRIVACY.md', 'utf8')));
});
test('mdToHtml: titoli, elenchi, grassetto, codice ed escape', () => {
  const h = mdToHtml('# T\n\ntesto **b** `c` <x>\n\n- uno\n  seguito\n- due');
  assert.match(h, /<h1>T<\/h1>/); assert.match(h, /<strong>b<\/strong>/); assert.match(h, /<code>c<\/code>/); assert.match(h, /&lt;x&gt;/);
  assert.match(h, /<li>uno seguito<\/li>/); assert.match(h, /<li>due<\/li>/);
});
