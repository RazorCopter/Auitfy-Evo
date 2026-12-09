# Operazioni sui Termini e Condizioni di Autify

## Prima pubblicazione

La release applicativa 5.8.0 introduce i Termini **2.0**, con pubblicazione e decorrenza il 9 dicembre 2026 in UTC. Il documento distribuito in `backend/app/terms_bundle/2.0.md` coincide byte per byte con il Markdown fornito dall’autore. Il testo inserito nell’interfaccia precedente è consultabile dagli amministratori come documento d’archivio con la data di aggiornamento allora mostrata, 28 maggio 2026. Non gli è stata attribuita una versione numerica o una decorrenza contrattuale.

L’aggiornamento crea gli indici e pubblica il documento in una transazione sul replica set MongoDB esistente. Gli operatori esistenti e quelli appena creati confermano al primo accesso utile. Se è necessario cambiare la password iniziale, il cambio di password precede la presa visione. La pubblicazione e la consultazione dei termini funzionano in locale anche senza connettività Internet. La verifica della licenza conserva le proprie regole.

## Pubblicare una nuova versione

1. Aggiungere il Markdown ufficiale UTF-8 con nome corrispondente alla nuova versione nella cartella `backend/app/terms_bundle`. Conservare tutti i file precedenti e le relative voci nel manifest.
2. Calcolare SHA-256 sui byte del file distribuito, ad esempio con `(Get-FileHash -Algorithm SHA256 <file>).Hash.ToLower()` in PowerShell, e riportare i 64 caratteri nella voce del manifest.
3. Impostare `version`, `published_at` e `effective_at` con timestamp ISO 8601 UTC. Impostare `requires_acknowledgement` a `true` quando la presa visione va rinnovata. Usare nuove date di decorrenza in ordine crescente, con una decorrenza successiva o uguale alla pubblicazione.
4. Verificare hash e diff, eseguire i test e distribuire backend e frontend mediante il processo ufficiale di aggiornamento. Il manifest segue l’immagine ufficiale del backend, che va acquisita dallo stesso canale usato per gli aggiornamenti di Autify. SHA-256 verifica i byte rispetto al manifest fornito dal rilascio.
5. Controllare il registro audit e la versione mostrata in **Impostazioni → Termini e Condizioni**. Una pubblicazione futura è consultabile nello storico prima della decorrenza. L’API calcola la versione applicabile con l’orologio UTC del server a ogni controllo.

La versione dei termini è indipendente dalla versione del software. Aggiornare il software con lo stesso manifest lascia valide le conferme. Una release documentale facoltativa consente di continuare con la conferma della più recente versione obbligatoria. Chi entra senza precedenti conferme prende visione del testo applicabile. La pubblicazione registra `TERMS_PUBLISHED` e, quando introduce un successore, `TERMS_VERSION_CHANGED` con il passaggio programmato. Con una data futura, l’evento di pubblicazione precede la decorrenza. L’audit registra `TERMS_ACKNOWLEDGEMENT_REQUIRED` una sola volta per account e documento e `TERMS_ACKNOWLEDGED` nella transazione della conferma.

## Dati e autorizzazioni

- `terms_documents` conserva identificativo, versione, date, Markdown, hash, stato e flag di obbligo. Gli indici univoci su `id` e `version` impediscono duplicazioni. L’indice `state`, `effective_at`, `published_at`, `id` serve alla selezione della versione applicabile. Una versione già pubblicata con metadati o contenuto diversi fa fallire la pubblicazione.
- `terms_acknowledgements` conserva ID stabile dell’account MongoDB, ID del documento, versione, hash e timestamp UTC del server. L’indice univoco `(user_id, document_id)` rende idempotenti le conferme. L’indice inverso supporta la ricerca per documento. L’eliminazione di un account mantiene lo storico associato al suo ID. Un nuovo account con lo stesso nome ha un altro ID.
- I KPI misurano le conferme **della versione corrente** sugli account esistenti con ruolo admin o viewer. Il CSV comprende lo storico delle conferme, anche quando resta disponibile il solo ID dell’account eliminato.
- I documenti e le conferme rimangono presso la struttura. L’audit registra operatore, ID e hash del documento, versione e orario. La presa visione dell’operatore resta distinta dal contratto commerciale della struttura, dall’informativa e dagli eventuali consensi privacy.

| Metodo e percorso | Accesso | Funzione |
| --- | --- | --- |
| `POST /api/admin/auth/login` | Credenziali | Restituisce JWT e `terms_acknowledgement_required`, anche `null` quando precede un cambio password obbligatorio |
| `GET /api/admin/terms/current` | Operatore autenticato | Documento applicabile, stato di obbligo e timestamp dell’eventuale conferma |
| `POST /api/admin/terms/acknowledge` | Operatore autenticato | Riceve `document_id`, `version`, `sha256` e `acknowledged: true`. Risponde 409 se il documento presentato è superato o incongruente |
| `GET /api/admin/terms/history` | Amministratore | Metadati delle pubblicazioni e dell’archivio |
| `GET /api/admin/terms/history/{version}` | Amministratore | Documento integrale verificato |
| `GET /api/admin/terms/registry` | Amministratore | KPI e stato degli account attivi |
| `GET /api/admin/terms/registry.csv` | Amministratore | Registro storico CSV con date UTC |

Le API operative applicano il controllo a ogni richiesta autenticata e restituiscono 403 con codice `terms_acknowledgement_required` quando il gate deve riaprirsi. Consultazione e conferma, rinnovo licenza, cambio password obbligatorio e backup/restore amministrativo seguono le rispettive regole. In modalità manutenzione è disponibile la consultazione corrente. L’uscita usa la gestione della sessione già presente nell’applicazione.

## Aggiornare un’installazione esistente

1. Esportare un backup cifrato dal sistema attuale e conservare la chiave di backup tramite la procedura abituale. Valutare il ripristino di prova su un’istanza isolata prima di una finestra di manutenzione.
2. Aggiornare insieme backend e frontend alla stessa release ufficiale. Mantenere il volume MongoDB e verificare la readiness del replica set.
3. Aprire una sessione operatore, verificare versione e contenuto, confermare e controllare il registro amministrativo. Per un’installazione offline, trasferire le immagini ufficiali e pubblicarle con gli stessi volumi e configurazione.
4. Esportare un nuovo backup dall’istanza aggiornata. Per un eventuale ritorno a una release precedente, usare l’archivio pre-aggiornamento e la relativa procedura di ripristino. Le release antecedenti alla 5.8.0 non conoscono lo schema 3.

## Backup e restore

Il backup usa il formato BSON di schema 3 e l’involucro cifrato già in uso. Continua a usare `BACKUP_ENCRYPTION_KEY`. Gli schemi 1 e 2 sono letti con registro dei termini inizialmente vuoto. Un archivio che include dati dei termini richiede l’involucro cifrato autenticato. Per ripristinare un archivio che contiene versioni più recenti, aggiornare prima Autify alla release che le include.

Usare la modalità manutenzione e la procedura di [backup e ripristino](BACKUP_OPERATIONS.md). Il restore conserva le pubblicazioni ufficiali dell’installazione, verifica quelle presenti nel backup e ripristina le prese visioni dallo snapshot. Un backup antecedente alla funzione non contiene conferme e gli operatori devono prenderne visione dopo il ripristino. Le sessioni antecedenti al restore vengono invalidate come previsto dalla procedura esistente.
