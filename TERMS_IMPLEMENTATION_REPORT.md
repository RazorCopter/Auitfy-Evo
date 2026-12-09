# Report di implementazione dei Termini e Condizioni

Autify 5.8.0 · Termini 2.0 · 9 dicembre 2026

## Analisi iniziale e decisioni

Autify serve il frontend statico Next.js davanti a FastAPI. Il dialogo About conteneva un testo locale senza versione documentale o presa visione persistente. Le API operative condividevano `verify_auth`, che già verificava token, ruoli e identità correnti su MongoDB. Il backup usava un registro unico delle collection e transazioni del replica set. L’audit supportava registrazione atomica delle mutazioni. Le licenze erano gestite da un router separato e il ripristino amministrativo restava accessibile in manutenzione.

Il backend ora pubblica le versioni ufficiali da un manifest distribuito con l’immagine Autify. Il Markdown della 2.0 è identico all’allegato. La versione precedente mostrata dall’app è stata trasferita nello storico come testo d’archivio. La selezione della versione si basa sulla data di decorrenza UTC. Le prese visioni usano l’identità stabile dell’account e vengono salvate con l’audit nello stesso commit. Il gate applicato alle API usa lo stato corrente e vale anche con JWT già rilasciati.

L’amministratore della struttura può leggere storico, KPI e registro, oltre a esportare il CSV. L’autore pubblica attraverso il canale di distribuzione ufficiale. Applicabilità, audit e conferme sono locali. I percorsi di rinnovo licenza e recupero amministrativo restano raggiungibili prima della conferma. La procedura di aggiornamento, gli endpoint, lo schema dei documenti, gli indici e le regole di ripristino sono in [TERMS_OPERATIONS.md](TERMS_OPERATIONS.md).

## File modificati o introdotti

| Area | File |
| --- | --- |
| Documenti ufficiali | `.gitattributes`, `backend/app/terms_bundle/manifest.json`, `backend/app/terms_bundle/2.0.md`, `backend/app/terms_bundle/legacy-2026-05-28.md` |
| Backend | `backend/app/terms_service.py`, `backend/app/routers/terms.py`, `backend/app/auth.py`, `backend/app/routers/auth.py`, `backend/app/main.py`, `backend/app/maintenance.py`, `backend/app/database.py`, `backend/app/backup_service.py`, `backend/app/routers/backup.py` |
| Frontend | `frontend/src/app/page.tsx`, `frontend/src/lib/api/client.ts`, `frontend/src/components/license/LicenseView.tsx`, `frontend/src/components/settings/SettingsView.tsx`, `frontend/src/components/shell/AboutTermsDialog.tsx`, `frontend/src/components/terms/TermsAdminPanel.tsx`, `frontend/src/components/terms/TermsGate.tsx`, `frontend/src/components/terms/TermsReader.tsx`, `frontend/src/components/terms/terms-api.ts` |
| Rilascio | `VERSION`, `backend/app/version.py`, `frontend/src/lib/version.ts`, `frontend/package.json`, `frontend/package-lock.json`, `docker-compose.yml` |
| Test | `backend/tests/conftest.py`, `backend/tests/test_backup_service.py`, `backend/tests/test_backup_integration.py`, `backend/tests/test_terms_integration.py`, `frontend/tests/terms-browser.mjs` |
| Documentazione | `ARCHITECTURE_MAP.md`, `BACKUP_OPERATIONS.md`, `CHANGELOG.md`, `TERMS_OPERATIONS.md`, `TERMS_IMPLEMENTATION_REPORT.md`, screenshot sotto `docs/terms/` |

## Verifiche

| Scenari della specifica | Verifica eseguita |
| --- | --- |
| 1–5 e 18 | Login di account esistenti e nuovi, conferma precedente, riavvio idempotente, pubblicazione programmata e cambio versione. Sul browser la sessione rientra nel gate al cambio versione |
| 6–13 | Accesso API bloccato, input non valido rifiutato, otto conferme concorrenti con un solo record e un solo audit, storico e CSV con RBAC, KPI su account sintetici e immutabilità |
| 14–15 | Export cifrato, restore di una conferma esistente, revoca del vecchio JWT, migrazione degli schemi 1 e 2 e test transazionali di rollback |
| 16–17 | Chromium desktop e mobile in tema scuro, XSS tramite HTML e URL, tastiera e focus, download dei byte originali, preparazione del contenuto di stampa, About e registro |
| 19–21 | Pubblicazione, API e persistenza su replica set in loopback, errore DB e rollback su errore audit, recupero cifrato e consultazione con licenza scaduta simulata |

La suite backend ha superato **232 test** su un replica set MongoDB 8.0.34 temporaneo. La build statica Next.js, comprensiva dei controlli di tipo e lint, è riuscita. Il test Chromium ha usato il frontend compilato e risposte API simulate. I test API hanno usato FastAPI e MongoDB reali in locale. La configurazione Compose è stata validata sintatticamente.

La stampa è stata verificata fino al contenuto inviato al browser. La stampa fisica, la build delle immagini Docker e il deploy restano da verificare. Il demone Docker locale non era in esecuzione. Remoto Git e installazione in produzione non sono stati modificati.

Per ripetere la verifica browser, completare la build con `npm run build` da `frontend`. Da radice eseguire `node frontend/tests/terms-browser.mjs docs/terms` con Playwright e Chromium disponibili. Se Playwright è installato fuori dal progetto, impostare `PLAYWRIGHT_MODULE` al percorso del modulo. I test MongoDB richiedono `C1_TEST_MONGODB_URL` su un replica set locale usa e getta.

## Screenshot

Gli screenshot usano account sintetici.

- [Presa visione desktop](docs/terms/presa-visione-desktop.png)
- [Presa visione mobile](docs/terms/presa-visione-mobile.png)
- [About & Termini](docs/terms/about-e-termini.png)
- [Registro amministrativo](docs/terms/registro-amministrativo.png)
