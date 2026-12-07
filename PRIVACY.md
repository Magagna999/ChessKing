# Informativa sulla privacy – ChessKing

**Ultimo aggiornamento:** 7 dicembre 2026

ChessKing è un'estensione per browser che gira interamente sul tuo dispositivo.

## Dati trattati
- **Username chess.com** che inserisci, **velocità di analisi** scelta e **analisi già calcolate** (cache): salvati
  solo nel `chrome.storage.local` del tuo browser. Non vengono inviati a nessun server nostro.
- **Pagina chess.com aperta:** lo script di contenuto legge solo l'ID della partita e i nomi dei giocatori dall'URL e
  dalla pagina, per precompilare i campi. Cerca inoltre nella pagina la comparsa di un elemento “game over” (solo i nomi di classe) per sapere che la partita è finita. Non legge né trasmette mosse, messaggi o altri contenuti.

## Comunicazioni di rete
L'estensione contatta **solo** le API pubbliche di chess.com (`https://api.chess.com/pub/…`) per scaricare profilo,
statistiche e partite dell'username richiesto. Il motore Stockfish e la libreria di scacchi sono inclusi
nell'estensione e funzionano in locale (WebAssembly): nessuna posizione viene inviata a servizi esterni.

## Cosa non facciamo
Nessuna raccolta di dati personali, nessuna analitica, nessun tracciamento, nessuna pubblicità, nessuna vendita o
condivisione di dati con terzi, nessun server gestito da noi.

## Controllo dei dati
Puoi cancellare username e cache rimuovendo l'estensione o i dati dalle impostazioni di Chrome.

## Contatti
Apri una segnalazione nel repository del progetto.
