# Contribuire a ChessKing

Grazie dell'interesse! Il progetto è piccolo e senza dipendenze di runtime.

## Prima di iniziare
- Leggi `README.md` (funzioni, struttura) e `docs/SVILUPPO.md` (come è stato costruito e perché).
- **Regola di fair play:** l'analisi con motore resta limitata alle partite **già terminate**. Proposte che offrono
  aiuto durante partite in corso non verranno accettate.
- Nessun nuovo permesso nel manifest né codice remoto senza una discussione preventiva in una issue.

## Ambiente
```bash
npm test                              # test veloci (Node >= 20, nessuna dipendenza)
npm install && npx playwright install chromium
npm run test:e2e                      # test end-to-end con l'estensione caricata
```

## Regole per le modifiche
1. Logica nuova in moduli puri con dipendenze passate per parametro, con test in `tests/`.
2. Testi dell'interfaccia solo tramite `t('chiave')`, in **tutte** le lingue di `extension/locales/` (un test lo verifica).
3. Dati esterni in HTML sempre con `esc()` (lo verifica `tests/html-safety.test.mjs`).
4. Se cambi `PRIVACY.md`, rigenera la pagina: `node scripts/build-privacy.mjs`.
5. Se tocchi motore o librerie, aggiorna le impronte in `THIRD_PARTY_NOTICES.md`.
6. Un commit per modifica logica, messaggio chiaro. La CI (test + e2e) deve essere verde.

## Licenza
Contribuendo accetti che il tuo contributo sia rilasciato con la licenza del progetto (GPL-3.0-or-later).
