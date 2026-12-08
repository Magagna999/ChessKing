# Storia dello sviluppo di ChessKing

Racconto passo passo di come l'estensione è stata costruita, nell'ordine in cui è successo, con le decisioni prese e i limiti
noti. Le sigle tra parentesi sono i commit (`git log` mostra i dettagli).

## Idea di partenza
Un'estensione Chrome per chess.com che analizza le partite dell'utente con Stockfish, mostrando le mosse migliori in ordine,
e che studia gli avversari. Due regole fissate subito:

- **Fair play.** Il motore lavora **solo su partite già terminate**. Durante una partita in corso l'aiuto di un motore è
  vietato da chess.com, quindi l'estensione non lo offre. Lo scouting usa soltanto le API pubbliche.
- **Tutto in locale.** Nessun server, nessun account, nessuna analitica.

Vincolo di lavoro: l'ambiente di sviluppo non può raggiungere chess.com, quindi tutto è stato verificato in Chromium con dati
simulati (vedi «Cosa non è stato verificato»).

## Fase 1 – Le fondamenta (`5ce02c9`, `9c1ff04`, `7f1ee39`)
1. Estensione Manifest V3 con **pannello laterale**, Stockfish compilato in WebAssembly e libreria chess.js.
2. Prime due schede: **Partita** (3 mosse migliori, frecce, barra della valutazione) e **Avversario** (profilo, rating, aperture).
3. Client delle API pubbliche di chess.com con richieste **una alla volta e distanziate**, cache dei mesi e messaggi chiari
   su errori 403/429.
4. Motore portato da Stockfish 16 a **Stockfish 19 lite** (rete neurale integrata); versione *full* come opzione.

## Fase 2 – Qualità dell'analisi (`2dcc344`, `9d0d4e4`, `2b29b83`, `1b838e4`, `d364ca7`)
1. Logica estratta in **moduli puri** (`analysis.js`, `scouting.js`, `clock.js`…) che ricevono le dipendenze per parametro, così
   si testano con `node:test` senza browser.
2. Classificazione delle mosse, **matti mancati**, cache delle analisi, velocità regolabile.
3. **Tattiche**: pezzo in presa, occasione mancata, mossa brillante.
4. **Analisi adattiva**: passaggio veloce su tutta la partita (risultati subito consultabili), poi approfondimento solo delle
   posizioni decisive.
5. **Gestione del tempo** dai tempi nel PGN: tempo per mossa, zeitnot, errori sotto pressione; stessa lettura per l'avversario.
6. Scouting più ricco: repertorio, scontri diretti, andamento del rating, **PGN annotato**.

## Fase 3 – Automazione, grafica, lingue (`c5a420d`, `80e89f3`, `92d88c4`, `897cf57`, `1055a88`, `4dff466`)
1. **Analisi automatica a fine partita**: con il pannello aperto, quando la partita compare nell'archivio pubblico parte da sola.
   Un piccolo script di pagina dà solo un indizio («game over» nei nomi delle classi) per anticipare il controllo; non legge mosse.
2. **Nuova grafica** con tema chiaro/scuro, icone SVG, anelli di precisione, grafico cliccabile, stati vuoti e scheletri di caricamento.
3. **Italiano e inglese** con `t(chiave, variabili)`; un test verifica che ogni chiave esista in entrambe le lingue con gli stessi segnaposto.
4. **Icona** disegnata dall'utente (ritagliata nelle misure 16–128 px) e tema **blu/viola con accento oro** coerente con essa.

## Fase 4 – Nuove funzioni (`f63ac08`, `04fd10d`, `b594f07`, `3511db9`, `98725be`, `a76fa2d`)
1. **Progressi**: ogni partita analizzata è salvata in forma compatta; precisione nel tempo, fasi dove si perdono punti,
   errori ogni 100 mosse, aperture da sistemare, **finali per tipo**.
2. **Allenati**: svista ed errori diventano esercizi (trova la mossa giusta sulla scacchiera) con **ripasso a intervalli crescenti**.
3. **Piano di preparazione** contro l'avversario, con anteprima delle linee su una piccola scacchiera.
4. **Immagine da condividere** (PNG 1080×1080 generato in locale).
5. **Apri su Lichess**: copia il PGN annotato e apre la pagina di importazione; l'utente incolla, l'estensione non invia nulla.
6. **Motore completo opzionale** (~95 MB): non è nel pacchetto dello store (niente codice remoto); si scarica con uno script e si
   attiva con un flag di build.

## Fase 5 – Pubblicazione e controlli (`928ab98`, `aec9acb`, `36bd92e`, `001846b`, `e71502c`, `d5b4ee1`, `a3cd18d`, `9ab22b1`)
1. Pacchetto per il **Chrome Web Store** (script di build, scheda, giustificazione dei permessi, licenze, screenshot generati con dati di esempio).
2. **Diagnostica** copiabile: controlla pagina attiva, API di chess.com, archivio, avvio automatico, motore e archivio locale.
3. README riscritta, **CI su GitHub** (test veloci + pacchetto leggero) e **test end-to-end** in Chromium con l'estensione caricata e chess.com simulato.
4. Un errore trovato dalla CI (richieste a file inesistenti nel pacchetto leggero) ha portato a sostituire la verifica con un flag di build.
5. Accessibilità della scacchiera di allenamento (tastiera ed etichette per lettori di schermo).

## Fase 6 – Pulizia del codice e robustezza (`d465d22` → `97b286f`, `9989b19`)
Dopo aver elencato i miglioramenti possibili, sono stati fatti in quest'ordine:

1. **Divisione di `sidepanel.js`** in `app.js` e un modulo per scheda (`views/*.js`). Un test end-to-end ha subito rivelato una
   dimenticanza (il modulo dello scouting non era importato) e il problema è stato corretto prima di pubblicare.
2. **Errori ignorati registrati** (`errlog.js`) e mostrati nel rapporto di Diagnostica.
3. **Quota di storage**: la cache dei mesi di chess.com ha ora un tetto (24 mesi, i più vecchi scartati).
4. **Sicurezza HTML**: un test statico verifica che i campi che arrivano da fuori (nomi, titoli, messaggi) passino sempre da `esc()`.
5. **Lingue in file separati** (`locales/it.js`, `locales/en.js`): per aggiungerne una basta copiare e registrarla.
6. **Test dei flussi mancanti**: cambio lingua, tema della scacchiera, pulsante Lichess.
7. **Helper condivisi** tra le viste (immagini dei pezzi, conversione delle mosse).
8. **Esporta / importa i dati** in un file JSON (`backup.js`): unione senza duplicati, validazione, i progressi di ripasso esistenti prevalgono.
9. **Pannello Impostazioni** dietro un'icona a ingranaggio: lingua, tema, velocità, motore, analisi automatica, Diagnostica.
10. **Accessibilità**: test sui contrasti (livello AA) con correzione del colore d'accento nel tema chiaro; elenchi di partite ed errori usabili da tastiera.
11. **Stima del tempo rimanente** durante l'analisi e pulsante **Annulla**.
12. **Approfondisci questa posizione**: rianalisi di 6 secondi della posizione corrente, solo a revisione completata.
13. Un test della CI è risultato instabile (cliccava prima che il pannello fosse pronto): ora il pannello espone un segnale «pronto» e i test lo attendono.
14. **Messaggi d'errore chiari** (utente inesistente, troppe richieste, server, rete), **evidenziazione del campo username** alla prima
    apertura, test del **content script** su pagine chess.com simulate con layout diversi, e **informativa privacy pubblicabile**
    (`docs/privacy.html`, generata da `PRIVACY.md` e controllata da un test).

## Fase 7 – Interfaccia e grafica
Partendo dalle schermate reali in tema scuro e chiaro (generate con Playwright), sono state fatte queste scelte di progetto:

1. **Icona delle impostazioni**: sembrava un sole, ora è un ingranaggio.
2. **Intestazione**: logo e username scorrono via; resta fissa solo la barra delle schede (prima ~165 px fissi in un pannello stretto).
3. **Revisione della partita**: l'esito della mossa corrente è dentro il riquadro della scacchiera; «Immagine», «Lichess» e «PGN» in una riga da tre.
4. **Gerarchia nello scouting**: un **consiglio principale** in evidenza e gli altri consigli più sobri, raggruppati.
5. **Stati vuoti** con la mascotte dell'icona al posto delle forme generiche.
6. **Allenati**: **serie di giorni** e obiettivo giornaliero (5 esercizi), con regola chiara: la serie resta valida fino a ieri se oggi non ti sei ancora allenato, si spezza con un giorno saltato. I giorni sono inclusi nel backup.
7. **Barra compatta** nella revisione: quando la scacchiera esce dalla vista compare sotto le schede una riga con mossa corrente, mossa migliore e valutazione; un clic riporta alla scacchiera.
8. **Rifiniture**: segnale visivo a fine analisi, token di design condivisi (spaziature, curva di movimento, altezza dei bersagli), aree cliccabili più grandi.

Restano idee di design non fatte: illustrazioni dedicate per ogni stato vuoto, animazione per le mosse brillanti.

## Fase 8 – Preparazione alla pubblicazione del codice
Controllo di cosa serve a un repository pubblico, anche per la sicurezza:

1. **`SECURITY.md`** con segnalazione privata e principi di progetto; **`CONTRIBUTING.md`**, codice di condotta, modelli per issue e pull request.
2. **Impronte SHA-256** del motore e di chess.js in `THIRD_PARTY_NOTICES.md`, con test (`tests/integrity.test.mjs`); i file del motore *lite* risultano identici al pacchetto npm `stockfish@19.0.1`. Lo script che scarica il motore completo ora **verifica le impronte** e si ferma se non corrispondono.
3. **Dependabot** (npm e GitHub Actions), **CodeQL**, e **permessi minimi** (`contents: read`) nel workflow.
4. Nessun segreto trovato nel codice e nella cronologia.
5. **Primo esito di CodeQL** (4 segnalazioni): una era reale ma innocua (un `.replace` che sostituiva una stringa con sé stessa in `analysis.js`, rimosso); le altre tre erano in `extension/lib/chess.js`, libreria di terzi non modificata (ha un'impronta verificata da un test) e non raggiunta dall'estensione. Le cartelle `extension/lib`, `extension/engine` e `extension/pieces` sono escluse dalla scansione (`.github/codeql/codeql-config.yml`). Un aggiornamento di chess.js va fatto dal progetto originale.
6. **Verifica finale**: 86 test veloci, 19 end-to-end, pacchetto `npm run pack` di 1,5 MB senza file di test, `.env` o mappe, motore completo escluso.

Da fare dalle impostazioni di GitHub o con una decisione del titolare: protezione del ramo `main`, attivare la segnalazione privata delle vulnerabilità e la scansione dei segreti, controllare perché GitHub non riconosce la licenza, dichiarare la licenza di icona e mascotte, scegliere un nome senza «chess.com» nel titolo dello store, e decidere se cambiare l'email personale visibile nel primo commit.

## Fase 9 – Confronto con i maestri (opzionale)
Richiesto esplicitamente dall'utente, dopo che era stato tenuto fuori per motivi di privacy. Scelte fatte per non tradire il principio «tutto in locale»:

1. **Spento di default**. Nelle Impostazioni c'è un interruttore che dichiara a chiare lettere che le posizioni vengono inviate a Lichess.
2. **Permesso facoltativo**: `optional_host_permissions` per `https://explorer.lichess.ovh/*`. Chrome lo chiede solo quando si attiva l'interruttore e viene rimosso quando si spegne; se l'utente rifiuta, l'opzione resta spenta. All'avvio l'opzione resta attiva solo se anche il permesso è ancora concesso.
3. **Dati minimi**: va fuori solo la posizione (FEN senza numero di mossa), niente username né partita. Un test controlla l'indirizzo delle richieste.
4. **Gentile col servizio**: richieste una alla volta, distanziate di 700 ms, attesa di 350 ms mentre si scorrono le mosse, cache in memoria.
5. **Cosa mostra**: sotto le mosse migliori, le mosse più giocate dai maestri nella posizione con percentuali bianco/patta/nero, l'evidenza della mossa che hai giocato («giocata da N maestri» oppure «nessun maestro l'ha giocata») e le partite di riferimento con link a Lichess. I nomi arrivano da fuori e passano da `esc()`.
6. Informativa privacy, scheda dello store e `SECURITY.md` aggiornate.

Limite noto: dall'ambiente di sviluppo `explorer.lichess.ovh` non era raggiungibile, quindi la funzione è provata solo con risposte simulate. Se Lichess richiede un accesso per questo servizio (risposta 401/403) l'estensione mostra un messaggio chiaro e non funziona finché non lo si gestisce.

## Fase 10 – Giro di miglioramenti (codice e funzioni)
Partendo da un elenco di cosa farebbe una persona nuova al progetto e un utente, è stato fatto tutto:

**Codice**
1. **`ARCHITECTURE.md`**: mappa delle cartelle, dei moduli puri, delle chiavi di storage e delle regole da non rompere.
2. **Template HTML sicuro** (`html.js`, `h\`…\``): ogni valore interpolato è protetto di default; usato nelle viste nuove, con test dedicati. Le viste più vecchie usano ancora `esc()` (coperte dal test statico).
3. **`views/game.js` diviso** in `game.js` (elenco, analisi, azioni), `review.js` (riquadri) e `board.js` (scacchiera e mosse migliori).
4. **ESLint funzionante** (flat config) e **controllo dei tipi** con `tsc` sui moduli puri via JSDoc: entrambi nella CI. Sono emersi e corretti un array sparso e alcune forme dei dati.
5. **Test e2e più veloci**: due alla volta (ognuno ha il suo profilo Chromium) e niente attese fisse (il content script si interroga finché risponde).

**Funzioni**
6. **Schemi ricorrenti** (`patterns.js`): dopo 12 partite, fino a 4 osservazioni (fase debole, colore, ritmo, effetto dopo una sconfitta, sviste ovunque, apertura debole) con un consiglio ciascuna.
7. **Allenamento di oggi** (`pickDaily`): 5 esercizi, i più utili prima, mai più di 2 per partita.
8. **Impara questa linea**: la linea del piano di preparazione diventa esercizi di ripasso.
9. **PGN incollato** (`pgn.js`): solo partite terminate; se non sei uno dei giocatori la revisione non salva statistiche.
10. **Partite da Lichess** (`lichess.js`, facoltativo, permesso richiesto solo al clic).
11. **Segno sull'icona** a fine analisi se non guardi il pannello (nessun permesso in più).
12. **Spagnolo, tedesco e francese**; la lingua del browser è riconosciuta; test su chiavi, segnaposto e traduzioni mancanti.

Non verificato: Lichess reale (partite e confronto) e traduzioni da parte di madrelingua.

## Come è verificato
- **107 test veloci** (`npm test`): logica pura, chiavi di traduzione, contrasti AA, sicurezza dell'HTML, backup, errori, informativa.
- **25 test end-to-end** (`npm run test:e2e`): Chromium con l'estensione caricata e API di chess.com simulate.
- **CI su GitHub**: entrambi i gruppi su ogni push della pull request.

## Cosa non è stato verificato
- **Il sito reale di chess.com.** Selettori della pagina, riconoscimento della fine partita e ritardo di comparsa nell'archivio
  pubblico sono stati provati solo su pagine simulate. È il primo test da fare: aprire una partita finita, premere **Analizza partita
  aperta** e, se serve, usare **Diagnostica** (Impostazioni) per ottenere un rapporto da condividere.
- **Il confronto con i maestri** (fase 9) è provato solo con risposte simulate di Lichess: il servizio reale non era raggiungibile
  e potrebbe richiedere un accesso.
- Il **watcher dell'analisi automatica** è coperto da un test end-to-end su una pagina chess.com simulata (rileva la partita aperta e avvia l'analisi), ma non è provato sul sito reale.

## Da fare a mano
1. Provare su chess.com reale (vedi sopra).
2. Attivare **GitHub Pages** (Settings → Pages → cartella `/docs`) per ottenere l'indirizzo pubblico dell'informativa.
3. Creare l'account sviluppatore Chrome e caricare lo zip di `npm run pack`.
4. Decidere il merge della pull request.

## Fase 11 – Aperture
- **Dati**: `scripts/build-openings.mjs` scarica i TSV di `lichess-org/chess-openings` (CC0), toglie i numeri di mossa, verifica ogni linea con chess.js e scrive `extension/data/openings.js` (357 KB, 3865 righe). Nessuna rete a runtime.
- **`openings.js`** (puro, testato): `identify` (variante più lunga che coincide con le mosse), `lookup` (dal nome di chess.com, con ripiego sul prefisso), `search` (nome o ECO), famiglie.
- **Scheda Aperture**: elenco delle famiglie, ricerca, varianti con anteprima della posizione (stessa scacchierina dell'Avversario) e «Impara con il Bianco/Nero» (esercizi `kind: 'line'` con `book: true`).
- **Collegamenti**: pulsante libro nelle aperture dell'avversario e in quelle deboli dei Progressi; sopra la revisione il nome dell'apertura giocata.
- **Guide scritte** (`data/guides.js`): idea, piano di gioco e cosa evitare per 16 aperture principali, in italiano e inglese (le altre lingue mostrano l'inglese). Testi scritti per ChessKing, consigli generali: test controllano che ogni famiglia esista e che le tre parti ci siano.

## Checklist prima di dire «fatto»
1. `npm run lint && npm run typecheck && npm test && npm run test:e2e` tutti verdi (un test instabile si indaga, non si ignora).
2. Screenshot reali del pannello (440 px) di ogni schermata toccata, in almeno due lingue: niente testi troncati, niente elementi fuori posto.
3. Se la funzione usa dati esterni, prova con i casi limite (nomi lunghi, dati mancanti, risposta d'errore).
4. Ogni testo nuovo ha la chiave in tutte le lingue; la fonte di ogni dato incluso è in `THIRD_PARTY_NOTICES.md` con licenza e SHA-256.
5. Dire chiaramente cosa **non** è stato provato (chess.com e Lichess reali, traduzioni da madrelingua).
6. Non toccare il lavoro non salvato mentre un processo è in corso (per confronti usare una copia separata, non `git stash`).

## Fase 12 – Lichess: niente confronto con i maestri, sì analisi delle partite
- **Rimosso il confronto con i maestri** (fase 9): l'explorer di Lichess può richiedere un login e dal mio ambiente non era verificabile; meno permessi, meno servizi da mantenere. Via `masters.js`, la vista, il permesso `explorer.lichess.ovh`, l'interruttore nelle impostazioni e i test.
- **Analisi di una partita Lichess** (`lichess.js`: `parseLichessId`, `lichessGame`): link o ID in «Altre fonti», oppure «Analizza partita aperta» da una scheda lichess.org (visibile solo se il permesso facoltativo è già concesso: nessun content script nuovo). Solo partite **terminate** (stato diverso da `created`/`started`), solo scacchi standard; se non sei uno dei due giocatori la revisione è dal Bianco e senza statistiche.
- **Non provato con Lichess reale** (dal mio ambiente non è raggiungibile): formato JSON di `/game/export/{id}` verificato sulla documentazione, risposte simulate nei test.

## Fase 13 – Verso la pubblicazione
- **Nome**: resta «ChessKing»; dal nome dell'estensione è stato tolto «chess.com» (chess.com chiede di non usare il suo nome per strumenti di terzi). Il nome è localizzato (`extName` in `_locales`, 5 lingue) e la descrizione cita chess.com e Lichess. Versione 1.1.0.
- **Scheda dello store** (`store/LISTING.md`) riscritta: fair play in apertura, funzioni attuali, scopo unico, permessi, dichiarazione dati, note per la revisione.
- **Screenshot**: 5 (analisi, scouting, piano, aperture, progressi), rigenerati con `scripts/store-screenshots.cjs`.
- **Pacchetto** provato: zip 1,8 MB, installato da zip senza errori, nome e versione corretti.
- **Da fare a mano**: account sviluppatore, GitHub Pages per l'URL dell'informativa, diritti su icona e mascotte, prova su chess.com e Lichess reali.

