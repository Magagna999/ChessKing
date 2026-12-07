import test from 'node:test';
import assert from 'node:assert/strict';
import { chartPoints, ring, donut, evalChart, sparkArea, esc, avatar, icon } from '../extension/ui.js';

test('chartPoints mappa valori su coordinate', () => {
  const p = chartPoints([0, 50, 100], 300, 100, 0, 100);
  assert.deepEqual(p, [[0, 100], [150, 50], [300, 0]]);
  assert.deepEqual(chartPoints([5], 300, 100, 0, 10), [[0, 50]]);
});
test('ring gestisce null e clamp', () => {
  assert.match(ring(null), /–/);
  assert.match(ring(150), /<b>100<\/b>/);
});
test('donut non esplode con zero partite', () => { assert.ok(donut({ w: 0, d: 0, l: 0 }).includes('<svg')); });
test('evalChart: vuoto e con cursore', () => {
  assert.ok(evalChart([]).startsWith('<svg'));
  const s = evalChart([50, 70, 30], 1, [{ i: 2, cls: 'blunder' }]);
  assert.match(s, /stroke="var\(--accent-2\)"/); assert.match(s, /var\(--c-blunder\)/);
});
test('sparkArea richiede almeno 2 punti', () => { assert.equal(sparkArea([1]), ''); assert.ok(sparkArea([1, 2, 3]).includes('polyline')); });
test('esc e avatar sicuri', () => { assert.equal(esc('<a>&"\''), '&lt;a&gt;&amp;&quot;&#39;'); assert.ok(avatar('<x>').includes('&lt;')); assert.equal(icon('nonesiste').includes('<path'), false); });

import { timeChart } from '../extension/ui.js';
test('timeChart: barre per ply, zeitnot in rosso e cursore', () => {
  assert.equal(timeChart([], [], 0), '');
  const s = timeChart([2, 4, 9], [false, false, true], 2);
  assert.equal((s.match(/data-ply/g) || []).length, 3);
  assert.match(s, /var\(--c-blunder\)/); assert.match(s, /fill-opacity="\.14"/);
});
