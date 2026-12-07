// Esporta/importa progressi e allenamento in un file JSON (i dati vivono solo in chrome.storage.local).
import { mergeItems } from './training.js';

const FORMAT = 'chessking-backup';
const SETTINGS = ['me', 'lang', 'board', 'speed', 'auto', 'engine'];

export function buildBackup(store, version, now = Date.now()) {
  const settings = {};
  for (const k of SETTINGS) if (store[k] !== undefined) settings[k] = store[k];
  return { format: FORMAT, version, exportedAt: now, records: store['st:records'] || [], items: store['tr:items'] || [], settings };
}

const okRecord = (r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.me === 'string' && Number.isFinite(r.t);
const okItem = (x) => x && typeof x === 'object' && typeof x.id === 'string' && typeof x.me === 'string' && Number.isFinite(x.t);

// Restituisce { records, items, settings } validati; lancia Error se il file non è un backup ChessKing.
export function parseBackup(text) {
  let j;
  try { j = JSON.parse(text); } catch { throw new Error('not-json'); }
  if (!j || j.format !== FORMAT || !Array.isArray(j.records) || !Array.isArray(j.items)) throw new Error('not-backup');
  const settings = {};
  for (const k of SETTINGS) if (j.settings && typeof j.settings[k] in { string: 1, boolean: 1 } && j.settings[k] !== undefined) settings[k] = j.settings[k];
  return { records: j.records.filter(okRecord), items: j.items.filter(okItem), settings };
}

// Unisce il backup ai dati attuali: i record con lo stesso id/utente non vengono duplicati, i progressi di ripasso esistenti prevalgono.
export function mergeBackup(store, b, capRecords = 400) {
  const cur = store['st:records'] || [];
  const seen = new Set(cur.map((r) => r.id + '|' + r.me));
  const records = [...cur, ...b.records.filter((r) => !seen.has(r.id + '|' + r.me))].sort((x, y) => y.t - x.t).slice(0, capRecords);
  const items = mergeItems(store['tr:items'] || [], b.items);
  return { 'st:records': records, 'tr:items': items };
}
