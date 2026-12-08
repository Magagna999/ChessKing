# Sicurezza

## Segnalare una vulnerabilità
**Non aprire una issue pubblica** per problemi di sicurezza. Usa la segnalazione privata di GitHub:
scheda **Security → Report a vulnerability** di questo repository (se non la vedi, apri una issue chiedendo solo un
contatto riservato, senza dettagli tecnici). Ricevi una risposta entro pochi giorni; il problema viene corretto e
reso pubblico dopo la correzione.

## Cosa è considerato un problema di sicurezza
- esecuzione di codice o iniezione di HTML tramite dati di chess.com o del PGN;
- lettura o invio a terzi di dati dell'utente (username, statistiche, esercizi);
- permessi o contenuti remoti non dichiarati nel manifest;
- file del motore o librerie alterati rispetto a quelli dichiarati in `THIRD_PARTY_NOTICES.md`.

## Principi di progetto
- Permessi minimi: `sidePanel`, `storage` e solo `https://www.chess.com/*` e `https://api.chess.com/*`. In più due permessi **facoltativi** (`https://explorer.lichess.ovh/*` per il confronto con i maestri e `https://lichess.org/*` per caricare le proprie partite), chiesti solo quando l'utente usa quelle funzioni e revocabili; vedi `PRIVACY.md`.
- Nessun codice remoto: motore (WebAssembly) e librerie sono nel pacchetto; la politica di sicurezza dei contenuti
  consente solo `'self'` e `'wasm-unsafe-eval'`.
- Dati solo in locale (`chrome.storage.local`); nessun server, nessuna analitica.
- Ogni campo che arriva da fuori passa da `esc()` prima di finire in HTML; `tests/html-safety.test.mjs` lo verifica.
- Le impronte SHA-256 del motore e delle librerie sono in `THIRD_PARTY_NOTICES.md` e verificate da `tests/integrity.test.mjs`
  e dallo script di download del motore completo.

## Versioni supportate
Solo l'ultima versione sul ramo `main` / sullo store.
