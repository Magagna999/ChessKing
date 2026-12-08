<p align="center"><img src="store/icon-1024.png" width="140" alt="ChessKing"></p>

# ChessKing – analisi e scouting per chess.com

Estensione Chrome (Manifest V3, pannello laterale) per **migliorare agli scacchi su chess.com**: analizza le tue partite
**già terminate** con Stockfish, studia l'avversario dai dati pubblici, misura i tuoi progressi e ti fa allenare sui tuoi errori.
Tutto gira nel browser, senza server né account. Interfaccia in **italiano, inglese, spagnolo, tedesco e francese**.

![Analisi partita](store/screenshots/1-analisi.png)

> **Stato del progetto.** Il codice è completo e coperto da 107 test automatici veloci e 25 test end-to-end (eseguiti anche in CI
> su GitHub); l'interfaccia è stata verificata in Chromium con dati simulati. Non è ancora stato provato su chess.com reale (l'ambiente di sviluppo non ci può accedere): al primo uso
> esegui la **Diagnostica** (vedi sotto) e segnala eventuali problemi.

## Funzioni

### Scheda «Partita» – analisi con Stockfish 19 (locale, WebAssembly)
- Le **3 mosse migliori** in ordine, con valutazione e variante, frecce sulla scacchiera e barra della valutazione.
- **Analisi a tempo adattivo**: passaggio veloce su tutta la partita (risultati subito consultabili), poi approfondimento
  automatico delle sole posizioni decisive (errori, sviste, matti mancati, tattiche).
- Mosse classificate (migliore, buona, imprecisione, errore, svista), **matti mancati**, **tattiche** (pezzo in presa,
  occasione mancata, mossa brillante), precisione per colore, grafico del vantaggio cliccabile, notazione cliccabile.
- **Gestione del tempo** (dai tempi nel PGN): tempo speso per mossa, zeitnot, mossa più lunga, errori sotto pressione.
- **Analisi automatica a fine partita** (disattivabile): con il pannello aperto su una partita, appena compare
  nell'archivio pubblico delle partite finite parte l'analisi.
- **Esporta PGN annotato** (eval, ?!/?/??, mossa migliore), **Apri su Lichess** (copia il PGN e apre la pagina di
  importazione; incolli tu) e **Immagine da condividere** (PNG 1080×1080 con esito, precisione, errori e grafico).
- **Partite di Lichess** (*facoltativo*): incolla il link di una partita terminata (o apri la partita su lichess.org dopo aver concesso il permesso) e viene analizzata come una di chess.com, con le stesse regole di fair play; solo scacchi standard. Si può anche caricare l'elenco delle proprie partite.
- **Cosa si ripete** (scheda Progressi, dopo 12 partite): fase debole, colore, ritmo, effetto di una sconfitta, sviste ricorrenti, apertura debole, ognuno con un consiglio.
- **Allenamento di oggi** (5 esercizi scelti tra i più utili) e **Impara questa linea**: la linea del piano di preparazione diventa esercizi.
- **Altre fonti**: analisi di un **PGN incollato** (solo partite terminate) e, in modo facoltativo, delle tue partite **da Lichess** (il permesso si chiede solo al clic).
- **Segno sull'icona** a fine analisi se non stai guardando il pannello.
- **Stima del tempo rimanente** durante l'analisi e pulsante **Annulla**.
- **Approfondisci questa posizione**: rianalizza a fondo la posizione corrente (solo a revisione completata, non altera il riepilogo).
- Cache delle analisi, velocità regolabile, 4 temi di scacchiera.

![Errori e tattiche](store/screenshots/2-errori.png)

### Scheda «Avversario» – scouting dai dati pubblici
- Profilo, rating e andamento nel tempo, forma recente, come vince e come perde, scontri diretti con te.
- Aperture e **repertorio** (prima mossa, risposte a 1.e4/1.d4, linee più giocate con frequenza e punteggio).
- Gestione del tempo dell'avversario (quanto va in zeitnot, quanto gioca in fretta).
- **Consiglio principale** in evidenza (il punto più sfruttabile) e gli altri consigli raggruppati in modo più sobrio.
- **Piano di preparazione**: cosa giocare con il bianco (la prima mossa contro cui rende meno), cosa aspettarti con il
  nero e il suo punto debole, consigli sul ritmo; le linee tipiche si aprono su una piccola scacchiera.

![Scouting](store/screenshots/3-scouting.png)
![Piano di preparazione](store/screenshots/6-piano.png)

### Scheda «Aperture»
- Il database aperto di Lichess (CC0) è **dentro l'estensione**: 3865 aperture e varianti, 149 famiglie, anche senza connessione.
- Cerca per nome o codice ECO (es. «Najdorf», «B90»), scorri le varianti, guarda la posizione su una scacchiera e premi **Impara con il Bianco / il Nero**: ogni tua mossa della linea diventa un esercizio in Allenati.
- Per 16 aperture principali (Italiana, Spagnola, Siciliana, Francese, Caro-Kann, Gambetto di Donna, Londra, Indiana di Re…) c'è una **guida breve**: l'idea, il piano di gioco e cosa evitare (italiano e inglese).
- Dai pulsanti con il libro nelle aperture dell'avversario, nelle aperture deboli dei Progressi e sopra la revisione si salta alla variante giusta.

### Scheda «Progressi»
Ogni partita analizzata viene salvata in locale in forma compatta. Il riepilogo mostra precisione media e andamento,
**dove perdi più punti** (apertura / mediogioco / finale), errori ogni 100 mosse, risultati per colore e ritmo,
**aperture da sistemare** e statistiche per **tipo di finale** (pedoni, torri, donne, alfieri, cavalli…).

![Progressi](store/screenshots/5-progressi.png)

### Scheda «Allenati»
Ogni tua svista o errore diventa un **esercizio**: stessa posizione, trova la mossa giusta cliccando sulla scacchiera
(sono accettate la migliore e le alternative quasi equivalenti). Ripasso a intervalli crescenti (1, 3, 7, 14, 30 giorni;
subito se sbagli). In cima alla scheda trovi la **serie di giorni di allenamento** e l'obiettivo giornaliero (5 esercizi).

### Impostazioni (icona a ingranaggio) e dati
Lingua, tema della scacchiera, velocità, motore, analisi automatica e **Diagnostica** sono raccolti in un unico pannello.
Nella scheda Progressi, **Esporta dati / Importa dati** salvano e ripristinano statistiche, esercizi e impostazioni in un file JSON
sul tuo dispositivo (utile se cambi computer o reinstalli).

### Grafica e usabilità
Intestazione che scorre via con la pagina (resta fissa solo la barra delle schede, per avere più spazio), mascotte negli stati vuoti, esito della mossa corrente dentro il riquadro della scacchiera, azioni finali in una riga, segnale visivo a fine analisi, una **barra compatta** (mossa, migliore, valutazione) che compare quando la scacchiera esce dalla vista, aree cliccabili di almeno 36–38 px e movimento ridotto rispettato.

### Robustezza e accessibilità
Messaggi d'errore chiari (utente inesistente, troppe richieste, server o rete non raggiungibili), campo username evidenziato alla prima
apertura, elenchi e scacchiera di allenamento usabili da tastiera, contrasti verificati a livello AA in tema chiaro e scuro.

## Fair play
L'analisi con motore è volutamente limitata alle **partite già terminate** (lette dall'archivio pubblico): durante una
partita in corso l'aiuto di un engine è vietato dal regolamento di chess.com. Lo scouting usa solo dati pubblici.

## Installazione (sviluppo / uso personale)
1. `chrome://extensions` → attiva **Modalità sviluppatore**.
2. **Carica estensione non pacchettizzata** → seleziona la cartella `extension/`.
3. Apri chess.com, clicca l'icona per aprire il pannello laterale e inserisci il tuo username.

Requisiti: Chrome ≥ 114. Per sviluppare/testare: Node ≥ 20.

## Primo test su chess.com (consigliato)
1. Apri una **tua partita già finita** (`…/game/live/ID`) e premi **Analizza partita aperta**.
2. Se qualcosa non funziona, in fondo al pannello apri **Diagnostica** → «Esegui diagnostica» → «Copia» e allega il
   rapporto alla segnalazione: controlla pagina attiva, API di chess.com, archivio, avvio automatico, motore e archivio locale.
3. Punti non verificabili in sviluppo: risposta dell'archivio delle partite, ritardo tra fine partita e comparsa
   nell'archivio, riconoscimento «game over» nella pagina (se non scatta, il controllo lento di riserva lo compensa).

## Motore completo (opzionale)
Di serie c'è Stockfish 19 *lite* (~2 MB). La versione *full* (~95 MB) è più forte ma più lenta e pesante e **non è nel
pacchetto dello store** (niente codice remoto). Per usarla:
```bash
npm run fetch-engine   # scarica i file in extension/engine/ (ignorati da git) e attiva il menu in extension/build.js (non committare quella modifica)
npm run pack:full      # zip con il motore completo (oppure carica extension/ come estensione non pacchettizzata)
```
Nel pannello compare il menu **Motore**. A parità di tempo il completo raggiunge una profondità minore ma valuta meglio:
conviene con velocità «Profonda».

## Sviluppo e test
```bash
npm run lint                          # ESLint
npm run typecheck                     # tsc sui moduli puri (JSDoc)
npm test                              # 107 test automatici veloci (logica pura, contrasti, sicurezza HTML, Node ≥ 20)
npm install && npx playwright install chromium
npm run test:e2e                      # 25 test end-to-end in Chromium con l'estensione caricata e chess.com simulato
npm run pack                          # dist/chessking-<versione>.zip per il Chrome Web Store
node scripts/store-screenshots.cjs    # rigenera gli screenshot 1280×800 (Playwright, dati di esempio)
node scripts/build-pdf.cjs            # rigenera il PDF «cosa può fare» da docs/pdf/cosa-puo-fare.html
```
Struttura di `extension/`:

| File | Ruolo |
|---|---|
| `sidepanel.html/.css` | struttura e stile del pannello (temi, tema chiaro/scuro) |
| `analysis.js`, `clock.js`, `endgame.js` | valutazione mosse, tempo, finali (puri) |
| `scouting.js`, `prep.js` | profilo avversario e piano di preparazione (puri) |
| `progress.js`, `training.js`, `share.js` | statistiche, esercizi, immagine (parte pura testata) |
| `app.js`, `views/*.js` | interfaccia del pannello: bootstrap, tab Partita / Avversario / Progressi / Allenamento |
| `backup.js` | esporta/importa progressi e allenamento in un file JSON (parte pura testata) |
| `watcher.js` | avvio automatico a fine partita (timer iniettabili) |
| `chesscom.js` | client delle API pubbliche (throttling, cache, errori) |
| `engine.js`, `engine/`, `lib/`, `pieces/` | wrapper UCI, Stockfish WASM, chess.js, pezzi SVG |
| `i18n.js`, `locales/*.js` | traduzioni, un file per lingua (test sulle chiavi) |
| `errlog.js`, `errtext.js` | registro degli errori ignorati e messaggi d'errore comprensibili |
| `diagnostics.js`, `content.js`, `background.js` | diagnostica, script di pagina, pannello laterale |

I test end-to-end (`tests/e2e/`) coprono: le partite Lichess (permesso solo al clic, partita in corso rifiutata), tutte le schede in italiano/inglese e tema chiaro/scuro, errore dell'API, analisi completa con export di PGN e immagine, stima del tempo e annullamento, analisi approfondita, scouting, allenamento da tastiera, progressi, esportazione/importazione dei dati, lingua e tema, Lichess, schemi ricorrenti, allenamento di oggi, impara-una-linea, PGN incollato, partite da Lichess, accesso da tastiera, analisi automatica a fine partita e content script su pagine chess.com simulate e protezione da HTML iniettato nei dati di chess.com. Due test statici controllano anche che i campi esterni nell'HTML passino sempre da `esc()` e che i contrasti rispettino il livello AA.

Le funzioni pure ricevono le dipendenze per parametro, quindi si testano senza browser; `tests/i18n.test.mjs` verifica che
ogni testo esista in entrambe le lingue con gli stessi segnaposto.

## Privacy
Nessun server, nessuna analitica. Username, preferenze, cache, statistiche ed esercizi stanno solo nel
`chrome.storage.local`; la rete è usata solo per le API pubbliche di chess.com (e, solo se usi le funzioni facoltative su Lichess, per scaricare le tue partite — il solo nome utente — o una partita — il solo ID). Dettagli in [`PRIVACY.md`](PRIVACY.md).

## Pubblicazione sul Chrome Web Store
Testi della scheda e giustificazione dei permessi in [`store/LISTING.md`](store/LISTING.md), icona 1024 px in
`store/icon-1024.png`, screenshot in `store/screenshots/`. L'informativa è già pronta come pagina web in `docs/privacy.html`
(generata da `PRIVACY.md` con `node scripts/build-privacy.mjs`; un test controlla che sia aggiornata). Per ottenere l'URL pubblico:
su GitHub apri *Settings → Pages*, scegli il branch `main` e la cartella `/docs`; l'indirizzo sarà
`https://<utente>.github.io/ChessKing/privacy.html`. Da fare a mano: attivare Pages (dopo il merge) e creare l'account sviluppatore Chrome (una tantum).

## Storia del progetto
Il racconto passo passo di come è stato costruito, con le decisioni prese e i limiti noti, è in [`docs/SVILUPPO.md`](docs/SVILUPPO.md).

## Sicurezza e contributi
Come segnalare una vulnerabilità: [`SECURITY.md`](SECURITY.md). Per contribuire: [`CONTRIBUTING.md`](CONTRIBUTING.md) e [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). Le impronte SHA-256 del motore e delle librerie sono in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) e controllate da un test.

## Licenza
GPL-3.0-or-later (include Stockfish, GPL). Licenze di terze parti in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
Progetto indipendente, non affiliato a Chess.com.
