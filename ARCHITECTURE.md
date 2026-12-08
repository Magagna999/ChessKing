# Architettura di ChessKing

Una pagina per orientarsi nel codice. Per la storia delle scelte vedi [`docs/SVILUPPO.md`](docs/SVILUPPO.md); per la sicurezza
[`SECURITY.md`](SECURITY.md).

## Idea in tre righe
- Estensione Chrome **Manifest V3** con un **pannello laterale** (`sidepanel.html` + `app.js`). Nessun server nostro.
- Il motore **Stockfish** (WebAssembly) gira in un worker dentro l'estensione e analizza **solo partite già terminate**.
- I dati di chess.com arrivano dalle **API pubbliche**; tutto ciò che si salva sta in `chrome.storage.local`.

## Mappa delle cartelle
```
extension/
  manifest.json        permessi minimi (+ un solo permesso facoltativo per Lichess)
  background.js        service worker: apre il pannello al clic sull'icona
  content.js           script nella pagina chess.com: legge ID partita, nomi e l'indizio «game over»
  sidepanel.html/.css  l'interfaccia; ogni testo ha data-i18n
  app.js               avvio del pannello: schede, impostazioni, lingua, tema, analisi automatica
  views/               UNA scheda per file (toccano il DOM)
    shared.js            helper comuni ($, errText, clickable, pezzi, frecce, stato S)
    game.js              elenco partite, avvio/annullo analisi, azioni (immagine, Lichess, PGN, approfondisci)
    review.js            riquadri della revisione: intestazione, tempo, riepilogo, mosse, errori
    board.js             scacchiera, mosse migliori, grafico, tastiera, barra compatta
    masters.js           confronto con i maestri (facoltativo)
    sources.js           altre fonti di partite: PGN incollato e Lichess (facoltativo)
    openings.js          scheda Aperture: famiglie, ricerca, varianti, «Impara»
    scout.js, progress.js, train.js   avversario, progressi, allenamento
  analysis.js …        MODULI PURI (niente DOM, dipendenze passate per parametro): si testano con node:test
  engine.js            wrapper UCI del worker Stockfish
  data/openings.js     database delle aperture (Lichess, CC0), generato da scripts/build-openings.mjs, caricato solo quando serve
  lib/ engine/ pieces/ fonts/   codice e risorse di terzi (impronte SHA-256 in THIRD_PARTY_NOTICES.md)
  html.js              template h`…` che fa l'escape dei valori interpolati
  locales/             it, en, es, de, fr (+ index.js che le registra)
tests/                 test veloci (node:test) e tests/e2e (Chromium con l'estensione caricata)
scripts/               pacchetto per lo store, scarico del motore completo, schermate, informativa
```

## Moduli puri (logica senza DOM)
| Modulo | Cosa fa |
|---|---|
| `analysis.js` | classifica le mosse (perdita di probabilità di vittoria), tattiche, matti mancati, PGN annotato |
| `clock.js` | tempo per mossa dal PGN, zeitnot, errori sotto pressione |
| `scouting.js`, `prep.js` | profilo e repertorio dell'avversario, piano di preparazione |
| `endgame.js`, `progress.js` | tipo di finale, statistiche compatte per partita |
| `training.js` | esercizi, ripasso a scatole (Leitner), serie di giorni |
| `patterns.js` | schemi ricorrenti negli errori (dopo molte partite) |
| `pgn.js`, `lichess.js` | lettura di un PGN incollato e delle partite pubbliche di Lichess |
| `backup.js` | esporta/importa/unisce i dati con validazione |
| `openings.js` | libro delle aperture: riconosce la variante dalle mosse, la trova dal nome di chess.com, ricerca |
| `masters.js` | client dell'explorer di Lichess (cache, richieste distanziate) |
| `chesscom.js` | client delle API di chess.com (richieste una alla volta, cache LRU) |
| `watcher.js` | decide quando avviare l'analisi automatica a fine partita |
| `errlog.js`, `errtext.js` | errori ignorati ma registrati; messaggi d'errore comprensibili |
| `i18n.js` | `t(chiave, variabili)` e applicazione delle traduzioni al DOM |

Le viste importano i moduli puri, mai il contrario.

## Dove stanno i dati (`chrome.storage.local`)
| Chiave | Contenuto |
|---|---|
| `me`, `lang`, `board`, `speed`, `auto`, `engine`, `masters`, `notify`, `lichessUser` | impostazioni |
| `st:records` | una riga compatta per partita analizzata (progressi) |
| `tr:items`, `tr:days` | esercizi con la scatola di ripasso; esercizi svolti per giorno |
| `an:*` | analisi in cache (al massimo 15, le più vecchie escono) |
| `cc:*`, `cc:index` | mesi di archivio chess.com in cache (al massimo 24) |

## Regole da non rompere
1. **Fair play**: il motore parte solo se la partita è nell'archivio delle partite finite.
2. **Niente HTML dai dati esterni**: nomi, titoli e messaggi che arrivano da fuori passano da `esc()` (o dal template `h`
   di `html.js`, che fa l'escape da solo). Lo verifica `tests/html-safety.test.mjs`.
3. **Niente rete oltre chess.com** senza una scelta esplicita dell'utente e un permesso facoltativo (confronto con i maestri e partite Lichess).
4. **Ogni testo nuovo** ha una chiave in tutte le lingue con gli stessi segnaposto (lo verifica `tests/i18n.test.mjs`).
5. **Il pannello espone `body[data-ready]`** quando i listener sono pronti: i test end-to-end lo aspettano.

## Controlli prima di una modifica
```bash
npm run lint        # ESLint
npm run typecheck   # tsc sui moduli puri (JSDoc)
npm test            # test veloci
npm run test:e2e    # Chromium con l'estensione (richiede Playwright)
```
