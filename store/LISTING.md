# Scheda Chrome Web Store

## Nome
ChessKing – Analisi e scouting per chess.com

## Descrizione breve (≤132 caratteri)
Analizza le tue partite finite con Stockfish e studia il profilo e le aperture dell'avversario su chess.com.

## Descrizione dettagliata
ChessKing aggiunge un pannello laterale a Chrome con quattro strumenti per migliorare agli scacchi.

**Analisi partita (Stockfish 19, locale)**
• Le 3 mosse migliori in ordine, con valutazione e variante, e frecce sulla scacchiera
• Analisi adattiva: veloce su tutta la partita, più profonda sulle posizioni decisive
• Mosse classificate: migliore, buona, imprecisione, errore, svista
• Matti mancati, pezzi lasciati in presa, occasioni mancate e mosse brillanti
• Precisione per colore, grafico del vantaggio, lista mosse cliccabile
• Gestione del tempo: grafico per mossa, zeitnot ed errori sotto pressione
• Esporta il PGN annotato, aprilo su Lichess o crea un'immagine da condividere
• Analisi automatica a fine partita (disattivabile), stima del tempo e possibilità di annullare
• Approfondimento di una singola posizione a revisione completata

**Scouting avversario (dati pubblici)**
• Profilo, rating e andamento nel tempo, forma recente
• Aperture e repertorio: prima mossa, risposte a 1.e4/1.d4, linee più giocate con punteggio
• Come vince e come perde, scontri diretti con te
• Consigli automatici e piano di preparazione: cosa giocare con bianco e nero, cosa aspettarti, come usare il suo clock

**Progressi**
• Precisione nel tempo, fase in cui perdi più punti (apertura, mediogioco, finale)
• Errori ogni 100 mosse, risultati per colore e ritmo, aperture e finali da sistemare
• Esporta e importa i tuoi dati in un file sul tuo dispositivo

**Allenati**
• Le tue sviste diventano esercizi: ritrova la mossa giusta, con ripasso a intervalli crescenti

**Fair play**
L'analisi con il motore è attiva solo su partite già terminate: ChessKing non offre alcun aiuto sulle partite in corso.

**Privacy**
Tutto gira nel tuo browser. Nessun dato personale raccolto o inviato a terzi; l'estensione contatta solo le API pubbliche di chess.com.

Progetto indipendente, non affiliato a Chess.com. Open source (GPL-3.0).

## Giustificazione dei permessi
- `sidePanel`: mostra l'interfaccia nel pannello laterale.
- `storage`: salva in locale username, preferenze, cache delle analisi, statistiche dei progressi ed esercizi di allenamento.
- `host: https://www.chess.com/*`: legge ID partita e nomi giocatori dalla pagina aperta per precompilare i campi.
- `host: https://api.chess.com/*`: scarica profilo, statistiche e partite pubbliche.
- `optional host: https://lichess.org/*`: **richiesto a runtime solo quando l'utente preme «Carica le mie partite da Lichess»**; invia solo il nome utente Lichess scritto dall'utente per scaricare le sue partite terminate. Revocabile dall'utente.
- `optional host: https://explorer.lichess.ovh/*`: **richiesto a runtime solo se l'utente attiva** «Confronto con i maestri» (spento di default); invia la sola posizione (FEN senza contatori) per mostrare le mosse giocate dai maestri. Rimosso quando l'opzione viene spenta.
- `wasm-unsafe-eval` (CSP): necessario per eseguire Stockfish in WebAssembly.

## Uso di codice remoto
Nessuno: tutto il codice (incluso il motore WASM) è nel pacchetto.

## Categoria
Giochi / Strumenti

## Lingue

UI in italiano e inglese (selezione automatica + selettore manuale). Descrizione manifest localizzata (`_locales/it`, `_locales/en`).

Lingue dell'interfaccia: italiano e inglese.
