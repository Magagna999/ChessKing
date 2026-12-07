import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, parseBackup, mergeBackup } from '../extension/backup.js';

const rec = (id, t, me = 'giulia') => ({ id, me, t });
const item = (id, t, box = 0, me = 'giulia') => ({ id, me, t, box });

test('esporta e rilegge gli stessi dati', () => {
  const store = { 'st:records': [rec('a', 2)], 'tr:items': [item('x', 1)], me: 'Giulia', lang: 'en', board: 'blue', 'cc:foo': { big: 1 } };
  const b = buildBackup(store, '1.0.0', 123);
  assert.equal(b.exportedAt, 123);
  assert.equal(b.settings.cc, undefined);
  assert.deepEqual(parseBackup(JSON.stringify(b)), { records: store['st:records'], items: store['tr:items'], days: {}, settings: { me: 'Giulia', lang: 'en', board: 'blue' } });
});

test('file non valido o non ChessKing viene rifiutato', () => {
  assert.throws(() => parseBackup('non json'), /not-json/);
  assert.throws(() => parseBackup('{"a":1}'), /not-backup/);
  assert.throws(() => parseBackup('{"format":"chessking-backup","records":1,"items":[]}'), /not-backup/);
});

test('scarta voci malformate e impostazioni di tipo errato', () => {
  const p = parseBackup(JSON.stringify({ format: 'chessking-backup', records: [rec('a', 1), { id: 5 }, null], items: [item('x', 1), { me: 'g' }], settings: { lang: 'it', board: 7, auto: false, evil: 'x' } }));
  assert.equal(p.records.length, 1); assert.equal(p.items.length, 1);
  assert.deepEqual(p.settings, { lang: 'it', auto: false });
});

test('unione: nessun duplicato, i progressi di ripasso esistenti prevalgono, tetto rispettato', () => {
  const store = { 'st:records': [rec('a', 5)], 'tr:items': [item('x', 1, 3)] };
  const m = mergeBackup(store, { records: [rec('a', 5), rec('b', 9)], items: [item('x', 1, 0), item('y', 2)] });
  assert.deepEqual(m['st:records'].map((r) => r.id), ['b', 'a']);
  assert.equal(m['tr:items'].find((i) => i.id === 'x').box, 3);
  assert.equal(m['tr:items'].length, 2);
  assert.equal(mergeBackup({}, { records: Array.from({ length: 10 }, (_, i) => rec('r' + i, i)), items: [] }, 4)['st:records'].length, 4);
});

test('i giorni di allenamento viaggiano nel backup e si uniscono prendendo il valore maggiore', () => {
  const store = { 'tr:days': { giulia: { '2026-06-10': 2, '2026-06-09': 1 } } };
  const p = parseBackup(JSON.stringify(buildBackup(store, '1')));
  assert.deepEqual(p.days, store['tr:days']);
  const m = mergeBackup({ 'tr:days': { giulia: { '2026-06-10': 5 } } }, { records: [], items: [], days: { giulia: { '2026-06-10': 2, '2026-06-08': 3 }, marco: { '2026-06-01': 1 } } });
  assert.deepEqual(m['tr:days'], { giulia: { '2026-06-10': 5, '2026-06-08': 3 }, marco: { '2026-06-01': 1 } });
  assert.deepEqual(parseBackup('{"format":"chessking-backup","records":[],"items":[],"days":{"x":{"bad":1,"2026-01-01":"a"}}}').days, { x: {} });
});
