// Genera extension/data/openings.js dal database aperto lichess-org/chess-openings (CC0).
// Uso:  node scripts/build-openings.mjs [cartella-con-a.tsv…e.tsv]   (senza argomento li scarica da GitHub)
// Ogni linea viene controllata con chess.js: una mossa illegale ferma la generazione.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { Chess } from '../extension/lib/chess.js';

const SRC = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/';
const dir = process.argv[2];
const files = [];
for (const f of ['a', 'b', 'c', 'd', 'e']) {
  files.push(dir ? readFileSync(path.join(dir, f + '.tsv'), 'utf8') : await (await fetch(SRC + f + '.tsv')).text());
}
const raw = files.join('');
const rows = [];
for (const line of raw.split('\n')) {
  if (!line || line.startsWith('eco\t')) continue;
  const [eco, name, pgn] = line.split('\t');
  const sans = pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/);
  const c = new Chess();
  for (const s of sans) { try { c.move(s); } catch { throw new Error(`Linea illegale: ${eco} ${name} → ${pgn} (${s})`); } }
  rows.push([eco, name, sans.join(' ')]);
}
rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
const out = `// GENERATO da scripts/build-openings.mjs — non modificare a mano.\n// Fonte: https://github.com/lichess-org/chess-openings (CC0 / pubblico dominio). [eco, nome, mosse in SAN]\nexport const OPENINGS = ${JSON.stringify(rows)};\n`;
writeFileSync(new URL('../extension/data/openings.js', import.meta.url), out);
console.log(`${rows.length} aperture · ${(out.length / 1024).toFixed(0)} KB · SHA-256 sorgenti ${createHash('sha256').update(raw).digest('hex')}`);
