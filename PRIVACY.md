# Informativa sulla privacy – ChessKing

**Ultimo aggiornamento:** 7 dicembre 2026

ChessKing è un'estensione per browser che gira interamente sul tuo dispositivo.

## Dati trattati
- **Username chess.com** che inserisci, **preferenze** (velocità, lingua, motore, tema della scacchiera), **analisi già calcolate** (cache), **statistiche delle tue partite analizzate** (precisione, errori, aperture, finali) ed **esercizi di allenamento** generati dai tuoi errori: salvati
  solo nel `chrome.storage.local` del tuo browser. Non vengono inviati a nessun server nostro.
- **Pagina chess.com aperta:** lo script di contenuto legge solo l'ID della partita e i nomi dei giocatori dall'URL e
  dalla pagina, per precompilare i campi. Cerca inoltre nella pagina la comparsa di un elemento “game over” (solo i nomi di classe) per sapere che la partita è finita. Non legge né trasmette mosse, messaggi o altri contenuti.

## Comunicazioni di rete
L'estensione contatta **solo** le API pubbliche di chess.com (`https://api.chess.com/pub/…`) per scaricare profilo,
statistiche e partite dell'username richiesto. Il motore Stockfish e la libreria di scacchi sono inclusi
nell'estensione e funzionano in locale (WebAssembly): nessuna posizione viene inviata a servizi esterni, **a meno che tu attivi la funzione facoltativa descritta qui sotto**.

## Confronto con i maestri (facoltativo, spento di default)
Nelle Impostazioni puoi attivare «Confronto con i maestri». Solo se lo attivi, Chrome ti chiede il permesso di contattare `https://explorer.lichess.ovh` e, per ogni posizione che guardi nella revisione, l'estensione invia a quel servizio di Lichess **la sola posizione** (la stringa FEN senza il numero di mossa) per mostrare cosa giocano i maestri. **Non** vengono inviati username, partite intere, indirizzo della pagina o altri dati; Lichess vede comunque il tuo indirizzo IP, come ogni sito. I risultati sono tenuti solo in memoria. Spegnendo l'opzione l'estensione smette di contattare Lichess e rimuove il permesso. Vale l'[informativa di Lichess](https://lichess.org/privacy).

## Cosa non facciamo
Nessuna raccolta di dati personali, nessuna analitica, nessun tracciamento, nessuna pubblicità, nessuna vendita o
condivisione di dati con terzi, nessun server gestito da noi.

## Partite da Lichess (facoltativo)
Nella scheda Partita, «Altre fonti», puoi caricare le tue partite pubbliche da Lichess. Solo quando premi «Carica le mie partite da Lichess» Chrome ti chiede il permesso per `https://lichess.org` e l'estensione invia a Lichess **solo il nome utente Lichess che hai scritto** per scaricare le tue partite terminate. Le partite restano sul tuo dispositivo. Puoi revocare il permesso con il pulsante apposito o da Chrome. Anche **incollare un PGN** è facoltativo e resta tutto in locale: nulla viene inviato.

## Segno sull'icona
Se non stai guardando il pannello, a fine analisi l'icona della barra degli strumenti mostra un «✓». È solo un segno locale (nessuna notifica di sistema, nessun permesso in più) e si può disattivare nelle Impostazioni.

## Appunti e Lichess
Il pulsante “Apri su Lichess” copia il PGN annotato negli appunti **solo quando lo premi** e apre la pagina `lichess.org/paste` in una nuova scheda: l'estensione non invia nulla a Lichess, sei tu a incollare il testo. L'immagine da condividere viene creata localmente e scaricata sul tuo dispositivo.

## Esportazione dei dati
Il pulsante “Esporta dati” (scheda Progressi) salva statistiche, esercizi e impostazioni in un file JSON sul tuo dispositivo; “Importa dati” lo rilegge. Il file non viene inviato a nessuno.

## Controllo dei dati
Puoi cancellare le statistiche con il pulsante “Azzera statistiche” nella scheda Progressi, oppure username, cache ed esercizi rimuovendo l'estensione o i dati dalle impostazioni di Chrome.

## Contatti
Apri una segnalazione nel repository del progetto.
