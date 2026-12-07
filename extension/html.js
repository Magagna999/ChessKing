// Template HTML con escape automatico: h`<b>${nome}</b>` protegge ogni valore interpolato.
// Un valore è inserito «grezzo» solo se è il risultato di un altro h`…` (o di raw()), mai se è una stringa qualsiasi.
// Gli array vengono uniti (utile con .map). Numeri e booleani sono convertiti in testo; null/undefined/false → vuoto.
import { esc } from './ui.js';

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
/** Segna come già sicuro (usare solo per HTML che costruiamo noi, es. icone). */
export const raw = (s) => new Safe(String(s));
const part = (v) => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : v === null || v === undefined || v === false ? '' : esc(v));
/** @returns {Safe} */
export const h = (strings, ...vals) => new Safe(strings.reduce((out, s, i) => out + s + (i < vals.length ? part(vals[i]) : ''), ''));
