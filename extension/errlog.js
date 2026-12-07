// Piccolo registro in memoria degli errori ignorati (es. quota piena), mostrato nel rapporto diagnostico.
const buf = [];
export const logErr = (where, e) => { buf.push(`${where}: ${(e && e.message) || e}`); if (buf.length > 20) buf.shift(); };
export const errLog = () => buf.slice();
