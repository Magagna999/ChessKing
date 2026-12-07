import test from 'node:test';
import assert from 'node:assert/strict';
import { h, raw } from '../extension/html.js';

test('h: i valori interpolati sono protetti', () => {
  assert.equal(String(h`<b>${'<img src=x onerror=1>'}</b>`), '<b>&lt;img src=x onerror=1&gt;</b>');
  assert.equal(String(h`<a title="${'" onmouseover="x'}">`), '<a title="&quot; onmouseover=&quot;x">');
});
test('h: i frammenti h annidati e raw() restano HTML, le stringhe no', () => {
  const inner = h`<i>${'a&b'}</i>`;
  assert.equal(String(h`<p>${inner}${raw('<br>')}</p>`), '<p><i>a&amp;b</i><br></p>');
  assert.equal(String(h`<p>${'<i>x</i>'}</p>`), '<p>&lt;i&gt;x&lt;/i&gt;</p>');
});
test('h: array, numeri e valori vuoti', () => {
  assert.equal(String(h`<ul>${['x', '<y>'].map((v) => h`<li>${v}</li>`)}</ul>`), '<ul><li>x</li><li>&lt;y&gt;</li></ul>');
  assert.equal(String(h`${0}|${null}|${undefined}|${false}|${true}`), '0|||false'.replace('false', '') + '|true');
});
