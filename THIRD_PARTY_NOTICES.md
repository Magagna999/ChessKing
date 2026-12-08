# Componenti di terze parti

Il progetto è distribuito con licenza **GPL-3.0-or-later** (vedi `LICENSE`), compatibile con tutti i componenti sotto.

| Componente | Percorso | Licenza |
| --- | --- | --- |
| Stockfish (motore) – build WebAssembly di *stockfish.js* (Nathan Rugg / Stockfish developers) | `extension/engine/` | GPL-3.0 |
| chess.js 1.4.0 (Jeff Hlywa) | `extension/lib/` | BSD-2-Clause |
| Pezzi "cburnett" (Colin M. L. Burnett), via *chessground* | `extension/pieces/` | GPL-2.0+ / GPL-3.0 |
| Space Grotesk (The Space Grotesk Project Authors), font dei titoli | `extension/fonts/` | SIL OFL 1.1 |

Il codice sorgente completo dell'estensione è in questo repository (cartella `extension/`); per Stockfish.js vedi
<https://github.com/nmrugg/stockfish.js> e per Stockfish <https://github.com/official-stockfish/Stockfish>.

ChessKing non è affiliato né approvato da Chess.com. "Chess.com" è un marchio dei rispettivi proprietari; l'estensione
usa solo le API pubbliche documentate.

## Integrità dei file inclusi
Impronte SHA-256 dei file binari e delle librerie nel repository (le verifica `tests/integrity.test.mjs`).
I file del motore *lite* sono identici a quelli del pacchetto npm `stockfish@19.0.1`
(`sha512-bTwsO4e9HAwPBKls1+szcfibmaWRNzTF20rQE/XPdB3LOSoT6XTZDr1zYwriwSRRFT5MkvqrglPmJrKEVXGnyQ==`).

| File | SHA-256 |
| --- | --- |
| `extension/engine/stockfish-19-lite-single.js` | `ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a` |
| `extension/engine/stockfish-19-lite-single.wasm` | `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de` |
| `extension/lib/chess.js` | `0fd3d85b712fd650987416ebdc9e85a97406dbc69cb759a2179e96cc7770f16d` |
| `extension/data/openings.js` | `8984c0b33e1f3e4016d098ab034ac6c251d1f5e31248e5138f2d7114ebff9e0a` |

`extension/data/openings.js` è generato da `scripts/build-openings.mjs` a partire dai file `a.tsv`…`e.tsv` del repository
[lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (dominio pubblico, licenza CC0): 3865 aperture e varianti,
ogni linea verificata con chess.js; SHA-256 dei sorgenti concatenati `80a43d4f6fc50d30a3fa6398eac8f7d172420df1fd2ea92fbc94f19a96ccb22c`.

`extension/lib/chess.js` è `dist/esm/chess.js` del pacchetto npm `chess.js@1.4.0`, senza la sola riga finale del source map.

Motore *completo* (opzionale, non nel repository; `npm run fetch-engine` ne verifica le impronte):

| File | SHA-256 |
| --- | --- |
| `stockfish-19-single.js` | `8071dee87312f74805a859de933e1a1ef465579ab1a51fbd597388cdce9d444d` |
| `stockfish-19-single.wasm` | `991bede2f253ebb08ff01fcc48270f4b9c8e66b12d5bd5f8d6f52eb3e3b3a740` |
