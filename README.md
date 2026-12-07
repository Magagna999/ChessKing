# ChessKing – estensione Chrome per chess.com

Estensione (Manifest V3, pannello laterale) con due funzioni:

1. **Analisi partita con Stockfish** (WASM, locale): valutazione di ogni posizione, le 3 mosse migliori in ordine
   (con linea e valutazione), classificazione delle mosse (ottima / imprecisione / errore / svista), precisione
   per colore, grafico del vantaggio ed elenco degli errori principali.
2. **Scouting avversario** dalle API pubbliche di chess.com: profilo, rating, forma recente, aperture preferite
   (e relativo punteggio) con bianco e nero, ritmi di gioco, come vince/perde e consigli automatici.

Interfaccia: design system con tema chiaro/scuro automatico, icone SVG, anelli di precisione, grafico del vantaggio
cliccabile, scacchiera con coordinate e badge di valutazione, scheletri di caricamento e stati vuoti.

**Analisi automatica a fine partita:** con il pannello aperto su una pagina di partita (e il tuo username inserito)
l'estensione controlla l'archivio pubblico di chess.com e, appena la partita risulta terminata, avvia da sola
l'analisi. La pagina fornisce solo un indizio ("game over") per anticipare i controlli; in ogni caso il motore parte
solo quando la partita è nell'archivio delle partite finite. Si disattiva dall'interruttore nel pannello.

**Gestione del tempo** (dai tempi dei PGN): nella revisione un grafico del tempo speso per mossa con le fasi di zeitnot,
media per mossa, mossa più lunga ed errori commessi in zeitnot; nello scouting quanto spesso l'avversario va in zeitnot e
quanto gioca in fretta.

**Analisi a tempo adattivo:** un primo passaggio veloce su tutta la partita (i risultati sono subito consultabili),
poi un approfondimento automatico delle sole posizioni decisive (errori, svista, matti mancati, tattiche) con più tempo.

Altre funzioni: lista mosse cliccabile e colorata, segnalazione dei **matti mancati**, cache delle analisi (le partite già
analizzate si riaprono subito), velocità di analisi regolabile, **export del PGN annotato** (eval, ?!/?/??, mossa migliore),
**tattiche** (pezzo lasciato in presa, occasione mancata, mossa brillante), **scontri diretti** con te, **andamento del rating** e **repertorio dell'avversario** (prima mossa, risposte a
1.e4/1.d4 e linee più giocate, con frequenza e punteggio).

## Diagnostica
In fondo al pannello c'è «Diagnostica»: controlla scheda attiva, API di chess.com, motore e archivio locale e produce un
rapporto da copiare, utile per segnalare problemi.

## Sviluppo e test
```bash
npm test   # test automatici (Node ≥ 20) sulla logica di scouting e di valutazione delle mosse
```
La logica pura sta in `extension/scouting.js` e `extension/analysis.js`; l'interfaccia in `extension/sidepanel.*`.

## Pubblicazione sul Chrome Web Store
```bash
npm run pack   # crea dist/chessking-<versione>.zip
```
Nella cartella `store/` ci sono testi della scheda e giustificazione dei permessi, in `PRIVACY.md` l'informativa
privacy, in `THIRD_PARTY_NOTICES.md` le licenze (il progetto è GPL-3.0-or-later perché include Stockfish).
Gli screenshot 1280×800 sono in `store/screenshots/` (rigenerabili con `node scripts/store-screenshots.cjs`, dati di esempio).
Mancano da preparare a mano: URL pubblico dell'informativa privacy e
account sviluppatore Chrome (una tantum).

## Fair play
L'analisi con motore è volutamente limitata alle **partite già terminate** (vengono lette dall'archivio pubblico
di chess.com): durante una partita in corso contro un umano l'aiuto di un engine è vietato dal regolamento
chess.com e porta al ban. Lo scouting dell'avversario usa solo dati pubblici.

## Installazione
1. `chrome://extensions` → attiva **Modalità sviluppatore**
2. **Carica estensione non pacchettizzata** → seleziona la cartella `extension/`
3. Apri chess.com, clicca l'icona ♚ per aprire il pannello laterale, inserisci il tuo username.

## Uso
- **Analisi partita**: «Analizza partita aperta» (pagina `…/game/live/ID` di una partita finita) oppure scegli
  dalle ultime partite. Frecce ◀ ▶ (o tastiera) per scorrere le mosse.
- **Avversario**: scrivi l'username (o «Rileva avversario dalla pagina») e premi «Analizza profilo».

## Note tecniche
- Stockfish 19 (WASM, thread singolo, rete NNUE integrata, versione *lite* ~2 MB) e chess.js sono inclusi in `extension/engine` e `extension/lib` (licenze GPL / BSD nelle cartelle).
- **Motore completo (opzionale)**: Stockfish 19 *full* (~95 MB) è più forte ma più lento e pesante. Non è incluso nel pacchetto dello store. Per usarlo: `npm run fetch-engine` (scarica i file dal pacchetto npm `stockfish` in `extension/engine/`, ignorati da git), poi carica la cartella `extension/` come estensione non pacchettizzata oppure crea lo zip con `npm run pack:full`. Nel pannello compare il menu **Motore** (Lite / Completo). A parità di tempo il completo raggiunge una profondità minore ma valuta meglio: conviene con velocità “Profonda”.
- I dati dello scouting si basano sulle ultime ~300 partite degli ultimi 3 mesi: con campioni piccoli le tendenze sono indicative.

## Lingue

L'interfaccia è disponibile in **italiano** e **inglese**. All'avvio il pannello usa la lingua del browser (italiano → IT, altrimenti EN); il selettore IT/EN in alto a destra permette di cambiarla e la scelta viene ricordata. I testi stanno in `extension/locales.js`; `tests/i18n.test.mjs` verifica che ogni chiave esista in entrambe le lingue con gli stessi segnaposto. La diagnostica resta in italiano.

## Progressi

Ogni partita analizzata (con il tuo username impostato) viene salvata in locale come record compatto. La scheda **Progressi** mostra precisione media e andamento, la fase in cui perdi più punti (apertura/mediogioco/finale), errori ogni 100 mosse, risultati per colore e ritmo e le aperture da sistemare. Nessun dato lascia il browser; il pulsante "Azzera statistiche" cancella tutto.

## Allenati sui tuoi errori

Dopo ogni analisi, le tue sviste ed errori diventano esercizi (posizione prima della mossa sbagliata). Nella scheda **Allenati** devi trovare la mossa giusta cliccando sulla scacchiera: sono accettate la migliore e le alternative quasi equivalenti secondo Stockfish. Le risposte esatte tornano a intervalli crescenti (1, 3, 7, 14, 30 giorni), quelle sbagliate subito. Tutto resta in locale.

## Piano di preparazione

Nella scheda **Avversario**, dopo lo scouting, un card propone cosa giocare: con il bianco la prima mossa (1.e4 o 1.d4) contro cui lui rende meno e la risposta che si aspetta; con il nero cosa aspettarti e il suo punto debole col bianco; più indicazioni sul ritmo (zeitnot, gioco rapido). Le linee tipiche si aprono su una piccola scacchiera.

## Immagine da condividere

Nella revisione di una partita, il pulsante **Immagine da condividere** genera un PNG 1080×1080 (esito, precisione dei due giocatori, conteggio di sviste/errori/imprecisioni/mosse brillanti, grafico della valutazione) generato interamente in locale.

## Lichess e finali

- **Apri su Lichess**: copia il PGN annotato negli appunti e apre la pagina di importazione di Lichess; tu incolli e premi “Importa”. Nessun dato viene inviato in automatico.
- **Finali**: nei Progressi, il tipo di finale raggiunto in ogni partita (pedoni, torri, donne, alfieri, cavalli…) con la perdita media per mossa e il punteggio, e un avviso sul tipo che ti costa di più.
