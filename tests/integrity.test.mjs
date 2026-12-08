// I file binari/librerie nel repository devono corrispondere alle impronte dichiarate in THIRD_PARTY_NOTICES.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const notices = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8');
const rows = [...notices.matchAll(/\|\s*`(extension\/[^`]+)`\s*\|\s*`([0-9a-f]{64})`/g)].map((m) => [m[1], m[2]]);

test('le impronte dichiarate coprono motore lite e chess.js', () => {
  const files = rows.map(([f]) => f);
  for (const f of ['extension/engine/stockfish-19-lite-single.js', 'extension/engine/stockfish-19-lite-single.wasm', 'extension/lib/chess.js']) assert.ok(files.includes(f), f);
});
test('SHA-256 dei file nel repository = impronte dichiarate', () => {
  for (const [file, sha] of rows) assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), sha, file);
});
test('lo script del motore completo verifica le impronte dichiarate', () => {
  const sh = readFileSync('scripts/fetch-full-engine.sh', 'utf8');
  for (const h of ['8071dee87312f74805a859de933e1a1ef465579ab1a51fbd597388cdce9d444d', '991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740']) {
    assert.ok(sh.includes(h) && notices.includes(h), h);
  }
});
