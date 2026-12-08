// Declaración mínima: evita que tsc compruebe el código de terceros de chess.js (no lo modificamos).
export class Chess { constructor(fen?: string); [key: string]: any }
export function validateFen(fen: string): { ok: boolean; error?: string };
export const SQUARES: string[];
