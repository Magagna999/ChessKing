import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook } from '../extension/openings.js';
import { OPENINGS } from '../extension/data/openings.js';
import { GUIDES } from '../extension/data/guides.js';

const book = createBook(OPENINGS);

test('ogni guida riguarda una famiglia che esiste nel database', () => {
  for (const name of Object.keys(GUIDES)) assert.ok(book.family(name), name);
});
test('ogni guida ha idea, piano e cosa evitare in italiano e inglese', () => {
  for (const [name, g] of Object.entries(GUIDES)) for (const l of ['it', 'en']) {
    assert.equal(g[l].length, 3, `${name}/${l}`);
    for (const s of g[l]) assert.ok(s.length > 40 && s.length < 400 && /[.!]$/.test(s), `${name}/${l}: ${s}`);
  }
});
test('le guide coprono le aperture principali', () => {
  for (const n of ['Italian Game', 'Ruy Lopez', 'Sicilian Defense', 'French Defense', "Queen's Gambit", "King's Indian Defense", 'London System']) assert.ok(GUIDES[n], n);
});
