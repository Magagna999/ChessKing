# Scheda Chrome Web Store

Versione del pacchetto: **1.1.0**. Screenshot da caricare (max 5, 1280×800): `store/screenshots/` → 1-analisi, 3-scouting, 6-piano, 7-aperture, 5-progressi. Icona: `store/icon-1024.png` (128 px nel pacchetto).

## Nome (campo localizzato `extName`)
- it: ChessKing – Analisi e scouting scacchi
- en: ChessKing – Chess analysis & scouting
- es: ChessKing – Análisis y scouting de ajedrez
- de: ChessKing – Schachanalyse & Scouting
- fr: ChessKing – Analyse et scouting d'échecs

(Il nome non contiene «chess.com»: chess.com chiede di non usare il suo nome per strumenti di terzi. Il nome nel testo descrittivo resta ammesso.)

## Descrizione breve (≤132 caratteri, in `_locales/*/messages.json`)
Analisi post-partita con Stockfish e scouting dell'avversario per chess.com e Lichess. Nessun aiuto sulle partite in corso.

## Descrizione dettagliata
**Fair play prima di tutto**: ChessKing analizza **solo partite già terminate**. Il motore non parte mai su una partita in corso e non offre alcun aiuto durante il gioco.

ChessKing aggiunge un pannello laterale a Chrome per migliorare agli scacchi: analizzi le tue partite, studi l'avversario, misuri i progressi, ti alleni sugli errori e studi le aperture.

**Analisi partita (Stockfish 19, in locale)**
• Le 3 mosse migliori in ordine, con valutazione e variante, e frecce sulla scacchiera
• Analisi adattiva: veloce su tutta la partita, più profonda sulle posizioni decisive
• Mosse classificate: migliore, buona, imprecisione, errore, svista
• Matti mancati, pezzi lasciati in presa, occasioni mancate e mosse brillanti
• Precisione per colore, grafico del vantaggio, lista mosse cliccabile
• Gestione del tempo: grafico per mossa, zeitnot ed errori sotto pressione
• Esporta il PGN annotato, aprilo su Lichess o crea un'immagine da condividere
• Analisi automatica a fine partita (disattivabile), stima del tempo e pulsante Annulla

**Scouting avversario (dati pubblici di chess.com)**
• Profilo, rating, andamento nel tempo, forma recente
• Riquadro «In sintesi», consigli automatici e piano di preparazione: cosa giocare con bianco e nero, cosa aspettarti, come usare il suo clock
• Repertorio: prima mossa, risposte a 1.e4/1.d4, linee più giocate con punteggio

**Aperture**
• Database aperto di Lichess incluso (3865 aperture e varianti), anche senza connessione
• Ricerca per nome o codice ECO, anteprima della posizione, guide brevi per le aperture principali (italiano e inglese)
• «Impara questa linea»: la linea diventa esercizi di ripasso

**Progressi e allenamento**
• Precisione nel tempo, fase in cui perdi più punti, errori ricorrenti, aperture da sistemare
• Le tue sviste diventano esercizi con ripasso a intervalli crescenti, allenamento di oggi e serie di giorni
• Esporta e importa i dati in un file sul tuo dispositivo

**Altre fonti (facoltative)**
• PGN incollato, partita Lichess da link, elenco delle tue partite Lichess: solo partite terminate; il permesso per lichess.org è chiesto solo quando usi la funzione

**Privacy**
Tutto gira nel tuo browser. Nessun account, nessuna analitica, nessun dato personale raccolto o venduto. L'estensione contatta solo le API pubbliche di chess.com e, solo se lo chiedi tu, lichess.org.

Interfaccia in italiano, inglese, spagnolo, tedesco e francese.

Progetto indipendente, non affiliato a Chess.com né a Lichess. Open source (GPL-3.0). Le guide sulle aperture sono consigli generali.

## Scopo unico (campo «Single purpose»)
Analizzare partite di scacchi già terminate e aiutare a prepararsi e allenarsi: analisi con il motore Stockfish, scouting dell'avversario dai dati pubblici, statistiche personali, studio delle aperture ed esercizi.

## Giustificazione dei permessi
- `sidePanel`: mostra l'interfaccia nel pannello laterale.
- `storage`: salva in locale username, preferenze, cache delle analisi, statistiche dei progressi ed esercizi di allenamento.
- `host: https://www.chess.com/*`: legge ID partita e nomi giocatori dalla pagina aperta per precompilare i campi; non legge né invia mosse.
- `host: https://api.chess.com/*`: scarica profilo, statistiche e partite pubbliche.
- `optional host: https://lichess.org/*`: **richiesto a runtime solo quando l'utente preme «Carica le mie partite da Lichess» o «Analizza questa partita»**; invia solo il nome utente Lichess scritto dall'utente o l'ID della partita, per scaricare partite terminate. Revocabile dall'utente.
- `wasm-unsafe-eval` (CSP): necessario per eseguire Stockfish in WebAssembly.

## Uso di codice remoto
Nessuno: tutto il codice (incluso il motore WASM e il database delle aperture) è nel pacchetto.

## Dichiarazione sull'uso dei dati (scheda «Privacy practices»)
Risposte consigliate: controllale con le domande che mostra il pannello al momento dell'invio.
- Dati raccolti dall'estensione e trasmessi fuori dal dispositivo: **nessuno** di tipo personale. Gli username inseriti dall'utente vanno solo alle API pubbliche di chess.com (e a Lichess, se l'utente usa quella funzione) per ottenere i dati richiesti.
- Contenuto del sito: l'ID partita e i nomi dei giocatori letti dalla pagina chess.com restano nel dispositivo.
- Spuntare le tre certificazioni: non vendo dati a terzi; non li uso per scopi non legati alla funzione principale; non li uso per valutare l'affidabilità creditizia.
- URL dell'informativa privacy: `https://<utente>.github.io/ChessKing/privacy.html` (pagina `docs/privacy.html`; attivare GitHub Pages sulla cartella `/docs`).

## Categoria
Giochi (o Strumenti)

## Lingue
Interfaccia e scheda in italiano, inglese, spagnolo, tedesco e francese (`_locales/`). Le guide sulle aperture sono scritte solo in italiano e inglese.

## Note per la revisione (campo facoltativo)
Il motore è usato solo su partite terminate (verificato dall'archivio di chess.com o dallo stato della partita su Lichess). Nessun codice remoto, nessuna analitica. Il solo permesso facoltativo (lichess.org) è chiesto al clic dell'utente.
