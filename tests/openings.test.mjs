import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../extension/lib/chess.js';
import { OPENINGS } from '../extension/data/openings.js';
import { createBook, norm } from '../extension/openings.js';

const book = createBook(OPENINGS);

test('dati: migliaia di linee, tutte legali', () => {
  assert.ok(book.size > 3000 && book.families.length > 100);
  for (const [eco, name, moves] of OPENINGS) {
    assert.match(eco, /^[A-E]\d\d$/, name);
    const c = new Chess(); for (const s of moves.split(' ')) c.move(s);   // lancia se illegale
  }
});
test('identify: la variante più specifica, anche con mosse in più', () => {
  assert.equal(book.identify('e4 e5 Nf3 Nc6 Bc4'.split(' ')).name, 'Italian Game');
  const deep = book.identify('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6'.split(' '));
  assert.match(deep.name, /Sicilian Defense: Najdorf/);
  assert.equal(book.identify(['h3', 'e5']).family, 'Clemenz Opening');   // si ferma all'ultima corrispondenza
  assert.equal(book.identify([]), null);
});
test('lookup: dai nomi di chess.com', () => {
  assert.equal(book.lookup('Italian Game Two Knights Defense').name, 'Italian Game: Two Knights Defense');
  assert.match(book.lookup('Sicilian Defense Najdorf Variation').name, /^Sicilian Defense: Najdorf Variation/);
  assert.equal(book.lookup('Kings Pawn Opening').family, "King's Pawn Game");
  assert.equal(book.lookup('Nome Inesistente Xyz'), null);
  assert.equal(book.lookup('Italian Game Zzzz Qqqq').family, 'Italian Game');          // ripiega sulla famiglia
});
test('famiglie e ricerca', () => {
  const f = book.family('Italian Game');
  assert.ok(f.count >= 10 && f.main.name === 'Italian Game' && f.eco.startsWith('C5'));
  assert.ok(book.search('najdorf').rows.length > 5 && book.search('najdorf').families.some((x) => x.name === 'Sicilian Defense') === false);
  assert.ok(book.search('sicilian').families.some((x) => x.name === 'Sicilian Defense'));
  assert.ok(book.search('b90').rows.every((r) => r.eco.startsWith('B90')));
  assert.equal(book.search('').families.length, book.families.length);
});
test('norm', () => assert.equal(norm('King’s Pawn Opening: Ruy Lopez'), 'kings pawn game ruy lopez'));
