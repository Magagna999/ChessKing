import test from 'node:test';
import assert from 'node:assert/strict';
import { material, endgameType, endgameStart } from '../extension/endgame.js';

test('endgameType per composizione', () => {
  assert.equal(endgameType('8/5pk1/8/8/8/8/5PK1/8 w - - 0 1'), 'pawn');
  assert.equal(endgameType('3r4/5pk1/8/8/8/8/5PK1/3R4 w - - 0 1'), 'rook');
  assert.equal(endgameType('3q4/5pk1/8/8/8/8/5PK1/3Q4 w - - 0 1'), 'queen');
  assert.equal(endgameType('4b3/5pk1/8/8/8/8/5PK1/4B3 w - - 0 1'), 'bishop');
  assert.equal(endgameType('4n3/5pk1/8/8/8/8/5PK1/4B3 w - - 0 1'), 'minor');
  assert.equal(endgameType('4n3/5pk1/8/8/8/8/5PK1/4N3 w - - 0 1'), 'knight');
  assert.equal(endgameType('3r4/4bpk1/8/8/8/8/5PK1/3R4 w - - 0 1'), 'rookminor');
  assert.equal(endgameType('3r4/4qpk1/8/8/8/8/5PK1/3R4 w - - 0 1'), 'other');
});
test('material / endgameStart', () => {
  assert.equal(material('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1').total, 62);
  const fens = Array.from({ length: 40 }, (_, i) => (i < 30 ? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w' : '3r4/5pk1/8/8/8/8/5PK1/3R4 w'));
  assert.equal(endgameStart(fens), 30);
  assert.equal(endgameStart(fens.slice(0, 25)), -1);
});
