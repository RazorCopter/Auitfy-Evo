# Rientro audit Autify Evo 5.7.2

Baseline dell’audit: `d07527b` (5.7.1). Aggiornamento: 9 dicembre 2026.

| ID | Correzione | Stato |
|---|---|---|
| P0-01 | La credenziale amministrativa legacy è rifiutata sia al login sia al cambio password. Il recupero fuori banda può ruotare l’hash e revocare le sessioni già emesse. Il ripristino di un archivio con il solo amministratore legacy richiede una credenziale di recupero. | Implementato |
| P1-01 | I nuovi JWT includono l’ID immutabile dell’operatore. I nuovi account hanno anche una versione di sessione casuale per invalidare eventuali token precedenti al cambio di formato. Job e notifiche sono legati all’ID. All’eliminazione dell’account vengono attribuiti all’identità uscente anche i record legacy ancora associati allo username. | Implementato |
| P1-02 | FastAPI 0.165.2 e Starlette 1.10.0. Import di protocolli e backup dopo il controllo amministrativo, con limite ai byte ricevuti, una sola parte file e nessun campo aggiuntivo. Nginx limita a quattro upload concorrenti. Le eccezioni RBAC usano il percorso ASGI. | Implementato |
| P1-03 | Immagini MongoDB e Nginx aggiornate e fissate per digest. Il bind della porta 8090 è configurabile. Il profilo autenticato per un volume MongoDB esistente si abilita dopo il provisioning delle utenze. | Immagini e configurazione aggiornate. Attivazione dell’overlay in esercizio da verificare |
| P1-04 | L’API accetta scritture solo sulle impostazioni globali. Gli archivi possono conservare documenti di impostazioni secondari storici. Le relazioni manuali o legacy con fonti eliminate sono esportabili e tracciano gli ID non disponibili. La validazione delle fonti canoniche resta rigorosa. | Implementato |
| P1-05 | Il wizard SIS conserva lo stato di risposta assente e richiede una scelta esplicita per ogni dimensione e item prima del salvataggio, oltre alla conferma della sezione 3. | Implementato. Le valutazioni storiche richiedono revisione educativa mirata |
| P2-01 | Rimosso il riordino manuale della Top 4 SIS. Il riepilogo spiega che analisi e PDF usano le quattro aree con il punteggio maggiore, calcolato su tutte le aree della sezione. | Implementato |
| P2-02 | I wizard propongono la data di Roma. La proiezione delle scadenze confronta giorni civili Europe/Rome. | Implementato |
| P2-03 | Il selettore di compilazione usa ricerca per nome o cognome e pagine da 50 utenti. La selezione corrente è mantenuta durante la navigazione. | Implementato |
| P2-04 | L’indicatore usa `/api/health/ready` attraverso Nginx, verifica la risposta JSON della readiness e disabilita la cache per la richiesta. | Implementato |
| Verifiche di rilascio | Aggiornati i lock Python con hash e PostCSS annidato in Next.js. GitHub Actions esegue su PR e push a `main` la suite su replica set, il controllo dei lock e la build. Gli artefatti rimangono un’opzione del workflow manuale. | Configurato nel repository. Il controllo obbligatorio per il merge dipende dalle regole GitHub |

## Verifiche eseguite

- Backend con Python 3.11.14 e lock aggiornato. **222 test superati**, inclusi i 22 test di integrazione del backup, su un replica set MongoDB **8.0.34** temporaneo in loopback.
- Frontend con installazione pulita via `npm ci`, typecheck, lint sui file modificati e build statica **5.7.2** superati.
- `pip-audit` e `npm audit` sui lock aggiornati non hanno segnalato vulnerabilità note al momento del controllo.
- Validazione della configurazione Compose base e dell’overlay MongoDB con variabili sintetiche superata. Il demone Docker locale era indisponibile. Il collaudo con Nginx in container, il browser e la configurazione effettiva di produzione restano da verificare.

## Messa in esercizio

### Hotfix avvio MongoDB dopo la rebuild

Lo stack e il manifest CI usano ora MongoDB 8.0.38 allo stesso digest. Dalla 8.0.37 MongoDB riconosce le build Ubuntu basate sul kernel upstream 7.0.14 o successivo anche quando il nome versione resta della forma `7.0.0-XX-generic`. Se il kernel effettivo è compreso fra 6.19 e 7.0.13, MongoDB 8.0 richiede un kernel supportato. [Note ufficiali MongoDB](https://www.mongodb.com/docs/v8.0/release-notes/8.0/)

Ridistribuire lo stack esistente con lo stesso nome di progetto e il volume `autify_data`. Verificare che MongoDB elegga il primary e che l’API raggiunga la readiness.

### Hotfix export con date storiche

L’export normalizza nella copia dell’archivio le date testuali riconosciute dei record storici. I documenti in MongoDB restano invariati. Un valore non interpretabile continua a bloccare l’export con l’indicazione del record e del campo. Gli archivi v2 generati contengono date BSON e mantengono lo stesso contratto di ripristino.

1. Sugli impianti con l’amministratore legacy, impostare un valore casuale e temporaneo in `LEGACY_ADMIN_RESET_PASSWORD` tramite il canale operativo dei segreti. Avviare il backend, completare il cambio richiesto e rimuovere la variabile. Per ripristinare un archivio che contiene solo l’amministratore legacy, configurare il segreto prima del ripristino.
2. Verificare che il proxy HTTPS raggiunga la porta 8090. Il Compose pubblica la porta su tutte le interfacce IPv4 per impostazione predefinita. Impostare `AUTIFY_HTTP_BIND` per limitarla a una singola interfaccia. Sullo stack `autify-evo`, Portainer conserva `AUTIFY_HTTP_BIND=10.0.0.105` per l’origine Cloudflare.
3. Eseguire backup verificato, provisioning e attivazione di `docker-compose.mongo-auth.yml` secondo [SECURITY_OPERATIONS.md](SECURITY_OPERATIONS.md). Verificare accesso autenticato dell’API, rifiuto delle richieste non autenticate al DB e ripristino su una copia isolata.
4. Verificare in browser compilazione SIS, selettore con oltre 200 utenti e indicatore durante un arresto controllato dell’API. Gli zeri SIS storici possono essere risposte esplicite oppure valori inseriti dal vecchio wizard. Riesaminare i casi prioritari con chi ha compilato la valutazione.
5. Impostare come controlli richiesti in GitHub i job backend e frontend del workflow di verifica.
