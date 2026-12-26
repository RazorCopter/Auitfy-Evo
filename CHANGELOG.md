# Changelog

## [5.20.1] - 2026-12-26 (Autify-Evo — Descrizioni SIS nel PDF)

### Fixed
- **PDF della valutazione SIS:** le attività di protezione e tutela della Sezione 2 riportano il testo del modulo ufficiale. Prima P5, P6, P7 e P8 avevano la descrizione di altre attività. I punteggi non cambiano.

## [5.20.0] - 2026-12-23 (Autify-Evo — Correzione dei Voti SIS Fuori Scala)

### Added
- **Voti SIS fuori scala:** in Impostazioni, scheda Backup & Ripristino, l'amministratore vede tutti i voti oltre il massimo del modulo, li porta al massimo con conferma e può annullare. I valori di partenza restano scritti nella valutazione e nel registro.

## [5.19.0] - 2026-12-23 (Autify-Evo — Cinque Nuovi Sfondi)

### Added
- **Sfondi:** Costellazione, Incastro, Infinito, Percorso e Mosaico, ognuno con versione chiara e scura, selezionabili in *Aspetto & Sfondo*. Lo sfondo predefinito non cambia.

## [5.18.9] - 2026-12-23 (Autify-Evo — Sfera di Particelle e PDF)

### Changed
- **Animazione dell'analisi IA:** vera sfera di particelle in tre dimensioni, con il cronometro sotto.
- **Partenza al clic:** l'avanzamento comincia dall'anonimizzazione dei dati e mostra anche il controllo del testo da parte dell'educatore. Il cronometro si ferma durante la lettura.

### Fixed
- **PDF della relazione:** niente più quadratini al posto dei caratteri speciali, nomi dei grafici a capo invece che troncati, parole non spezzate nelle tabelle, titoli mai soli in fondo alla pagina, elenchi rientrati.

## [5.18.8] - 2026-12-23 (Autify-Evo — Grafici nel PDF della Relazione)

### Added
- **Grafici nel PDF della relazione IA:** un grafico per ogni scala, disegnato da Autify dai punteggi calcolati (non dall'IA), con il confronto con la rilevazione precedente della stessa scala quando è tra le fonti. Vale anche per le relazioni già salvate.

### Changed
- L'intestazione del PDF elenca le fonti con nome della scala e data al posto dei codici interni.

### Fixed
- **Massimo dei punteggi inviato all'IA:** senza il massimo l'IA lo inventava, e nelle aree sì/no un punteggio pieno poteva essere letto come una difficoltà.

## [5.18.7] - 2026-12-23 (Autify-Evo — Attesa dell'Analisi IA)

### Changed
- **Avanzamento dell'analisi IA:** i passaggi e i tempi mostrati sono quelli registrati dal server. Prima scorrevano a tempo fisso, senza legame con il lavoro in corso.
- **Tempo previsto:** dopo almeno tre analisi con lo stesso modello viene indicato quanto impiega di solito.
- **Animazione:** nuovo nucleo di particelle senza riquadro, che cambia forma con la fase reale.

### Fixed
- **Scheda aperta:** a fine analisi si resta su *Relazioni IA* invece di tornare a *Profilo & Confronto*.

## [5.18.6] - 2026-12-23 (Autify-Evo — Anteprima IA in Modalità Scura)

### Fixed
- **Anteprima prima dell'invio all'IA:** in modalità scura il testo era chiaro su riquadro bianco e non si leggeva.

## [5.18.5] - 2026-12-23 (Autify-Evo — Anteprima a Schede)

### Changed
- **Anteprima prima dell'invio:** finestra più larga e una scheda per ogni testo (note, documento allegato, ogni relazione precedente con la sua data). La conferma si attiva dopo aver aperto tutte le schede.

## [5.18.4] - 2026-12-23 (Autify-Evo — Test Connessione IA)

### Fixed
- **Test Connessione IA**: prova i valori sullo schermo, anche non ancora salvati. Prima usava solo l'ultima configurazione salvata.
- **Errori del gateway**: rinvio a una pagina di login, pagina web al posto della risposta e `/v1` mancante sono spiegati in italiano.
- **Chiave del server mancante**: il salvataggio indica che va configurata `AI_SETTINGS_ENCRYPTION_KEY`.

## [5.18.2] - 2026-12-23 (Autify-Evo — Relazioni Precedenti da Approvare)

### Fixed
- **Relazioni salvate da versioni precedenti:** risultavano *Approvata* nell'elenco e *Bozza* nel contesto, senza il pulsante per approvarle. Ora sono indicate *Da approvare*, si possono approvare e solo dopo si possono riutilizzare come contesto.

## [5.18.1] - 2026-12-23 (Autify-Evo — Leggibilità in Modalità Scura)

### Fixed
- **Modalità scura:** scritte chiare su riquadri chiari e scritte scure su fondo scuro in dettaglio valutazione, modifica risposte, *Scale Compilate*, *Relazioni IA*, Dashboard, Utenza, Impostazioni e Licenza. Corretti anche menu laterale, etichette, avvisi, pulsanti blu, colori e griglie dei grafici.
- **Impostazioni:** la seconda riga di schede non si sovrappone più al riquadro sottostante.
- **Tema chiaro:** più contrasto per voci di menu arancioni e verdi e per le iniziali degli utenti.

## [5.18.0] - 2026-12-23 (Autify-Evo — Anonimizzazione dei Testi Inviati all'IA)

### Added
- **Anonimizzazione (`anonymizer.py`):** note, allegati e relazioni precedenti vengono anonimizzati prima dell'invio all'IA. Nomi, luoghi, enti, date complete, contatti, indirizzi e codici diventano sigle come `[UTENTE_1]`. Autify usa i nomi che conosce già, poi regole per codici e contatti, poi Microsoft Presidio con un modello italiano che gira in locale. Il riconoscimento automatico può sbagliare: non garantisce l'anonimato.
- **Nomi rimessi al ritorno:** la relazione viene ricomposta in Autify. La tabella delle sigle è cifrata, resta nel database e viene cancellata a fine elaborazione.
- **Anteprima:** prima dell'invio si legge il testo esatto che parte, si possono oscurare altre parole e si conferma. Senza anteprima confermata il server rifiuta l'invio.
- **Allegati Word (.docx)** e PDF utilizzabili con qualsiasi fornitore IA, perché parte solo il testo.
- **Avviso sul caricamento:** un tooltip spiega che i dati del documento vengono anonimizzati.

### Changed
- **Foto e scansioni** non si possono più allegare: non si possono anonimizzare in modo affidabile. Le pagine di un PDF senza testo vengono segnalate e non inviate.
- **Allegati fino a 7 MB:** oltre, il server rifiutava già la richiesta.
- **Data delle valutazioni:** all'IA arriva senza l'orario.
- Le analisi rimaste in coda da una versione precedente non partono: vanno richieste di nuovo.
- L'immagine del server cresce per il modello linguistico; servono circa 300 MB di memoria in più al primo utilizzo.

## [5.17.1] - 2026-12-23 (Autify-Evo — Approvazione Relazioni IA per l'Educatore)

### Changed
- **Approvazione delle relazioni IA:** oltre all'amministratore, può approvarle l'educatore abilitato all'IA. Il registro indica chi ha approvato. Note ed eliminazione delle relazioni restano all'amministratore; il profilo Viewer non approva.
- **Pulsante *Approva relazione*:** sostituisce il riquadro con scritte in inglese e un'opzione *Don't ask again* senza effetto.

## [5.17.0] - 2026-12-23 (Autify-Evo — Ruolo Educatore, Backup Compresso, Verifica Scale)

### Added
- **Ruolo Educatore:** compila le valutazioni e gestisce le proprie bozze. Non modifica né elimina valutazioni salvate, non crea o elimina utenti, non importa o rimuove scale, non esporta i dati e non gestisce utenze o impostazioni. Il ruolo si sceglie in *Impostazioni > Operatori*. Può usare l'analisi IA se l'amministratore lo abilita con *Abilita IA*.
- **Avviso sui punteggi:** la scheda della valutazione e il PDF segnalano i valori fuori dalla tabella del manuale o da verificare.
- **POS, fattori e totale:** la scheda della valutazione e il PDF mostrano Indipendenza, Partecipazione Sociale, Benessere e il punteggio totale (48–144), come nel modulo ufficiale. Il profilo mostra il totale.

### Changed
- **Backup (`backup_service.py`):** file compresso e scale ripetute salvate una sola volta, così l'esportazione non si blocca più dopo circa mille valutazioni. Limiti: 64 MiB per file, 256 MiB di contenuto. I backup precedenti restano ripristinabili; le versioni precedenti dell'app non leggono i file nuovi.

### Fixed
- **San Martín:** sotto la somma 16 il manuale non prevede un indice. L'app mostrava valori da 18 a 25 non presenti nel manuale; ora indica *inferiore a 52*. Percentile dei punteggi standard 1 e 2 corretto in *<1*. Allineata la tabella nel file della scala.
- **SIS, massimi delle risposte:** applicati tutti i massimi del modulo (prima solo A3) alle risposte nuove o modificate. Le valutazioni già salvate restano leggibili e indicano le risposte da rivedere. Corretti i punteggi grezzi massimi dei domini.
- **SIS, tabelle di conversione:** i punteggi standard erano abbinati alla riga sbagliata e risultavano fino a 7 punti troppo alti; anche l'indice era diverso dal manuale per le somme fino a 63. Ripristinate le Appendici 6.2 e 6.3, controllate con le norme pubblicate negli Stati Uniti. Punteggi, percentili, indice e livello cambiano anche nelle valutazioni già salvate; le risposte non cambiano.
- **SIS, Sezione 3:** il totale somma i valori, come nel modulo. Gli avvisi non cambiano.
- **POS:** il grafico del PDF arriva al massimo del dominio (18) e non oltre. Corretti due nomi di dominio scambiati (*Relazioni Interpersonali* e *Inclusione Sociale*), usati solo quando la scala originale non è disponibile. Domande, risposte e punti controllati con il modulo ufficiale: nessuna modifica.

## [5.16.2] - 2026-12-23 (Autify-Evo — Correzioni di Affidabilità)

### Fixed
- **Confronto storico (`MultidimensionalView.tsx`):** ogni valutazione precedente usa la stessa analisi dell'ultima. Prima San Martín e SIS confrontavano punteggi standard e grezzi, mostrando variazioni inesistenti. Se l'analisi non è disponibile, la valutazione è indicata come *non confrontabile*.
- **Rinnovo sessione in sola lettura (`_helpers.py`):** il profilo Viewer può rinnovare la sessione e non viene più disconnesso dopo 60 minuti di utilizzo.
- **Server licenze non raggiungibile (`license_service.py`):** dopo il primo errore le richieste rispondono subito con lo stato locale e la validazione viene ritentata in background, al massimo una volta al minuto. Durata della cache e periodo offline invariati.
- **Limiti di richieste (`rate_limit.py`, `nginx.conf`):** conteggio separato per ogni computer, invece che comune a tutti. Aggiunto un limite di 30 tentativi di accesso al minuto per account.
- **Controllo dei termini (`page.tsx`):** un errore di rete non chiude più la pagina aperta.
- **Profilo Viewer:** nascosti *Compila*, *Nuova Valutazione*, *Valuta* ed *Esporta CSV*, che il server rifiutava.

## [5.16.1] - 2026-12-16 (Autify-Evo — Popup Conferma Ripresa / Scarto Bozza Compilazione)

### Added
- **Popup conferma ripresa compilazione (`StandardWizardView.tsx`, `SisWizardView.tsx`, `CompileView.tsx`):** quando si avvia la compilazione di una scala per cui esiste già una bozza salvata (anche dal giorno precedente), un popup chiede: *"Vuoi continuare la compilazione del gg/mm/aaaa hh:mm?"* con i pulsanti **`SÌ, continua`** (riprende dal punto interrotto) e **`NO, elimina bozza`** (cancella la compilazione parziale da `localStorage` e server e riparte da zero). Se invece si clicca direttamente **`Riprendi`** dal pannello *Bozze in corso*, la ripresa resta immediata senza ulteriore popup.

## [5.16.0] - 2026-12-16 (Autify-Evo — Stato Bozza Persistente per Tutte le Scale)

### Added & Enhanced
- **Stato Bozza Persistente Server + `localStorage` (`evaluation_drafts`):**
  - Nuovi endpoint `GET /api/client/evaluation-drafts`, `PUT /api/client/evaluation-drafts` e `DELETE /api/client/evaluation-drafts/{draft_id}` in `backend/app/routers/evaluations.py` (collection `evaluation_drafts`, con pulizia automatica al salvataggio definitivo della valutazione o alla cancellazione dell'utente);
  - **Tutte le scale standard (`StandardWizardView.tsx`: POS, San Martín, OGVA, SABS, OSO) e scala SIS (`SisWizardView.tsx`):** auto-salvataggio immediato in `localStorage` + salvataggio debounced sul server, badge di stato `Bozza salvata`, pulsante **`Salva bozza ed esci`**, pulsante **`Azzera` / `Azzera bozza`** e ripristino automatico della versione più recente al rientro (anche dopo scadenza sessione o cambio dispositivo);
  - **Pannello `Bozze in corso` in `CompileView.tsx`:** elenca le compilazioni interrotte con stato avanzamento (`risposte/totale` e `%`), data ultimo aggiornamento e pulsanti **`Riprendi`** (1-click) ed **`Elimina`**.

## [5.15.0] - 2026-12-10 (Autify-Evo — Restyling Profilo Multidimensionale a 3 Tab Executive)

### Enhanced
- **Profilo Multidimensionale riorganizzato a 3 Tab (`MultidimensionalView.tsx`):**
  - **Header Profilo compatto:** foto utente ingrandita, dati anagrafici, badge `Referente`, contatore sintetico scale/compilazioni/ultima data e pulsante rapido **`Nuova Valutazione`**;
  - **Tab 1 — `Profilo & Confronto`:** tutto lo spazio dedicato al grafico Radar e alle barre domini, selettore scale compatto su una riga (`POS`, `San Martín`, `SIS`, `OGVA`, `SABS`, `OSO`) e comando **`Confronta Storico`** integrato nell'intestazione del grafico;
  - **Tab 2 — `Scale Compilate`:** griglia a 3 colonne suddivisa tra *Qualità della Vita & Sostegni* e *Comportamento Adattivo & Autonomie*;
  - **Tab 3 — `Relazioni IA`:** workspace dedicato a 2 colonne con Generatore IA (sfera particellare) a sinistra e Storico Relazioni a destra.

## [5.14.3] - 2026-12-10 (Autify-Evo — Transizione Fluida Bradipo Particellare → Statico)

### Fixed
- **Animazione bloccata in Nuova Valutazione (`CompileView.tsx`):** `bradipo-particelle.webp` è un'immagine a singolo fotogramma; aggiunta animazione fluida (`scale + rotate + pulse` → cross-fade a `1.2s` verso `bradipo-statico.webp`) così l'ingresso risulta continuo e naturale.

## [5.14.2] - 2026-12-10 (Autify-Evo — Sfondo Bianco per Sfera Particellare IA)

### Changed
- **Sfondo bianco per `AutifyParticleLoader` (`AutifyParticleLoader.tsx`):** impostato `bg-white` in tema chiaro (mantenendo `dark:bg-slate-950/75` in tema scuro) così la sfera particellare durante l'elaborazione IA si integra in modo uniforme nella card bianca.

## [5.14.1] - 2026-12-10 (Autify-Evo — Animazione Bradipo Particellare in Nuova Valutazione)

### Changed
- **Scheda Nuova Valutazione (`CompileView.tsx`):** sostituita la scritta particellare con la sequenza **`bradipo-particelle.webp` → `bradipo-statico.webp`** (in `frontend/public/images/`), mantenendo l'animazione sferica `AutifyParticleLoader` (`mode="orb"`) per l'elaborazione IA.

## [5.14.0] - 2026-12-10 (Autify-Evo — Animazione Particellare Autify per IA & Nuova Valutazione)

### Added & Enhanced
- **Componente `AutifyParticleLoader` (`frontend/src/components/shared/AutifyParticleLoader.tsx`):** integrata l'animazione canvas a 900 particelle (`mode="orb"` sfera rotante e `mode="text"` wordmark `"Autify"`) con supporto `prefers-reduced-motion` e `ResizeObserver`.
- **Generazione Relazione IA (`MultidimensionalView.tsx`):** mostrata la sfera particellare (`mode="orb"`) sopra lo stato di avanzamento durante l'interrogazione dell'IA.
- **Scheda Nuova Valutazione (`CompileView.tsx`):** sostituita l'immagine statica del bradipo con l'animazione particellare `"Autify"` (`mode="text"`).

## [5.13.3] - 2026-12-10 (Autify-Evo — Fix Contrasto Pulsante Confronto Storico & Freeze Wizard Standard)

### Fixed
- **Pulsante `Confronto Storico Attivo` bianco su bianco (`MultidimensionalView.tsx`):** rimosso `bg-white/80` quando `compareMode` è attivo, ripristinando il contrasto primario (`bg-primary text-primary-foreground`).
- **Freeze avanzamento domande in `StandardWizardView.tsx` (es. San Martín dom. 71/95 `SP-65`):** rimosso `AnimatePresence mode="wait"` (che poteva bloccarsi su transizioni rapide) e usata chiave univoca `${currentIndex}-${currentItem.key}`.

## [5.13.2] - 2026-12-10 (Autify-Evo — Avvio Rapido Valutazione dal Profilo Utente)

### Added & Enhanced
- **Avvio rapido valutazione dal Profilo Multidimensionale (`MultidimensionalView.tsx` & `page.tsx`):**
  - Il pulsante **`Nuova Valutazione`** nella topbar ora mantiene preselezionato l'utente attualmente aperto;
  - Aggiunto il pulsante **`Nuova Valutazione`** direttamente nell'intestazione del Profilo Multidimensionale;
  - Aggiunto il pulsante rapido **`Compila`** su ogni card scala del profilo per avviare subito la compilazione di quella specifica scala con utente e operatore referente già preselezionati.

## [5.13.1] - 2026-12-10 (Autify-Evo — Fix Salvataggio SIS Sezione 3C `C1..C13` → `BC1..BC13`)

### Fixed
- **Errore `422 Domanda sconosciuta o risposta duplicata` al salvataggio della scala SIS:** risolto il conflitto tra i codici `C1..C13` della Sezione 3C (Comportamentale) e `C1..C9` della Sezione 1C sia in `SisWizardView.tsx` (normalizzazione `BC1..BC13`) sia in `backend/app/evaluation_contract.py` (`validate_answers` rimappa automaticamente le risposte intere `C1..C13` di `SEZ3C` su `BC1..BC13`).

## [5.13.0] - 2026-12-10 (Autify-Evo — Wizard SIS Guidato, Riquadri F/D/T Distinti & Auto-Salvataggio Bozza)

### Enhanced
- **Scala SIS — Riquadri F/D/T nettamente separati (`SisWizardView.tsx`):** in ogni item le tre dimensioni **Frequenza** (blu), **Durata** (viola) e **Tipo sostegno** (verde) sono ora racchiuse in tre riquadri distinti e colorati, con badge stato `0/3` → `3/3 ✓` su ogni card domanda.
- **Percorso guidato sequenziale senza salti:** le sottosezioni `A–F` della Sezione 1 sono ora guidate passo-passo dal pulsante **`Prossima sottosezione`** (con contatori live `done/total` su ogni tab e macro-step + barra di avanzamento globale).
- **Riepilogo finale interattivo:** mostra lo stato di ogni singola sottosezione (`A–F`, `Sez. 2`, `Sez. 3`) con pulsanti 1-click **`Completa →`** per raggiungere subito eventuali item mancanti.
- **Auto-salvataggio bozza locale (`localStorage`):** salva automaticamente le risposte SIS ad ogni selezione, le ripristina al rientro e le pulisce a salvataggio avvenuto (con pulsante **`Azzera bozza`**).

## [5.12.2] - 2026-12-10 (Autify-Evo — Rinnovo Automatico Sessione JWT durante Compilazioni Lunghe)

### Fixed
- **Logout forzato durante compilazioni lunghe (es. scala SIS):** aggiunto endpoint `POST /api/admin/auth/refresh` e rinnovo automatico silenzioso (*sliding session refresh*) ogni 12 minuti in `AppShell.tsx`, così il token JWT viene rinnovato in background finché l'operatore sta lavorando ed evita la scadenza improvvisa a metà compilazione.

## [5.12.1] - 2026-12-10 (Autify-Evo — Filtro per Operatore Referente in Gestione Utenza)

### Added
- **Filtro Operatore in Gestione Utenza (`GET /api/admin/patients?operator=...` & `UsersView.tsx`):** aggiunto selettore dedicato nella toolbar di **Gestione Utenza** per filtrare gli utenti per **Operatore Referente** (tutti gli operatori, *Senza referente*, oppure un singolo operatore registrato), combinabile con ricerca testuale, stato attivo/archiviato e filtri semantici sulle scale.

## [5.12.0] - 2026-12-10 (Autify-Evo — Rifiniture MotionSites: Login Cinematografica & Micro-Interazioni Dashboard)

### Enhanced
- **Schermata di Login Cinematografica (`LoginView.tsx` & `globals.css`):**
  - Loop video fluido senza stacco (*seamless rAF opacity fades* + *settle-zoom* iniziale), con pausa automatica sul primo fotogramma in `prefers-reduced-motion`;
  - Scrim radiale *edge-blend* + pellicola *film grain* sottile anti-banding;
  - Card `.ms-liquid-glass-card` con bordo sfumato *hairline rim* (`mask-composite: exclude`);
  - Ingresso coreografato *staggered blur-rise* per logo, campi e pulsante **`Accedi`** con finitura `.ms-btn-shine` (*115° specular sweep* + arrow nudge).
- **Micro-Interazioni Dashboard & Topbar (`DashboardView.tsx`, `presets.ts`, `AppShell.tsx`):**
  - Ingresso *staggered blur-rise* (`--ease-out-expo`) sulla bento grid della Dashboard;
  - Count-up fluido da `0` sui 4 KPI (`Copertura Globale %`, `Utenze Attive`, `Valutazioni Attive`, `Scale Mancanti`) e sull'anello SVG della Hero KPI Card;
  - Bordo sfumato *hairline rim* e sheen sweep all'hover su `.autify-hero-kpi` e finitura `.ms-btn-shine` sul pulsante primario **`Nuova Valutazione`**.

## [5.11.0] - 2026-12-10 (Autify-Evo — Operatore Referente in Anagrafica, Delega Auditata in Compilazione & Avatar Utenza +50%)

### Added & Enhanced
- **Operatore Referente in Anagrafica Utente (`Patient.operatore_referente`):**
  - Nuovo endpoint leggero `GET /api/admin/operators` (accessibile a tutti gli operatori autenticati) per popolare i selettori operatore;
  - Aggiunta selezione **`Operatore Referente`** nel dialog di creazione/modifica utente in `UsersView.tsx` e ricerca testuale estesa anche per referente;
  - Badge **`Referente: <operatore>`** visibile direttamente sulle card e nella tabella della sezione **Utenza**.
- **Avatar Utente +50% in Utenza:** ingrandita l'immagine profilo / avatar iniziale del ~50% nelle card (`h-16 w-16`) e nella vista tabella (`h-14 w-14`) di `UsersView.tsx`.
- **Preselezione Referente & Compilazione per Conto Terzi con Tracciatura Audit:**
  - In `CompileView.tsx`, `StandardWizardView.tsx` e `SisWizardView.tsx` l'operatore referente dell'utente viene preselezionato automaticamente come **Educatore / Operatore Responsabile**, con possibilità di selezionare un altro operatore registrato (es. in caso di ferie/sostituzione);
  - Nei documenti **PDF** finali figura sempre l'operatore responsabile selezionato (`nome_operatore`), mentre il backend (`POST /api/client/evaluations` e `PUT /api/admin/evaluations/{id}`) salva `operatore_compilatore` e registra nel **Registro Eventi di Sistema** che l'operatore loggato ha operato per conto dell'operatore responsabile.

## [5.10.1] - 2026-12-10 (Autify-Evo — Registro Personale per Non-Admin)

### Changed
- **Visibilità Registro Eventi per operatori non-admin (`GET /api/admin/audit-logs` & `AuditLogView.tsx`):** gli operatori con ruolo non-admin non ricevono più l'errore `403`, ma visualizzano esclusivamente i propri eventi (`operatore == username`), mentre l'amministratore continua a vedere l'intero registro di sistema (e mantiene in esclusiva Export Excel, configurazione profondità e svuotamento).

## [5.10.0] - 2026-12-10 (Autify-Evo — Badge Utenza 3 Stati, Export Excel & Retention Registro, Generatore/Reset Password Operatori)

### Added & Enhanced
- **Badge Scale in Utenza (3 stati cromatici):** rimossa la pill ridondante `Coperto` / `Incompleto` dalle card utente in `UsersView.tsx`; ogni utente mostra tutte le 6 scale (`POS`, `San Martín`, `SIS`, `OGVA`, `SABS`, `OSO`) codificate per stato: **Verde** (valida), **Arancio** (scaduta / in scadenza), **Rosso** (non compilata).
- **Registro Eventi di Sistema — Export Excel, Profondità & Svuotamento (solo Admin):**
  - Nuovo modulo `backend/app/xlsx_export.py` (OOXML `.xlsx` nativo zero-dipendenze con protezione formula-injection);
  - Endpoint `GET /api/admin/audit-logs/export` per scaricare Excel **completo** o **parziale filtrato** (ricerca testuale + intervallo date `Dal`/`Al`) direttamente da `AuditLogView.tsx`;
  - Nuova sezione **Impostazioni → Registro & Log** (solo Admin) con configurazione della **profondità massima in giorni** (`7–3650`, default `365`, endpoints `GET/PUT /api/admin/settings/audit-retention`) con pruning automatico degli eventi obsoleti;
  - Azione protetta **Svuota Registro Eventi** (`DELETE /api/admin/audit-logs`) con alert rosso di avviso irreversibilità, pulsante rapido *Esporta Excel Completo prima di svuotare* e conferma `HoldButton`.
- **Impostazioni → Operatori — Generatore Password & Reset Password con cambio al primo accesso:**
  - Generatore automatico di password robusta (16 caratteri misti) nella creazione nuovo operatore con pulsante **Copia**, opzione `must_change_password: true` attiva di default e modale riepilogativa delle credenziali temporanee;
  - Nuovo endpoint `POST /api/admin/users/{username}/reset-password` e pulsante **`Reset Password`** su ciascun operatore registrato: genera una password casuale temporanea, revoca le sessioni attive (`token_version + 1`), imposta `must_change_password: true` e mostra la password in modale con copia 1-click.

## [5.9.0] - 2026-12-10 (Autify-Evo — Protocolli Admin-Only Export JSON & Versioning v1/v2)

### Added & Enhanced
- **Export Protocollo JSON (solo Admin):** aggiunto endpoint `GET /api/admin/scales/{id}/export` (protetto RBAC `admin`, audit `EXPORT_SCALA`) con serializzazione re-importabile sia per scale standard (POS, San Martín, ODFLAB, SABS) sia per SIS, e pulsante **`Esporta JSON`** in `ProtocolsView.tsx`.
- **Versioning Protocolli (`v1` / `v2` / …) & Immutabilità Storica:**
  - Aggiunti `version` e `protocol_family` sul modello `Scale` e sugli snapshot congelati (`scale_snapshot`);
  - Alla cancellazione di un protocollo usato su valutazioni esistenti, gli snapshot congelati restano preservati come **`v1`**;
  - Alla successiva importazione di una nuova versione dello stesso protocollo, `resolve_next_protocol_version` assegna automaticamente **`v2`** (con ID versionato `<base_id>_v2`) per tutte le nuove compilazioni senza alterare lo storico `v1`;
  - Badge **`v1` / `v2`** visibili in `ProtocolsView`, `MultidimensionalView` ed `EvaluationDetailView`.
- **RBAC Protocolli:** rafforzato il controllo `admin` sia lato UI che backend su *Importa Protocollo JSON*, *Esporta JSON*, *Rinomina* ed *Elimina*.

## [5.8.0] - 2026-12-09

- Pubblicati i Termini e Condizioni 2.0 con verifica SHA-256, presa visione persistente e controllo sulle API anche per le sessioni già attive.
- Aggiornati About & Termini e le impostazioni amministrative con documento integrale, storico, registro, KPI e CSV.
- Esteso il backup cifrato allo schema 3 con ripristino delle conferme e supporto agli archivi degli schemi 1 e 2.

## [5.7.2] - 2026-12-09

- Correzioni dell’audit su autenticazione, sessioni, upload, backup, compilazione SIS, scadenze e verifica della connessione.
- Aggiornati immagini e lock delle dipendenze. Tracciamento e procedura operativa in [AUDIT_FIXES.md](AUDIT_FIXES.md).

## [5.7.1] - 2026-12-09 (Autify-Evo — Sfondi Dark dedicati Architectural Glass & Seta Astratta)

### Added
- Aggiunti gli sfondi Dark dedicati `bg_architectural_dark.jpg` (*Architectural Glass*) e `bg_abstract_dark.jpg` (*Seta Astratta*) in `background.ts`, così ogni preset ha la propria controparte coerente sia in tema chiaro che scuro.

## [5.7.0] - 2026-12-09 (Autify-Evo — Liquid Glass Light, Obsidian Dark Mode & Dual Puzzle Backdrops)

### Added & Enhanced
- **Dual Theme System (Light + Dark Mode):**
  - **Tema Chiaro — Liquid Glass + Hero Contrasto:** vetro traslucido (`blur 26px`, saturazione `180%`) che lascia trasparire i colori dello sfondo *Puzzle Glass Light* (`bg_puzzle_light.jpg`), ancorato dalla **Hero KPI Card blu-indaco a contrasto** (`Copertura Globale` con anello SVG luminoso).
  - **Tema Scuro — Obsidian Executive Dark:** vetro fumé scuro OLED con sfondo gemello *Puzzle Glass Dark* (`bg_puzzle_dark.jpg`), switch rapido **Sole / Luna** nella Topbar e selettore visuale in **Impostazioni → Aspetto & Sfondo**.
  - **Preset automatico *Puzzle Glass (Auto Light/Dark)*:** cambia automaticamente tra sfondo Puzzle chiaro e scuro al cambio tema, mantenendo intatta la possibilità di caricare sfondi personalizzati.

## [5.6.0] - 2026-12-09 (Autify-Evo — Dashboard Bento 4-KPI Layout)

### Enhanced
- **Dashboard (`DashboardView.tsx`):** ristrutturata la parte superiore in un layout **Bento a 4 KPI** (*Copertura Globale* con progress bar interattiva, *Utenze Attive*, *Valutazioni Attive*, *Scale Mancanti*) incorniciato da un **Hero Command Banner** unificato.

## [5.5.0] - 2026-12-08 (Autify-Evo — Dashboard Polish ui-ux-pro-max)

### Enhanced
- **Dashboard (`DashboardView.tsx`):** applicate le linee guida `ui-ux-pro-max` (*Data-Dense Dashboard*): aggiunto stato di caricamento **Skeleton**, supporto completo `prefers-reduced-motion`, `focus-visible` ring per navigazione da tastiera e `cursor-pointer` su tutti gli elementi interattivi.

## [5.4.2] - 2026-12-08 (Autify-Evo — Badge OGVA/SABS/OSO & Etichette Grafico Domini)

### Fixed
- **Anagrafica Utenza (`UsersView.tsx`):** aggiunti i badge delle scale `OGVA` (ODFLAB Autonomie), `SABS` e `OSO` (ODFLAB Funzioni di Base) sulle schede utente.
- **Dettaglio Valutazioni (`EvaluationDetailView.tsx`):** attivato `showAllLabels` su `<BarXAxis />` per mostrare tutte le etichette dei domini anche su scale con 16+ domini (es. ODFLAB Autonomie).

## [5.4.1] - 2026-12-08 (Autify-Evo — Hotfix Profilo Multidimensionale su Scale Parziali)

### Fixed
- **Profilo Multidimensionale (`MultidimensionalView.tsx`):** risolto il bug per cui un `404` su una scala non ancora compilata interrompeva `Promise.all` azzerando lo storico e i grafici di tutte le altre scale dell'utente. Ora le scale non compilate vengono gestite con fallback silenzioso e *Scale Compilate* mostra solo le scale effettivamente valutate.

## [5.4.0] - 2026-12-08 (Autify-Evo — Confronto Multi-Scala per Dominio & Foto Profilo Utente)

### Added
- **Confronto Multi-Scala per Dominio (`MultidimensionalView.tsx`):**
  - Introdotto il selettore esplicito nella scheda *Analisi & Confronto Domini*: vista dedicata **Compara POS & San Martín** (con Radar sovrapposto e Grafico a Barre Raggruppate normalizzato 0–100% su tutti gli 8 domini QdV, inclusi `AD/AU` e `D/DI`) oppure vista singola nominata per qualsiasi scala compilata con Confronto Storico;
  - Raggruppamento delle *Scale Compilate* in **Qualità della Vita & Sostegni** (`POS`, `San Martín`, `SIS`) e **Comportamento Adattivo & Autonomie** (`ODFLAB`, `SABS`) con badge riepilogativi di punteggio/indice su ciascuna card;
  - Anteprima testuale pulita (senza sintassi Markdown grezza) nelle card delle *Relazioni Educative*.
- **Foto Profilo Utente (`models.py`, `UsersView.tsx`, `MultidimensionalView.tsx`):**
  - Aggiunto campo `foto_url` sul modello `Patient` (max 500 KB) con ritaglio/ridimensionamento automatico client-side a `256 × 256 px` (`image-resize.ts`);
  - Caricamento, anteprima e rimozione foto nella modale *Nuovo / Modifica Utente* e visualizzazione dell'avatar fotografico in Anagrafica (griglia e tabella) e nell'intestazione del Profilo Multidimensionale.

## [5.3.0] - 2026-12-08 (Autify-Evo — Executive Architectural UI, Custom Background & SIS/POS/San Martín Fix)

### Fixed
- **Backend SIS (`evaluation_contract.py`):** risolto il conflitto identificativi `SEZ3C` (`C1..C13` vs dominio `C` `C1..C9`) anche quando il documento scala contiene `sezioni` idratate dal DB o importate via `_import_sis_scale`; tutte le valutazioni SIS complete (`86` item) ora superano la validazione e calcolano correttamente domini, Indice SIS, classificazione d'intensità e priorità Sez. 2/3.
- **Dettaglio Valutazioni (`EvaluationDetailView.tsx` & `MultidimensionalView.tsx`):**
  - Risolto il bug **POS a `0`** leggendo `punteggio_diretto` (normalizzato sul massimo teorico per il grafico Radar);
  - Risolto il Radar **San Martín** minuscolo (normalizzazione `1–20 → 0–100`) e il toggle *Mostra Percentili* leggendo `percentile_dominio`;
  - Sostituiti i pallini `BarSquares` debordanti in *Punteggi per Dominio* con barre arrotondate a colori differenziati + **Tabella Riepilogativa Domini**;
  - Aggiunto banner diagnostico esplicito su `validation_status === "invalid_or_incomplete"` e formattazione leggibile delle risposte con testo domanda da snapshot e chip strutturati `F · D · T` / `Assente · Parziale · Estensivo` al posto del JSON grezzo.
- **Dashboard (`DashboardView.tsx`):** risolto l'asse Y con tick duplicati (`0, 0, 0, 1, 1, 1`) e localizzati in italiano i mesi sull'asse X di *Andamento Valutazioni*.

### Added & Enhanced
- **Sfondo Architectural Glass & Sezione *Aspetto & Sfondo*:** aggiunto il nuovo sfondo istituzionale predefinito (`bg_architectural_light.jpg`, `16:9` minimal), preset (*Architectural Glass*, *Seta Astratta*, *Minimal Clean*), upload immagine personalizzata in **Impostazioni** (risoluzione consigliata `1920 × 1080` / `2560 × 1440 px`, max `2 MB`, WebP/JPEG/PNG) con controlli in tempo reale di opacità e sfocatura.
- **Executive Frosted Glass & Floating Dock:** layout esteso (`max-w-[1640px]`), sidebar flottante staccata dai bordi, topbar vetro satinato integrata con scorciatoia rapida *Nuova Valutazione* e *Cambia Sfondo*.

## [5.2.0] - 2026-12-08 (Autify-Evo — Dashboard Bugfix & Premium Visual Elevation)

### Fixed
- **Dashboard `RingChart` Copertura Documentale:** risolto il bug del contatore centrale che sommava tutti gli anelli (`240%`) sostituendolo con un overlay sincronizzato `NumberFlow` che mostra la copertura complessiva reale (`60%`) a riposo e il valore dell'anello puntato in hover.
- **Dashboard Azioni Prioritarie:** allineati i campi dell'endpoint `/dashboard-stats` (`paziente_cognome`, `paziente_nome`, `scala_nome`, `stato_scala`, `giorni_da_ultima_valutazione`) eliminando le righe senza nominativo e formattando gli stati in italiano (`Scaduto`, `In scadenza`, `Incompleto`, `Mai valutato`).
- **Dashboard Grafici Inferiori (overflow & scala):** risolto il debordamento di `AreaChart` e `BarChart` fuori dalle card (`aspectRatio="auto"` con altezza esplicita e `<Grid>` + `<YAxis>`), rimossa la `ProjectionLine` impropriamente collegata al forecast settimanale e sostituiti i pallini `BarSquares` con barre arrotondate a colori differenziati + breakdown genere.

### Enhanced
- **Estetica Premium & Animazioni (Tema Chiaro):** introdotta la tela `.autify-aurora-canvas` con gradienti radiali morbidi, card vetro-satinate con accenti cromatici superiori e ombre luminose in hover, sidebar glassmorphic, avatar con iniziali a gradiente in Dashboard e Utenza, pillole stato scale colorate (`POS`, `San Martín`, `SIS`), card risposta tattili nel Wizard Standard e selettore visuale a card per i provider IA in Impostazioni.

## [5.1.0] - 2026-12-08 (Autify-Evo — Premium UI/UX Polish)

### Enhanced
- **Bklit UI Design Recipes (`bklit-ui-design`):**
  - KPI Card interattive con `useSparklineHover` + `@number-flow/react` (`NumberFlow`) per animare fluidamente i valori mensili al passaggio sulla sparkline;
  - `RingChart` sincronizzato con `<Legend>` e `<LegendProgress>` sulla Copertura Documentale;
  - `<Background />` diagonale sfumato sui 4 bordi nell'`AreaChart` della Dashboard (Recipe #1) con `ProjectionLine` forecast;
  - **Squircle Ring Bars** (`BarSquares squareRadius={0.5}` + `BarColumnTrack` tratteggiato + `ChartTooltip dotVariant="ring"`, Recipe #3) per Socio-Demografico e Punteggi per Dominio;
  - `<Gauge ruler progressRing centerDisc zones />` per gli indici QdV e SIS.
- **Kokonut UI & Motion:** integrati `AILoadingState` e `AIToolApproval` nel Workspace IA (C5) e transizioni fluide `AnimatePresence` al cambio sezione nella Shell (rispettando `prefers-reduced-motion`).

## [5.0.1] - 2026-12-08 (Autify-Evo — Consolidamento Contratti & Parità)

### Fixed & Improved
- **Contratti Backend P0 risolti:** allineati `GET /ai/capabilities` (`can_analyze` + modello provider), `PUT /scales/{id}` (payload `Scale` completo), domande di tipo `"composito"` nel Wizard Standard, vincolo SIS `A3` (`Frequenza max = 3`) + legende ufficiali, chiavi analisi SIS (`indice_sis`, `classificazione_intensita`, `sezione_2_top4`, alert Sez. 3) e parsing date italiano + `ProjectionLine` nel grafico `AreaChart` della Dashboard.
- **Parità Funzionale P1 & Skill UI P2:** rendering Markdown sicuro (`react-markdown` + `remark-gfm`) nel Lettore Relazioni, selezione relazioni storiche C5 + editing note + cleanup polling in `MultidimensionalView`, `Gauge` Bklit UI + editing inline `{F,D,T}` in `EvaluationDetailView`, rilascio licenza con `HoldButton` in `LicenseView`, discovery modelli/parametri generazione-rete/modifica operatori/cambio password personale/`required_scale_types` in `SettingsView`.
- **DevOps:** aggiunto `frontend/eslint.config.mjs`, rimossa dipendenza superflua `cn` e aggiunto `http://localhost:3000` al default `CORS_ORIGINS`.

## [5.0.0] - 2026-12-08 (Autify-Evo)

### Added & Changed
- **Nuovo Frontend Next.js + React 19 + Tailwind CSS v4 + shadcn/ui (`frontend/`)**: sostituzione completa del frontend legacy Flutter Web con export statico servito da Nginx Alpine su `:8090`.
- **Integrazione Nativa Bklit UI, Kokonut UI e Motion**: grafici interattivi (`Sparkline`, `RingChart`, `AreaChart`, `BarChart`, `RadarChart`), pulsanti protetti `HoldButton` su azioni distruttive/ripristino e micro-animazioni `motion/react` rispettose di `prefers-reduced-motion`.
- **Tema Chiaro Unificato & Identità Autify**: preservati loghi ufficiali, mascotte Bradipo, watermark 1.5%, video originale nella Login (`background.mp4`), vocabolario esclusivamente educativo (Regola 1) e tutti i contratti backend C1–C8.
- **Rimozione Integrale Flutter**: eliminati `frontend_admin/`, script `.dart`/Flutter legacy e aggiornati `docker-compose.yml`, `BUILD_VERSIONS.json`, `bump_version.py`, `dev_tools.bat` e `.github/workflows/verify-release.yml`.
- **Fork Repository**: configurato `origin` verso `https://github.com/RazorCopter/Auitfy-Evo.git`.

## [Unreleased]

### Added
- **Dashboard 4.0 Redesign con Feature Toggle**: introdotta la nuova esperienza dashboard Autify 4.0 attivabile da Impostazioni con persistenza locale (`autify_dashboard_v4_enabled`) e fallback trasparente alla dashboard classica.
- **Metriche e Grafici Documentali**: 3 KPI card autentiche (utenze attive, valutazioni attive, scale mancanti), donut chart per la copertura documentale, compliance strip interattiva e pannelli demografici.
- **Alert Center e Navigazione Semantica**: centro alert con scrolling confinato e reindirizzamento coerente ai filtri semantici dell'anagrafica (`scaduti`, `mai_valutati`).
- **Disaccoppiamento e Testabilità**: disaccoppiamento di `DashboardV4Screen` dalle dipendenze web dirette tramite iniezione di `statsLoader`, con 10 widget/unit test passanti su VM Flutter.

## [4.0.9] - 2026-10-30

### Fixed
- C8: eventi audit con versione/correlazione e transazioni sulle mutazioni principali; segnale esplicito sui guasti post-azione, registro riservato agli admin.
- PDF: escape testo libero, figure isolate e rendering limitato; protocollo storico unica fonte, senza overwrite POS bundled.
- Licenze: forza remoto admin, singleton/CAS/singleflight per processo, backup recuperabile a licenza scaduta; rilascio senza rinnovo trial originario.

### Build and documentation
- Readiness DB/replica writable, immagini fissate per digest, manifest backend con hash, Flutterlock enforce e CI soltanto manuale. Override per immagini verificate e procedura rollback.
-40 casi C8 differiti, totale220; RELEASE_OPERATIONS.md e checkpoint15 file.md. Nessun test/render/installazione/build/CI/deploy eseguito; compatibilita e rilascio ancora da verificare.

## [4.0.8] - 2026-10-30

### Security
- C7: CORS PATCH; CSV admin con protezione formule, no-store e date C6.
- Chiavi IA dedicate enc:v2, keyring legacy e rewrap admin con CAS; errori espliciti senza sostituzione impostazioni. Restore C1 valida tutti i formati cifrati.
- Endpoint IA fail-closed con connessione a IP validato, Host/SNI e TLS verificato; policy HTTPS/LAN esplicita e proxy ambiente disabilitati.
- Nuove password/reset12 caratteri, JWT60min configurabile e token browser limitato alla sessione della scheda. Backend nonroot/read-only, rete DB interna, header Nginx/API.
- Preparati overlay Mongo autenticato e provisioning senza reset; attivazione sul volume esistente ancora da pianificare e verificare. Residui sessione JavaScript/CSP e TLS documentati.

### Documentation
- SECURITY_OPERATIONS.md, checkpoint12 file.md,36 casi C7 differiti (totale180). Nessun test/analyzer/build/provider/deploy o migrazione DB eseguito; C7 non dichiarato chiuso operativamente.

## [4.0.7] - 2026-10-30

### Fixed
- C6: scadenze, completezza e filtri centralizzati sul server; calendario Europe/Rome, fine mese e policy comune modificabile dagli amministratori.
- KPI utenti e copertura delle scale distinti; navigazione ai relativi insiemi, totale compilazioni effettive, badge da stati server.
- Date UTC e compatibilita legacy in lettura, ordinamento stabile, rimozione dei tagli silenziosi nei percorsi coinvolti. Migrazione massiva e ottimizzazione grandi archivi non eseguite.

### Documentation
-28 casi C6 differiti in test.md (totale144). Procedure EXPIRY_OPERATIONS.md, checkpoint10 in file.md. Nessun test/analyzer/build o deploy in questa fase.

## [4.0.6] - 2026-10-30

### Fixed
- **C5 / ASTRA-07:** contesto IA costruito dal server da ID e snapshot, appartenenza verificata, analisi distinta per valutazione; rimossi dati/analisi client e fallback per scala dal payload.
- **C5 / ASTRA-15:** minimizzazione campi strutturati, zero distinto da assenza, conferma invio testi/allegati e separazione dati/istruzioni. Provenienza/hash e configurazione effettiva del worker persistiti senza credenziali.
- Relazioni nuove in bozza; approvazione admin con hash, revisore e audit; solo testi approvati riutilizzabili. PDF salvati da documento server, legacy/manuali senza provenienza inventata.
- Pulizia input transitori dei job terminali estesa a bootstrap e restore. Backup conserva hash/fonti storiche anche dopo eliminazione valutazione.

### Documentation
- Aggiunti24 casi C5 in test.md, totale116; procedure in AI_PROVENANCE_OPERATIONS.md. Nessuna esecuzione di test, analisi statiche o build in questa fase; nessun deploy.

## [4.0.5] - 2026-10-30

### Fixed
- **C3 / ASTRA-01/04/05:** importer SIS condiviso, validatore unico create/update con completezza e tipi rigorosi, unicità ID valutazione; snapshot usato da PDF/analisi/aggregati/editor. Storico legacy congelato con provenienza dichiarata, senza inventare la versione originale. Indici soppressi per valutazioni incomplete.
- **Interfaccia storico:** protocolli eliminati consultabili dal profilo, domande/opzioni dello snapshot selezionato, conteggi compositi0..N e filtro dei dati ausiliari del wizard.
- **C4 / ASTRA-09/11:** coda IA persistita con polling, claim/lease, limiti globali e recovery senza replay di chiamate incerte; pubblicazione atomica di relazione/stato/notifica/audit. Delete anagrafica coordinato con job e altre scritture figlie.

### Changed
- Replica set necessario anche per le nuove operazioni transazionali C3/C4. Indici univoci richiedono riparazione esplicita di eventuali duplicati legacy; nessuna cancellazione automatica.
- `test.md` include20 casi C3 e22 C4 differiti. Procedure e limiti in `EVALUATIONS_JOBS_OPERATIONS.md`. Nessun test, analyzer, build o deploy eseguito per questi fix.

## [4.0.4] - 2026-10-30

### Fixed
- **C2 / ASTRA-10:** eliminato fallback bootstrap admin/admin; password iniziale esplicita, obbligo cambio applicato alle API e percorso personale con conferma/password corrente. Cambio atomico con controllo concorrenza, revoca sessioni e ritorno al login.
- **Sessioni:** claim JWT essenziali obbligatori, ruolo e abilitazione IA ricavati dal database; account bootstrap storico ancora insicuro marcato al login/avvio, anche dopo restore.
- **C2 / ASTRA-08:** viewer non reinvia prompt di sistema; nuova API capabilities minima, impostazioni IA riservate admin. Lettura notifiche proprie consentita tramite eccezioni RBAC circoscritte.

### Documentation
- `test.md` centralizza 29 casi C1 e 21 casi C2, tutti da verificare sulla revisione finale. `AUTH_OPERATIONS.md` descrive bootstrap, sessioni e matrice permessi. Test, analisi statiche e build rinviati; nessun deploy.

## [4.0.3] - 2026-10-29

### Fixed
- **C1, backup e ripristino:** sostituzione atomica delle dieci collection tramite transazione MongoDB, incluse collection vuote, job IA, notifiche ed evento audit; validazione preventiva di tipi, date, riferimenti, credenziali e identità licenza.
- **Fedeltà e compatibilità:** formato BSON Extended JSON v2, lettura degli archivi legacy completi, limiti coerenti di 64 MiB, cifratura AES-GCM con chiave dedicata e keyring per rotazione.
- **Recupero e interfaccia:** manutenzione obbligatoria per restore, revoca sessioni, interruzione esplicita dei job ripristinati, conferma UI ed errori/timeout con esito da verificare.

### Changed
- Compose predisposto per replica set singolo; variabili e procedura di migrazione in `BACKUP_OPERATIONS.md`. Nessun aggiornamento automatico dell'installazione cliente effettuato.
- Versione backend disponibile anche nel modulo generato `app/version.py`.
- **Stato:** implementazione locale; test finali rinviati su richiesta utente. Le verifiche intermedie in `file.md` non certificano la revisione finale.

## [4.0.2] - 2026-10-08

### Fixed
- **Icona Notifiche Web (Tree-Shaking e Rendering)**: risolto il problema di mancata visualizzazione della campanella di notifica nella barra superiore desktop e mobile su build Web di produzione; garantita l'inclusione esplicita dei glifi BMP (`Icons.notifications` / `Icons.notifications_none`) contro il tree-shaker di Flutter Web e ottimizzato il layout del badge numerico non lette.

### Changed
- **Allineamento Versioni**: aggiornato il numero di release a 4.0.2 attraverso l'intero stack (backend FastAPI, frontend Flutter, metadati, configurazione Docker Compose e documentazione di architettura).

## [4.0.1] - 2026-10-08

### Changed
- **Ambiente di Build Web Frontend**: fissato il container builder Docker all'immagine deterministica `ghcr.io/cirruslabs/flutter:3.19.6` per garantire riproducibilità della build di produzione.
- **Formattazione e Asset Web**: normalizzata la struttura di `index.html` e consolidati i metadati per il caricamento PWA/web.
- **Allineamento Versioni**: aggiornato il numero di release a 4.0.1 attraverso l'intero stack (backend FastAPI, frontend Flutter, metadati e configurazione Docker Compose).

## [4.0.0] - 2026-10-08

### Added

- **Sottosistema IA Multi-Provider Backend (AI-02)**: nuova architettura modulare per l'orchestrazione dell'Intelligenza Artificiale gestita interamente a livello backend (`app/ai/`). Supporto unificato tramite Adapter Pattern per Google Gemini, OpenAI (con rilevamento automatico del supporto temperatura e gestione del parametro reasoning effort per modelli o1/o3/o4) e provider OpenAI-Compatible (es. vLLM, Ollama, LocalAI, Azure).
- **Scoperta Modelli Dinamica per Gateway OpenAI-Compatible**: introdotto endpoint sicuro `POST /api/admin/ai/openai-compatible/models` con controlli SSRF, supporto credenziali temporanee/memorizzate e visualizzazione catalogo modelli con selettore dropdown e fallback manuale nell'interfaccia di amministrazione.
- **Cifratura At-Rest dei Segreti IA e Custom Headers**: tutte le API key e gli header di autenticazione sensibili sono cifrati su database con Fernet AES-128-CBC / HMAC-SHA256 con prefisso identificativo `enc:v1:`, derivando le chiavi crittografiche da `AI_SETTINGS_ENCRYPTION_KEY` o `JWT_SECRET_KEY`. Le risposte API restituiscono esclusivamente metadata e hint mascherati.
- **Protezione SSRF e Redirect**: validazione rigorosa per URL di backend OpenAI-Compatible, con blocco predefinito degli indirizzi IP privati (RFC 1918), loopback (127.0.0.0/8) e link-local, supporto per whitelist esplicita `ALLOWED_AI_HOSTS`, disabilitazione automatica dei redirect HTTP e sanitizzazione dei custom header contro CRLF injection.
- **Proxy Endpoint IA Centralizzati**: introdotti endpoint dedicati con autenticazione JWT:
  - `GET /api/admin/settings/ai`: consultazione dello stato di configurazione con chiavi e custom header mascherati (`{configured: bool, hint: str}`).
  - `PATCH /api/admin/settings/ai`: aggiornamento sicuro della configurazione IA e cifratura automatica delle credenziali e custom header.
  - `POST /api/admin/ai/test-connection`: verifica in tempo reale della connettività verso il provider selezionato con rate limiting.
  - `POST /api/admin/ai/openai-compatible/models`: scoperta dinamica dei modelli upstream per gateway compatibili.
  - `POST /api/admin/ai/analyze`: proxy protetto per l'elaborazione, arricchimento e salvataggio delle relazioni educative IA.
- **Interfaccia Admin Rinnovata**:
  - Sezione Impostazioni IA arricchita con selettore dinamico del provider, test di connettività in tempo reale, scoperta modelli e configurazione sicura.
  - Cruscotto multidimensionale arricchito con badge dinamico che identifica il motore IA attivo e lo stato di disponibilità.
- **Suite di Test Backend e Qualificazione di Regressione**: suite backend convalidata: la discovery completa eseguita da `backend` totalizza 71 test passati; il comando limitato a `backend/tests` totalizza 61 test passati; `backend/tests/test_ai_v4_remediation.py` contiene 15 test passati ed è incluso nei 61, non aggiuntivo (a presidio di cifratura at-rest Fernet, protezione SSRF con allowlist host, sanitizzazione custom headers contro CRLF injection, scoperta dinamica modelli, gestione credenziali mascherate e segregazione RBAC per ruoli viewer).

### Changed

- **Rimozione Esposizione Chiavi Client-Side**: la chiamata diretta del browser a Google Gemini è stata completamente rimossa. `GeminiService` nel frontend opera come thin facade delegando ogni chiamata all'API gateway del backend, azzerando i rischi di esfiltrazione delle chiavi API.
- **Purge Permanente Credenziali Legacy**: eliminati e rimossi con `$unset` da MongoDB tutti i campi in chiaro legacy (`gemini_api_key`, `chatgpt_api_key`), impedendo qualsiasi memorizzazione o ritorno di chiavi in chiaro.
- **Policy Viewer Unificata e Protezione Prompt**: sincronizzata l'applicazione della policy IA tra impostazione globale (`viewer_ai_enabled`) e permesso per singolo utente (`ai_enabled`). Bloccata la sovrascrittura del prompt di sistema per i profili viewer e rimosso il blocco improprio nel middleware di scrittura per la generazione di analisi.
- **Supporto Protocollo OpenAI Responses e Validazione Allegati**: implementato il supporto al protocollo `responses` in parallelo a Chat Completions, con rifiuto esplicito degli allegati non supportati da ciascun adapter e validazione rigorosa Base64, estensione, MIME type e dimensione massima (10MB).
- **Uniformazione Lessico Psico-Educativo**: bonificata l'intera terminologia residua per garantire aderenza rigorosa al dominio educativo (sostituito vocabolario medico-clinico con "relazione educativa", "profilo di funzionamento").

### Fixed

- **Isolamento e Routing Scoperta Modelli OpenAI-Compatible**: corretto l'indirizzamento della chiamata del frontend verso l'endpoint gateway interno `${ApiService.baseUrl}/ai/openai-compatible/models`, evitando che la richiesta venisse erroneamente instradata direttamente verso l'URL esterno del provider o che inoltrasse il Bearer token di Autify a terze parti.
- **Risoluzione Trasparente Credenziali e Custom Header Mascherati**: implementata la risoluzione sicura backend degli hint mascherati inviati dalla UI (`***`, `...`), impedendo la sovrascrittura accidentale o la propagazione di stringhe mascherate verso i provider upstream durante i test di connessione, discovery modelli o salvataggio configurazioni.
- **Auto-migrazione At-Rest e Segregazione Dati Cifrati**: garantita la cifratura retroattiva at-rest di custom header e segreti legacy memorizzati in chiaro e rimosso il sotto-documento `ai` dalla risposta legacy `GET /api/admin/settings` per prevenire qualsiasi esposizione di ciphertext al browser.
- **Tracciamento Audit Trail Esteso**: estesa la registrazione degli audit log agli eventi di verifica connettività (`AI_TEST_CONNECTION`), scoperta modelli (`AI_DISCOVER_MODELS`) e modifica impostazioni (`MODIFICA_IMPOSTAZIONI_IA`).

## [3.2.5] - 2026-10-07

### Changed

- **Testo di Export Database**: modificato il testo descrittivo dell'esportazione del database per chiarire che il file generato è criptato e ripristinabile solo sulla medesima istanza o con la medesima chiave segreta.

## [3.2.4] - 2026-10-07

### Fixed

- **Estensione File di Backup**: corretto un bug nel frontend che forzava l'estensione `.json` al download del backup nonostante il file fosse cifrato in formato `.enc`.

## [3.2.3] - 2026-10-07

### Added

- **Backup Criptato (AES-GCM)**: la funzione di esportazione del database ora cifra nativamente il file di backup in un file `.enc` utilizzando la `JWT_SECRET_KEY` configurata, proteggendo i dati sensibili. La funzione di importazione decifra automaticamente i file `.enc` e mantiene la retrocompatibilità con i vecchi backup in chiaro `.json`.

## [3.2.2] - 2026-10-07

### Added

- **Popup Cambio Password Obbligatorio**: inserito nuovo popup lato UI che obbliga l'amministratore a cambiare la password di default al primo accesso con un'installazione vergine. L'endpoint di login del backend ora trasmette il flag `must_change_password`. La modifica della password lo reimposta correttamente a false.

## [3.2.1] - 2026-10-07

### Added

- **Licenze Lifetime con Attivazione Permanente**: le installazioni con licenza `lifetime` non effettuano più richieste ricorrenti al server licenze una volta attivate con successo. Dopo la prima verifica positiva, `permanently_activated = true` viene salvato localmente e ogni successiva richiesta viene soddisfatta senza chiamate al server.
- **Disattivazione Volontaria / Rilascio Licenza**: nuovo endpoint `POST /license/deactivate` protetto da ruolo admin e pulsante nel pannello Flutter per rilasciare la licenza dalla installazione corrente. Il codice viene liberato sul server centrale e riutilizzabile su qualsiasi altra installazione.
- **Conferma con Dialog Esplicativo**: prima del rilascio viene mostrato un alert dialog che evidenzia la piena reversibilità dell'operazione (lo stesso codice può essere reinserito in qualsiasi momento sulla medesima o su una nuova installazione).

### Changed

- `permanently_activated` ora incluso nella risposta serializzata dello stato licenza (`_serialize()`) e nella risposta degli endpoint `/license/status` e `/license/activate`.
- Il pulsante **Attiva licenza** viene disabilitato anche durante il rilascio in corso (`_deactivating`).
- Il pulsante **Verifica nuovamente** viene disabilitato durante il rilascio in corso.

### Compatibility

- Compatibile con **Autify-LICENSE ≥ 1.0** (endpoint `/v1/deactivate` già presente nel server licenze).
- Nessuna migrazione del database MongoDB richiesta: il campo `permanently_activated` viene aggiunto automaticamente al documento licenza al momento dell'attivazione.

## [3.2.0] - 2026-09-28

### Changed

- Separato il server licenze nello stack/repository dedicato `Autify-LICENSE`.
- Lo stack Autify on-premise contiene ora soltanto admin, API e MongoDB.
- La destinazione del server licenze è configurabile via `LICENSE_SERVER_URL`.
- Il pannello licenza mostra URL e raggiungibilità del server centrale.

### Added

- Endpoint autenticato `GET /api/admin/license/server-info`.
- Documentazione di deploy separata per sede cliente e server centrale.

## [3.1.0] - 2026-09-12

### Architettura Modulare e Sicurezza

- **ARCH-01 · Refactoring Modulare Router Backend**: scomposto il monolite `routes.py` in 8 router verticali dedicati (`auth`, `patients`, `evaluations`, `settings`, `ai`, `backup`, `dashboard`, `misc`) all'interno di `backend/app/routers/`. Centralizzate 84 funzioni di supporto condivise nel modulo `_helpers.py`, riducendo oltre 1.500 righe di codice duplicato e separando lo stato di cache in `__init__.py`.
- **SEC-01 · Protezione Completa Rotte Client**: protetti tutti gli endpoint `/api/client/` con autenticazione JWT e controllo accessi `Depends(verify_auth)`.
- **SEC-02 · Restrizione RBAC su Esportazione Dati**: vincolata l'esportazione completa del database (`/api/admin/export-db`) al solo ruolo `admin`, impedendo l'accesso ai ruoli in sola visualizzazione.
- **SEC-03 · Revoca Sessione via Token Version**: introdotto il tracciamento di `token_version` nel documento utente MongoDB per invalidare immediatamente le sessioni attive in caso di cambio credenziali o revoca.

### Integrità Dati e Calcolo Punteggi

- **DATA-02 · Snapshot Immutabile della Scala**: salvato lo snapshot integrale della definizione della scala utilizzata al momento della compilazione della valutazione, garantendo la riproducibilità storica dei calcoli anche a fronte di future modifiche alla struttura delle scale.
- **SCORE-01 · Validazione Punteggi Domande**: introdotta validazione rigorosa sui punteggi ammessi per ciascun item in base alla scala di riferimento prima del salvataggio nel database.
- **FUN-01 · Allineamento Date Valutazioni**: aggiornamento automatico delle date di ultima compilazione delle scale nel profilo dell'utente.

### Containerizzazione, Fix e Frontend

- **Puntamento API Relativo Frontend**: configurato fallback con path relativi (`/api/admin` e `/api/client`) in `frontend_admin/lib/config.dart`, consentendo il funzionamento immediato e trasparente sia in locale su Docker tramite proxy Nginx sia in produzione su host dedicato.
- **Risoluzione Errori di Compilazione Dart**: corretta l'inizializzazione di espressioni `const` con `.isNotEmpty` in `config.dart`.
- **Fix Dipendenze Backend e Runtime**: formattato correttamente `requirements.txt` con l'inclusione di `httpx`, corretti import e risolti `NameError` per `_time` e `_collect_collection`.
- **Validazione Funzionale Docker**: superati tutti i 13 test di integrazione API su container Docker e validato il flusso di login e dashboard via browser.

---

## [3.0.0] - 2026-06-19

### Sicurezza e Architettura — Rilascio Maggiore

- **C-01 · Autenticazione JWT**: rimosso il meccanismo legacy basato su password condivisa in chiaro (`X-Admin-Password`). Il backend ora emette token JWT firmati con `JWT_SECRET_KEY` (obbligatoria — il server si rifiuta di avviarsi se assente). Tutti gli endpoint protetti verificano il token via `Bearer` header. Sessione con scadenza 8 ore.
- **C-02 · Gestione utenti**: aggiunto sistema multi-utente con ruoli `admin`/`viewer`. Endpoint `/auth/login`, `/auth/users` (CRUD admin). Password salvate con hash bcrypt (rounds=12), mai in chiaro nel DB.
- **C-03 · Audit log**: ogni operazione sensibile (login, creazione/modifica/eliminazione paziente, salvataggio valutazione) viene tracciata in una collezione `audit_logs` con utente, timestamp e IP.
- **L-01 · Backend lifespan**: migrato da `@app.on_event("startup")` deprecato al context manager `lifespan` (FastAPI moderno).
- **L-02 · Rimozione auth legacy**: rimosso `auth_manager.py` e l'header `X-Admin-Password`; tutta l'autenticazione passa esclusivamente da JWT.

### Refactoring e Qualità del Codice

- **A-03 · DemographicsForm widget**: estratto il form dati socio-demografici San Martín da `wizard_screen.dart` in un widget autonomo `lib/widgets/demographics_form.dart`. Introdotta la classe typed `DemographicsData` con `toJson()`. `wizard_screen.dart` ridotto da 2133 a 1547 righe; eliminati 11 `TextEditingController` e 14 `bool` dallo stato del wizard.
- **Lint e deprecazioni**: risolte 150+ issue statiche — `unnecessary_cast`, `unnecessary_non_null_assertion`, `dead_code`, `unused_import`. Sostituiti parametri deprecati: `DropdownButtonFormField.value` → `initialValue`, `Switch.activeColor` → `activeThumbColor`. Zero warning/error da `flutter analyze`.
- **Aggiunto `.env.example`**: template con tutte le variabili d'ambiente obbligatorie per facilitare il deploy su nuovi ambienti.

---

## [2.23.4] - 2026-06-05

### Bug Fix — Accessibilità PWA Mobile

- **Fix popup PWA su iOS e Android**: Risolto il problema per cui il popup di installazione non appariva sui dispositivi mobile. Su Android/Chrome l'evento `beforeinstallprompt` veniva generato e consumato dal browser prima che la UI di login finisse di renderizzarsi; ora viene catturato globalmente nel file `index.html` e ritrasmesso in sicurezza al componente UI. Aggiunto inoltre il supporto ai dispositivi iOS (iPhone/iPad) nativamente non compatibili con il prompt automatico, mostrando in modo dedicato le istruzioni esplicite per l'aggiunta alla schermata Home.

## [2.23.3] - 2026-06-05

### Nuove Funzionalità — Accessibilità PWA

- **Banner Installazione PWA (App)**: Aggiunto un banner/popup discreto e dal design *glassmorphism* nella pagina di login per invitare gli utenti a installare l'applicazione come Progressive Web App. Il banner intercetta l'evento nativo `beforeinstallprompt`, garantendo un'esperienza fluida e una maggiore integrazione col sistema operativo del dispositivo in uso (desktop e mobile).

## [2.23.2] - 2026-06-05

### Miglioramenti UI/UX — Dashboard

- **Riprogettazione Grafico Demografico**: il grafico di genere è stato trasformato in una Donut Chart di dimensioni maggiori (120x120px) con il totale degli utenti mostrato al centro.
- **Colori più accesi e contrastati**: applicati colori a contrasto elevato (Blu Reale `#2563EB` per uomini e Rosa Rose `#F43F5E` per donne).
- **Percentuali integrate**: aggiunta l'indicazione delle percentuali sia all'interno degli spicchi del grafico sia nella legenda descrittiva.
- **Percentuali fasce d'età**: calcolate e visualizzate le percentuali di distribuzione per fasce d'età a fianco di ciascuna barra orizzontale.

## [2.23.1] - 2026-06-05

### Miglioramenti UI/UX — Analisi Utente

- **Uniformità colore header tab Comp. Adattivo**: il gradiente dell'header è stato modificato in blu (`#1A237E→#5C6BC0`) per renderlo uniforme con il tab "Qualità della Vita".
- **Nuovo gradiente giallo-arancione per schede Comp. Adattivo**: le schede delle scale di valutazione comportamentale (ODFLAB e SABS) ora usano una sfumatura dal giallo all'arancione (`#FFB300→#F57C00`) per evidenziarle e renderle esteticamente gradevoli.

## [2.23.0] - 2026-06-05

### Fix UI/UX — Dashboard

- **KPI card altezza uniforme**: le tre card KPI desktop/tablet ora usano `IntrinsicHeight` + `CrossAxisAlignment.stretch` per garantire altezza identica indipendentemente dal contenuto (pill breakdownPOS/SIS/SM).
- **Distribuzione: altezza dinamica**: l'altezza della card "Distribuzione Documentazione" è ora calcolata in base al numero reale di scale (`58px × n + 104px`, clamp 340–520px) invece di un valore fisso, evitando spazio bianco o troncamenti.
- **Row 2 desktop**: altezza minima della riga Copertura + Distribuzione portata a 420px (da 340px) per dare respiro visivo sugli schermi standard.

### Fix UI/UX — Analisi Utente

- **Palette scale Comp. Adattivo**: ogni tipo di scala nel tab "Comportamento Adattivo" ora ha gradienti distinti per tipo (SIS: teal, Behavior: viola scuro, SM: indaco, POS: blu) invece di un unico colore uniforme.
- **Header tab Comp. Adattivo — colore neutro**: il gradiente dell'header del tab "Comportamento Adattivo" è passato dal viola acceso (`#4A148C→#AB47BC`) a un grigio ardesia neutro (`#455A64→#78909C`) per ridurre l'impatto cromatico e migliorare la leggibilità.
- **Data di nascita tab IA**: la data di nascita nel tab "Analisi IA" era mostrata in formato ISO grezzo; ora usa `_formatDateReadable` per un formato umano leggibile ("14 Mag 1985").

---

## [2.22.0] - 2026-06-05

### Miglioramenti UI/UX — Dashboard

- **KPI "Scale Mancanti"**: aggiunto breakdown inline con pill colorate per SIS/POS/SM direttamente nella card, eliminando il tooltip nascosto.
- **Barre Distribuzione Documentazione**: soglia rosso portata a <30% (era 20%) per allineamento con le linee guida (rosso <30%, ambra 30-70%, verde >70%).
- **Alert Center**: bottone freccia sostituito con `TextButton.icon` "Vai" più visibile e riconoscibile.
- **Header**: aggiunto timestamp "Aggiornato alle HH:MM" accanto alla data, visibile dopo ogni caricamento dati.

### Miglioramenti UI/UX — Analisi Utente

- **Legenda SIS separata**: la legenda della scala SIS distingue visivamente "Sezione 1 — Attività (A–F)" dalle "Sezioni Supplementari (Sez. 2 & 3)" con divider e icone distinte.
- **Trend chip**: aggiunto chip "Trend ↑/↓ Xpt" nello stato chiuso di ogni accordion card, calcolato confrontando l'ultima compilazione con la penultima dello storico.
- **Date leggibili**: tutte le date ISO (2026-05-14) sono ora mostrate in formato umano ("14 Mag 2026") con aggiunta di "Xgg fa" se meno di 60 giorni, in MetaRow, summary chip e header utente.
- **Toggle comparazione**: label aggiornata a "Compara POS & San Martín" con nota esplicita che SIS è esclusa.
- **Badge fascia colorato**: la fascia interpretativa SM (Molto Basso→Molto Alto) e la classificazione SIS (Livello I→IV) ora mostrano un badge con icona trend e colore semantico (verde/ambra/rosso) invece di testo plain.

---

## [2.21.0] - 2026-06-04

### Miglioramenti

- **Rimozione endpoint `/api/admin/stats`**: eliminato completamente il codice (~250 righe) dell'endpoint deprecated che duplicava la logica di `/dashboard-stats` con soglie divergenti. Il frontend usava già esclusivamente `/dashboard-stats`.
- **Forecast routine reale**: le colonne "routine" del grafico previsionale settimanale ora mostrano il numero reale di scale valide in scadenza entro le prossime 8 settimane (invece di `0` placeholder). La semantica è: `routine` = scala ancora valida ma da rifare entro 8 settimane; `criticita` = scala già scaduta.
- **Paginazione server-side `GET /patients`**: l'endpoint ora accetta `?page`, `?page_size` (1-200), `?search` e `?status` (active/archived/all). La ricerca per nome/cognome avviene via regex MongoDB. La risposta è wrappata in `{items, total, page, page_size}`.
  - Nuovo modello Pydantic `PaginatedPatients` in `models.py`.
  - Il caricamento bulk delle valutazioni e analisi IA è ora limitato ai soli pazienti della pagina corrente (invece dell'intero DB).
- **Frontend paginazione `anagrafica_screen.dart`**: ricerca con debounce 350ms invia query al server; filtro status trigger richiesta server-side; barra di paginazione con navigazione pagina precedente/successiva e contatore totale.
- **Modello Flutter `PaginatedPatientsResult`**: aggiunto in `patient_model.dart` con helper `totalPages`, `hasNextPage`, `hasPrevPage`.
- **`selection_screen.dart` e `sis_wizard_screen.dart`**: aggiornati per consumare `PaginatedPatientsResult.items` dal nuovo `getPatients()`.

---

## [2.20.0] - 2026-06-04

### Bug Fix

- **Fix import DB**: Aggiunta la collezione `audit_logs` al mapping di `import_database()` in `routes.py`. In precedenza i log di tracciabilità venivano esportati ma non reimportati dai backup, causando perdita silenziosa dei dati storici.
- **Fix versione export DB**: La versione nel metadata del file di backup non era più hardcoded (`"2.18.8"`) ma letta dinamicamente dal file `VERSION`.
- **Fix `delete_evaluation`**: L'endpoint DELETE non usava il resolver legacy `_find_evaluation_document`. Valutazioni con identificativi legacy (`idValutazione`, ObjectId) non potevano essere eliminate. Ora usa `_find_evaluation_document` e `_build_evaluation_selector` come gli altri endpoint.
- **Fix forecast routine inventata**: Le colonne "routine" del grafico previsionale erano popolate con valori fake (`2 + (w % 3)`). Impostate a `0` in attesa di un modulo di pianificazione reale.

### Sicurezza

- **Rimozione print DEBUG**: Rimossi tutti i `print("DEBUG ANALYTICS - ...")` da `analytics.py` che spammavano i log Docker con dati psicometrici degli utenti ad ogni calcolo.
- **Rimozione print client**: Rimossi tutti i `print('Errore ...')` e `print('DEBUG AUTANALYSIS ...')` da `api_service.dart`, visibili nella console del browser.
- **CORS produzione**: `allow_origins` ristretto da `["*"]` a `["https://tiglio.autify.it"]` con metodi e header espliciti in `main.py`.
- **Rate limiting login**: Aggiunta dipendenza `slowapi>=0.1.9` e limite di 10 tentativi/minuto per IP sull'endpoint `POST /auth/login`, a protezione da attacchi brute-force.

### Performance

- **Fix N+1 Query `GET /patients`**: Eliminato il pattern N+1 (1 query MongoDB per utente). Sostituito con 2 query bulk pre-caricamento (`all_evals`, `all_analyses`) e lookup in-memory tramite dict. Da O(n) query a O(1) query totali.
- **Fix N+1 Query `export_patients_csv`**: Stesso refactoring applicato alla generazione CSV.
- **Indici MongoDB**: Aggiunti 5 indici mancanti in `ensure_default_admin()`: `evaluations.id_valutazione`, `patients.id` (unique), `ai_analyses.id_paziente`, `ai_analyses.timestamp`, `audit_logs.timestamp`.
- **Warning full-scan legacy**: Aggiunto log `WARNING` quando il fallback full-scan di `_find_evaluation_document` viene attivato, per identificare documenti legacy non indicizzati.

### Architettura

- **Deprecazione `/api/admin/stats`**: L'endpoint non è chiamato dal frontend (usa `/dashboard-stats`). Marcato `deprecated=True` nell'OpenAPI. Sarà rimosso nella prossima release major.
- **ARCHITECTURE_MAP.md aggiornata**: Aggiunta tabella scale OGVA, SABS, OSO alla sezione 1.1. Versione aggiornata a v2.20.0.

---

## [2.19.11] - 2026-06-02

- **Correzione Duplicazione Contatori AlertBar**:
  - Modificato il backend in `routes.py` per iterare esclusivamente su `pazienti_attivi` invece che su `patients` (che includeva anche gli utenti disattivati/storici), risolvendo il bug di duplicazione del contatore "Da verificare" e "Documenti incompleti".
- **Forecast a Pillole Sovrapposte (Stile Linear)**:
  - Sostituito il rendering del grafico previsionale in `dashboard_screen.dart` con un design ultra-moderno a pillole sovrapposte verticali (Stile Linear). Ogni colonna settimanale mostra ora le singole pillole di routine (grigio tenue) e criticità (giallo/arancione) impilate con `BorderRadius.circular(8)` e separate da un gap trasparente di 2px.

## [2.19.10] - 2026-06-02

- **Risoluzione Contatori Globali AlertBar**:
  - Introdotto l'oggetto `alert_stats` nel payload JSON di risposta delle statistiche della dashboard per calcolare i totali globali reali di utenti scaduti, in scadenza e mai valutati a livello di database.
  - Aggiornato il frontend in `dashboard_screen.dart` per leggere i contatori direttamente dal backend, superando la limitazione precedente che calcolava i contatori filtrando localmente la lista di preview (bloccata a un massimo di 10 elementi).

## [2.19.9] - 2026-06-02

- **Alert Center per Singola Scala (POS, San Martín, SIS)**:
  - Modificata la logica del backend per calcolare la scadenza e la compilazione mancante per ciascuna delle tre scale fondamentali in modo autonomo, scorporando gli alert precedentemente accorpati per utente.
  - Implementata la visualizzazione puntuale nel frontend con badge cromatici precisi: Rosso (`MAI COMPILATA`, `SCADUTA`) e Arancio (`IN SCADENZA`).
  - Il testo descrittivo dell'alert indica ora in modo esplicito quale scala specifica necessita di intervento (es. "Nessuna scala POS compilata" o "Ultima compilazione SIS 200 giorni fa").

## [2.19.8] - 2026-06-02

- **Correzioni Pixel-Perfect Area Chart Dashboard**:
  - Risolto il problema di sovrapposizione dell'asse X (Timeline) nel grafico "Attività Redazione Documentazione" tramite l'inserimento di un intervallo discreto basato sulla dimensione dei dati (`interval`) e formattando le etichette per visualizzare solo la sigla del mese abbreviata a 3 lettere (es. "Gen", "Feb"), escludendo l'anno.
  - Riposizionato il badge indicante il trend ("+N / -N vs mese prec.") in alto a sinistra della card, inserendolo all'interno di un layout flessibile `Wrap` immediatamente a fianco del titolo principale per garantire una gerarchia visiva coerente ed ottimizzata.
  - Eseguito il check dei lints e l'analisi statica prima del deploy.

## [2.19.7] - 2026-06-02

- **Redesign UI/UX Dashboard - Fase 2 (Enterprise SaaS 2025)**:
  - Introdotta la nuova `AlertBar` orizzontale reattiva con filtri cliccabili direttamente integrata sotto le card KPI.
  - Sostituito il grafico a ciambella (Donut Chart) di Copertura con il nuovo layout lineare `_buildDocumentCoverageCard` con percentuale gigante, progress bar e statistiche numeriche delle documentazioni valide vs mancanti.
  - Ottimizzato il grafico temporale `_buildLineChartCard` pulendo l'asse X con i soli mesi, e introducendo un badge di trend dinamico e confronto con il mese precedente (es. `+N vs mese prec.`).
  - Potenziato l'Alert Center con ordinamento automatico per gravità di ritardo decrescente, badge di priorità semantici e azioni rapide (link diretto) per gestire l'utente interessato.
  - Modificata la `Sidebar` di navigazione in `main.dart` inserendo tooltip descrittivi al passaggio del mouse su ciascuna voce e ottimizzando lo stato di hover e l'indicatore a capsula Material 3.
  - Compattato il pannello socio-demografico `_buildDemographicsCard` ad altezza 220px, introducendo una progress bar di genere orizzontale a due colori (uomini/donne) e un layout a griglia per le fasce d'età.
  - Integrata la logica di ricerca personalizzata per i tag `scaduti`, `in scadenza`, `incompleti` e `mai valutati` all'interno dell'anagrafica utenti per l'azione diretta dagli alert.

## [2.19.6] - 2026-06-02

- **Redesign UI/UX Dashboard (SaaS 2025)**:
  - Ridotta l'opacità del watermark di sfondo (`kSlothWatermarkOpacity`) all'1.5% in `main.dart` per massimizzare la leggibilità del testo.
  - Riprogettata la barra laterale (sidebar) con sezioni attive evidenziate da una capsula a pillola Material 3 dietro le icone ed effetti hover moderni.
  - Ridisegnate le card KPI (Bento KPI Cards) con sfondo bianco, bordi ardesia sottili, badge pastello arrotondati per le icone e indicatore di trend/variazione.
  - Aggiornato il grafico "Attività di Redazione" sostituendo il grafico a barre con un grafico a linee curve (spline line) con gradiente sfumato sottostante.
  - Riprogettato il centro di controllo delle "Azioni Richieste Urgenti" (Alert Center) con badge di gravità semantica basati sulla scadenza temporale.
  - Ottimizzata la "Distribuzione Documentazione" ordinando gli elementi in base alla criticità di copertura e applicando colori semantici dinamici (rosso <30%, ambra <70%, verde >=70%) per un totale fisso di 6 elementi.

## [2.19.5] - 2026-06-02

- **Miglioramento Layout Dashboard**:
  - Aumentata l'altezza delle card "Azioni Richieste Urgenti" (Alert List) e "Distribuzione Documentazione" da `360` a `420` pixel.
  - Questo incremento previene lo scorrimento (vertical scrolling) all'interno del pannello "Distribuzione Documentazione" quando vengono mostrati tutti i 6 elementi fissi previsti a sistema.

## [2.19.4] - 2026-06-02

- **Dashboard Globale Dinamica**:
  - Collegato l'endpoint `/api/admin/stats` del backend al database MongoDB per estrarre dati reali.
  - Implementato il calcolo dinamico dei dati demografici di contesto (genere e fasce d'età degli utenti).
  - Introdotto il calcolo delle scadenze e copertura basato su una validità temporale di 365 giorni, ordinando gli alert per gravità (utenti mai valutati o scaduti da più giorni).
  - Ottimizzato il trend storico delle somministrazioni degli ultimi 6 mesi e la distribuzione delle scale, forzata a contenere esattamente 6 elementi fissi (SIS, POS, San Martín, OGVA, SABS, OSO) per garantire consistenza visiva.

## [2.19.3] - 2026-06-02

- **Riepilogo per Dominio Transposto in Caso di Molti Domini**: Nelle schermate di dettaglio delle scale di valutazione, la tabella "Riepilogo per Dominio" viene ora automaticamente trasposta se la scala contiene più di 5 domini (es. ODFLAB con 16 domini, POS, SIS). In questo layout verticale ogni dominio corrisponde a una riga della tabella (con wrapping del testo per evitare overflow), e le metriche a colonne, ottimizzando lo spazio ed evitando tagli o scorrimenti orizzontali complessi a qualsiasi risoluzione.

## [2.19.2] - 2026-06-02

- **Layout a Colonne Desktop in "Qualità della Vita"**: Implementata la visualizzazione a 3 colonne affiancate verticalmente ed espanse di default su dispositivi desktop per le tre scale di qualità della vita (POS, San Martín e SIS). Su dispositivi mobili rimane la visualizzazione a singola colonna con accordion.

## [2.19.1] - 2026-06-02

- **Gestione Scadenza Sessione (Re-routing a Login)**: Implementata la gestione globale degli errori `401 Unauthorized` in `ApiService`. Qualsiasi chiamata HTTP al backend che fallisca con stato `401` a causa del token JWT scaduto pulisce ora programmaticamente il `localStorage`/`sessionStorage` ed esegue un ricaricamento forzato (`window.location.reload`) bypassando la cache, reindirizzando automaticamente e in modo sicuro l'utente alla schermata di login.

## [2.19.0] - 2026-06-01

- **Ristrutturazione UI "Analisi Utente" — Navigazione a Tab + Accordion Premium**:
  - Sostituita la precedente unica vista a scorrimento verticale con una navigazione a **3 tab**: "Qualità della Vita", "Comportamento Adattivo" e "Analisi IA".
  - **Tab 1 — Qualità della Vita**: contiene POS, San Martín e SIS (tutte le scale utilizzate nell'interrogazione IA), con compare toggle POS/SM mantenuto.
  - **Tab 2 — Comportamento Adattivo**: contiene ODFLAB, SABS e qualsiasi futura scala comportamentale, con header utente dedicato (gradiente viola).
  - **Tab 3 — Analisi IA**: invariato rispetto alla versione precedente.
  - Introdotto nuovo widget `ExpandableScaleCard` (accordion): ogni scala è mostrata **chiusa di default** con header colorato a gradiente, icona scala e summary chips (indici, percentili, punteggi); cliccando si espande fluidamente con `AnimatedSize` rivelando tutti i grafici e gli indicatori.
  - Introdotto `ScaleSummaryChip`: chip di riepilogo visibili nel collasso della card (Indice QV, Percentile, Totale, Media, Data).
  - Il pulsante "Storico" e "Dettaglio" sono stati integrati come azioni compatte nell'header dell'accordion.
  - Aggiornata la `TabBar` con stile premium (peso font differenziato, `indicatorWeight: 3`, separatore sottile).

## [2.18.38] - 2026-06-01

- **Indicatori di Presenza per Nuove Scale (OGVA, SABS, OSO)**:
  - Aggiunti i badge degli indicatori di completamento per le scale OGVA, SABS e OSO sopra a quelli preesistenti (POS, SM, SIS) in tutte le visualizzazioni degli utenti (griglia card, visualizzazione mobile e tabella desktop nella sezione Utenza).
  - Estesa la logica di scansione dinamica delle compilazioni nel backend (FastAPI) per recuperare le date degli ultimi test OGVA, SABS e OSO.
- **Correzione ed Arricchimento Esportazione CSV**:
  - Incluse le colonne "Ultimo OGVA", "Ultimo SABS" e "Ultimo OSO" all'interno del file CSV generato dall'esportazione degli utenti.
  - Risolto il bug nell'esportazione CSV che impediva la scrittura dei dati corretti a causa di una discrepanza tra le chiavi camelCase utilizzate e quelle snake_case persistite nel DB MongoDB (e.g. data_nascita, ultimo_pos_compilato, etc.).

## [2.18.37] - 2026-06-01

- **Fondo Scala Dinamico dei Grafici a Barre**:
  - Implementato il calcolo del fondo scala dinamico (`maxY` / `dynamicMaxY`) in base ai punteggi reali ottenuti (`max(punteggi) + 5`) sia nella pagina di dettaglio della valutazione che nei pannelli della dashboard multidimensionale. Questo evita che i grafici appaiano schiacciati sul fondo per scale con punteggi massimi teorici molto elevati (come la scala SIS).
  - Corretta l'altezza della barra di sfondo ghost (`backYValue`) sui grafici a pannello per adeguarla al fondo scala dinamico.
  - Ottimizzato l'intervallo degli assi Y (`interval`) nel frontend per variare dinamicamente in base al valore massimo, prevenendo tick sovrapposte.
- **Risoluzione Anomalie PDF ODFLAB**:
  - Risolto il problema del grafico a barre troncato e dei numeri "volanti" sovrapposti nel PDF per scale con punteggi elevati (como ODFLAB), calcolando dinamicamente il fondoscala (`score_max = max(punteggi) + 5`, minimo 15) all'interno del modulo `pdf_generator.py`.
  - Abilitata la rotazione a 45 gradi delle etichette dell'asse X nel PDF per scale con più di 10 domini (usando anche i codici abbreviati) per prevenire le sovrapposizioni di testo.
  - Corretto l'allineamento della tabella "Riepilogo per Dominio" nel PDF: incapsulate le celle in elementi `Paragraph` per consentire l'auto-wrapping ed allargate le colonne (codice a `2.2 * cm`) per ospitare i codici più lunghi (es. `REG_COMP`) senza alcuna sovrapposizione di testi.

## [2.18.36] - 2026-06-01

- **Miglioramento Data Visualization per Scale Complesse (ODFLAB)**:
  - Risolto l'overflow e la sovrapposizione delle etichette dei domini nella scala ODFLAB (16 domini) ruotando i codici dei domini verticalmente a 90° e aumentando lo spazio riservato.
  - Rimossa la dipendenza fragile dal type check statico del generic list runtime per correggere il rendering dei nomi abbreviati dei domini nel dettaglio delle scale senza tabelle di scoring.
- **Rimozione Dati Demografici Inutilizzati**:
  - Rimossa completamente l'area "Dati Socio-Demografici di Contesto" nel dettaglio delle valutazioni per tutte le scale categorizzate come "Comportamento Adattivo" (come ODFLAB e SABS) in quanto non verranno mai popolati per queste tipologie di scala.

## [2.18.35] - 2026-05-31

- **Fix Esportazione PDF SABS**: Risolto il problema dell'esportazione PDF per la scala SABS che risultava con nome errato ("POS ETEROVALUTATIVA") e senza valori:
  - Aggiornata la chiamata `compute_direct_scores` nell'endpoint di generazione PDF in `routes.py` inserendo il parametro `scale_doc`, in modo da attivare la mappatura dinamica degli item per le scale custom invece del fallimentare prefix-matching.
  - Sostituito il titolo fisso "POS ETEROVALUTATIVA" con il nome reale dinamico (`scala_nome.upper()`) nel report PDF.
  - Impostato il fondoscala (`score_max`) dinamico a 49 se la scala esportata nel PDF è di tipo SABS, configurando correttamente anche la griglia.

## [2.18.34] - 2026-05-31

- **Fix Overflow Grafici Istogrammi**: Risolto il problema di overflow in cui le barre di sfondo (`backDrawRodData`) dei grafici ad istogramma nel cruscotto della dashboard uscivano dal loro spazio di visualizzazione disegnandosi sopra gli indicatori blu. Introdotto il `ClipRect` di sicurezza e impostata l'altezza massima del fondoscala di sfondo vincolata al `dynamicMaxY` per la scala SABS.

## [2.18.33] - 2026-05-31

- **Fondoscala Grafici SABS**: Impostato il fondoscala massimo (valore y) a 49.0 nei grafici ad istogramma (dettaglio e dashboard) per la scala SABS.
- **Nomi Scale Dinamici**: Sostituito il titolo statico "POS Eterovalutativo" con il nome dinamico reale della scala (`scale.nome`) nella sezione "Comportamento Adattivo" della dashboard di analisi utente.

## [2.18.32] - 2026-05-31

- **Calcolo Punteggi Dinamico**: Il calcolo dei punteggi diretti per le scale personalizzate ora mappa dinamicamente domande a sezioni (domini) in `analytics.py`.
- **Comportamento Adattivo**: Aggiornata la categorizzazione UI nella dashboard e aggiunti nomi dinamici per ogni singola scala.

## [2.18.31] - 2026-05-31

- **Fix Scale Rendering**: Corretti i nomi e titoli hardcoded per le scale esterne nella UI.

## [2.18.30] - 2026-05-31

- **Supporto Domande Composite**: Implementato il supporto per domande 'composite' con sottodomande a checklist (es. per scale comportamentali). La UI riconosce il tipo 'composito' e calcola dinamicamente la somma dei comportamenti selezionati.
- **Dashboard Comportamenti Specifici**: Creata la sottosezione dedicata ai comportamenti specifici all'interno della Dashboard Multidimensionale, separandoli dal Progetto di Vita.

## [2.18.29] - 2026-05-30

- **Tracciabilità ed Audit Log IA**: Implementata la scrittura automatica degli audit log educativi (registro) legati alle operazioni sulle relazioni di intelligenza artificiale:
  - `GENERAZIONE_REPORT_IA`: `{operatore} ha generato la Relazione IA per {cognome} {nome}`.
  - `CANCELLAZIONE_REPORT_IA`: `{operatore} ha eliminato la Relazione IA per {cognome} {nome}`.
  - `MODIFICA_REPORT_IA`: `{operatore} ha modificato la nota della Relazione IA per {cognome} {nome} in: {nota_nuova}`.
  Tutti i log estraggono programmaticamente il nome reale del soggetto dal database per conformarsi al formato stabilito.
- **Sincronizzazione Versioni**: Eseguito lo script globale `bump_version.py` per sincronizzare la versione corrente `2.18.29` in tutti i moduli (FastAPI backend, Flutter frontend `pubspec.yaml`, `app_version.dart`, `docker-compose.yml` e `ARCHITECTURE_MAP.md`), garantendo che il numero di versione visualizzato nel menu dell'applicazione sia allineato e coerente.

## [2.18.28] - 2026-05-30

- **Parsing Error Gemini**: Implementato il parsing degli errori di Gemini API sia a livello di parsing JSON che a livello di eccezioni di runtime. Tradotti in messaggi chiari, espliciti e di supporto in lingua italiana, in particolar modo per l'errore di sforamento del limite di spesa mensile (Monthly Spending Cap su Google AI Studio - Errore 429 `RESOURCE_EXHAUSTED`), per il superamento della quota di richieste, chiavi API non valide e modelli obsoleti.
- **UI Dashboard**: Pulita la visualizzazione dell'errore rimuovendo il prefisso tecnico `Exception:` ed estesa la comparsa del tasto "Vai a Impostazioni" in presenza di qualsiasi errore relativo alle credenziali API.

## [2.18.27] - 2026-05-30

- **UI Anagrafica**: Rinominata l'intestazione della schermata da "Utenza" a "Utenti" per maggiore chiarezza e allineamento terminologico.
- **UI Anagrafica**: Modificato il colore dell'indicatore della presenza di una relazione IA nella scheda utente:
  - **Viola** (`Colors.purple.shade700` / `Colors.purple.shade50`) se presente e recente (compilata negli ultimi 6 mesi).
  - **Arancio** (`Colors.orange.shade800` / `Colors.orange.shade50`) se presente ma datata (più vecchia di 6 mesi).
  - **Grigio** (`Colors.grey.shade400` / `Colors.grey.shade100`) se non presente.

## [2.18.22] - 2026-05-30

- **Bugfix PDF Generator**: Risolto errore 500 (`Internal Server Error`) che si verificava all'esportazione del report IA come PDF dal DocumentReader. Il problema era causato da un conflitto di registrazione nel singleton globale `getSampleStyleSheet()` di ReportLab al secondo tentativo di aggiunta dei medesimi stili (`CustomTitle`, `PatientInfo`). Definiti ora localmente ed in sicurezza.

## [2.18.21] - 2026-05-30

- **Bugfix Pydantic**: Aggiunto il campo `ultima_analisi_ia` all'interno della definizione del modello Pydantic `Patient` in `backend/app/models.py`. Questo previene che FastAPI filtri via il campo durante la serializzazione JSON delle risposte in `GET /patients`.
- **UI Anagrafica**: Spostato l'indicatore dell'analisi IA in alto a destra delle card utente per una visualizzazione ottimizzata e un posizionamento preminente.

## [2.18.20] - 2026-05-30

- **Bugfix**: Risolto errore nella query per il recupero dell'ultima analisi IA degli utenti. Il database utilizza la chiave `id_paziente` e non `patient_id`. Ora il badge dell'analisi IA sulle schede utente in anagrafica rileva correttamente la presenza delle relazioni.

## [2.18.19] - 2026-05-30

- **Indicatore Analisi IA nelle schede utente**: Aggiunta icona `psychology_outlined` (la stessa del tab "Analisi IA") nelle card, list view e table view dell'anagrafica per segnalare la presenza di analisi IA. Colore verde se l'ultima analisi è recente (< 6 mesi), giallo/ambra se datata (6-12 mesi), grigio se assente o obsoleta (> 12 mesi). Tooltip con data e stato dettagliato.
- **Backend**: L'endpoint `GET /api/admin/patients` ora include il campo `ultima_analisi_ia` con la data dell'ultima analisi IA recuperata dalla collezione `ai_analyses`.
- **Modello**: Aggiunto campo `ultimaAnalisiIa` al `PatientModel` e aggiornati `fromJson`/`toJson` con `ultima_analisi_ia`.

## [2.18.18] - 2026-05-30

- **Riorganizzazione completa del Tab Analisi IA**: Unificate le tre card separate (Profilo Utente, Seleziona Dati, Dati Aggiuntivi) in un'unica card premium "Configurazione & Avvio Analisi" con 4 sezioni logiche divise da divider: Profilo Utente, Scale da Includere, Contesto Aggiuntivo, Dati Aggiuntivi. Pulsante Avvia Analisi integrato in fondo alla card con gradient e ombra potenziati.
- **Overlay di elaborazione potenziato**: Sfocatura dello sfondo intensificata (blur 20px, opacità 55%), card loader più grande (maxWidth 600) con gradiente elegante.
- **Animazione di elaborazione con logo bradipo**: Il loader puzzle `_SlothPuzzleLoader` ora mostra l'immagine `avatar_bradipo_hd..png` a 280px (prima 180px), contenitore aumentato a 420×420px, testo di caricamento più grande (16px). L'animazione dei pezzi che si ricompongono ed esplodono rimane invariata ma molto più visibile e d'impatto.

## [2.18.16] - 2026-05-30

- **IA e Contesto**: Aggiunto il pannello di selezione dei dati ("Seleziona Dati da Inviare all'IA") nell'interfaccia dell'Analisi IA dell'utente. Ora l'educatore può decidere quali scale includere (POS, San Martín, SIS), se inviare l'intero storico temporale delle compilazioni e se includere i report pregressi selezionati nello storico, mantenendo sempre l'invio delle note testuali e dell'allegato documentale. Tutti i filtri sono selezionati di default per garantire continuità.

## [2.18.15] - 2026-05-30

- **Tracciabilità ed Audit**: Aggiornato il testo dei log di tracciabilità educativa (audit logs) per allinearlo alla regola `[operatore] + [azione] + [dove/chi]`. Ora, all'inserimento di una nuova scala e alla cancellazione di un utente, viene recuperata e mostrata la denominazione in chiaro dell'utente coinvolto (es. *Elena Pisi - Compilata nuova scala: sis_supports_intensity_scale per l'utente [Cognome] [Nome]*).

## [2.18.14] - 2026-05-30

- **UI/Anagrafica**: Rinominato il bottone delle schede utente da "Analisi Multidimensionale" a un più semplice e pulito "Analisi".

## [2.18.13] - 2026-05-30

- **Bugfix**: Risolto errore di compilazione web causato dall'uso dell'API deprecata/assente `html.window.eval`. Ora viene usato `dart:js` (`js.context.callMethod`) per l'esecuzione sicura di script JS interop su Flutter Web.

## [2.18.12] - 2026-05-30

- **Logout e Cache**: Centralizzato il flusso di logout. Oltre all'eliminazione dei token locali, ora il sistema pulisce programmaticamente la cache del browser (`Cache Storage`) e deregistra i `Service Workers` della PWA, forzando poi un ricaricamento completo della pagina per garantire il caricamento dell'ultima versione rilasciata del software senza dover premere manualmente F5.

## [2.18.11] - 2026-05-30

- **Anagrafica**: Rimossa l'altezza dell'utente dalla scheda anagrafica (form di inserimento/modifica, card di riepilogo e vista in tabella) e dal dettaglio delle valutazioni. Aggiornata di conseguenza la suite di test automatizzati.

## [2.18.10] - 2026-05-30

- **Dashboard**: Aggiunti dati socio-demografici (distribuzione per genere e fasce d'età).
- **Anagrafica**: Nuovo layout per le card pazienti e list view, con bottone dedicato e preminente per l'Analisi Multidimensionale.

## [2.18.9] - 2026-05-30

- **Scale**: Aggiunta la validazione rigorosa in fase di salvataggio per tutte le scale: ora è obbligatorio rispondere a tutti gli item prima di poter salvare una valutazione.
- **SIS Wizard**: Il campo "Operatore" non viene più precompilato forzatamente, ma usa un placeholder (hint), permettendo l'inserimento manuale rapido.
- **UI**: Aggiornata la favicon con il nuovo logo dark.

## [2.18.8] - 2026-05-30

- **Bugfix**: Risolto errore 500 su endpoint `/api/admin/audit_logs` causato dalla validazione ObjectId di MongoDB.
- **Export**: Aggiunta la collezione `audit_logs` all'export JSON del database.

## [2.18.7] - 2026-05-30

- **Dashboard**: Aggiornato il calcolo del numero di utenti totali vs utenti attivi nella dashboard.
- **Frontend**: Aggiunto indicatore visivo in tempo reale (`connectivity_plus`) dello stato di connessione offline/online per la PWA.

## [2.18.6] - 2026-05-30

- **Bugfix**: Corretto il calcolo del parsing delle date per la copertura in dashboard.
- **Export**: Aggiunta esportazione CSV per l'anagrafica pazienti.
- **Sincronizzazione e Cache Busting**: Incrementata versione globale a 2.18.6.

## [2.18.5] - 2026-05-30

### Fixed

- Bugfix calcolo validità temporale delle scale valutative (dashboard) tramite parsing date europee DD/MM/YYYY
- Rimossa Dark Mode dal file main.dart (tema fisso Light)

Tutte le modifiche significative a questo progetto saranno documentate in questo file.

## [2.18.4] - 2026-05-29

### Aggiunto / Modificato

- **Dashboard Globale (Statistiche Aggregate)**: Sostituito il placeholder con i dati reali. Aggiunto l'endpoint `/api/admin/stats` al backend per calcolare utenti totali, numero di valutazioni, coverage demografico (sesso, età) e medie per dominio. Aggiornato `api_service.dart` per chiamare la rotta.
- **Timeline Utente (Confronto Storico)**: Aggiunta la possibilità di visualizzare un grafico a linee temporali (trend) nell'analisi multidimensionale per confrontare i punteggi storici (es. POS, San Martín) nel corso del tempo, normalizzati a 100%. Aggiunto il pulsante "Storico" per attivare la visualizzazione modale.
- **Sincronizzazione e Cache Busting**: Incrementata la versione globale della suite a `2.18.4`.

## [2.18.3] - 2026-05-29

### Aggiunto / Modificato

- **Revisione Profonda ARCHITECTURE_MAP.md**: Ristrutturazione completa della Single Source of Truth del progetto.
- **Sincronizzazione e Cache Busting**: Incrementata la versione globale della suite a `2.18.3`.

## [2.18.2] - 2026-05-29

### Aggiunto / Modificato

- **Integrazione Report IA in Backup/Ripristino del Database**: Inserita la collezione `ai_analyses` all'interno dei processi di export (`/export-db`) ed import (`/import-db`) del database.
- **Sincronizzazione e Cache Busting**: Incrementata la versione globale della suite a `2.18.2`.

## [2.18.1] - 2026-05-29

### Aggiunto / Modificato

- **Favicon & Icone PWA ad Alta Definizione**: Aggiornate la favicon principale e le icone PWA con la nuova risorsa premium.
- **Sincronizzazione e Cache Busting**: Incrementata la versione globale della suite a `2.18.1`.

## [2.18.0] - 2026-05-29

### Aggiunto / Modificato

- **Mobile Responsiveness (Phase 1)**: Riprogettata l'interfaccia utente del `frontend_admin` per renderla completamente accessibile e navigabile da smartphone.

### Rimozioni e Pulizia

- **Rimozione Client Legacy**: Eliminati completamente dal repository i progetti obsoleti `frontend_client` e `frontend_legacy`.

## [2.17.6] - 2026-05-28

- **Razionalizzazione Spazi Dati Socio-Demografici (Wizard SIS)**: Ottimizzato il layout del grid delle condizioni cliniche.
- **Sincronizzazione e Cache Busting**: Incrementata la versione globale a `2.17.6`.

## [2.17.5] - 2026-05-28

- **Modulo Info Legali e About**: Aggiunta nuova finestra di dialogo per condizioni d'uso e privacy policy.
- **Miglioramenti UI e Rebranding Logo**.

## [2.17.4] - 2026-05-28

- **Risoluzione Problema Caching Build Docker su Portainer**.
- **Sincronizzazione e Cache Busting**: Incrementata la versione globale a `2.17.4`.

## [2.17.3] - 2026-05-28

- **Transizione Domini di Produzione** al nuovo dominio ufficiale **`tiglio.autify.it`**.

## [2.17.2] - 2026-05-28

- **Risoluzione Encoding e Tastiera Dati Socio-Demografici (San Martín)**.

## [2.17.1] - 2026-05-28

- **Ridenominazione Brand del Progetto in "Autify"**.

## [2.17.0] - 2026-05-28

- **Nuovo Sistema Multi-Utente, Hashing bcrypt e Sessioni JWT (Auth & RBAC)**.

## [2.16.17] - 2026-05-28

- **Nuovo Logo / Avatar Bradipo HD**.

## [2.16.16] - 2026-05-28

- **Sfondo Watermark Bradipo HD post-login**.

## [2.16.15] - 2026-05-28

- **Visibilità Watermark "Light Neural" post-login**: Risolto posizionamento.

## [2.16.14] - 2026-05-28

- **Flusso di Modifica ed Edit UX (Dettaglio Valutazione)**.

## [2.16.13] - 2026-05-28

- **Salvataggio Dati Socio-Demografici nel Dettaglio Valutazione**: Risolto bug.

## [2.16.12] - 2026-05-28

- **Gestione Dati Socio-Demografici**: Risolto errore `TypeError`.

## [2.16.9] - 2026-05-28

- **Integrazione Dati SIS nell'Analisi IA (Gemini)**.

## [2.16.8] - 2026-05-28

- **Comparazione Multidimensionale**: Esclusa scala SIS dal confronto POS/SM.

## [2.16.7] - 2026-05-28

- **User Experience (UX) Sottoscale SIS**: Scroll reset al cambio tab.

## [2.16.6] - 2026-05-28

- **Stato di Validazione e Pulsante di Conferma per i Bisogni Eccezionali**.

## [2.16.5] - 2026-05-28

- **Bug Rendering Sottoscala C nel Wizard SIS**: Risolto.

## [2.16.4] - 2026-05-28

- **Esportazione PDF Premium per la Scala SIS**.

## [2.16.3] - 2026-05-28

- **Gestione e validazione Bisogni Eccezionali**: Fix inizializzazione.

## [2.16.2] - 2026-05-27

- **Bug visualizzazione SIS**: Fix titolo, legenda, layout.

## [2.16.1] - 2026-05-27

- **Bug calcolo direct scores risposte tridimensionali SIS**.

## [2.16.0] - 2026-05-27

- **Wizard Clinico Orchestratore SIS**.

## [2.15.2] - 2026-05-27

- **Gestione Globale Hotkeys via HardwareKeyboard**.

## [2.15.1] - 2026-05-27

- **Widget Personalizzati Premium per la Scala SIS**.

## [2.15.0] - 2026-05-27

- **Integrazione completa del protocollo SIS**.

## [2.14.3] - 2026-05-26

- **Razionalizzazione Testi Storico IA**.

## [2.14.2] - 2026-05-26

- **Miglioramento Usabilità Storico Report IA**.

## [2.14.1] - 2026-05-26

- Fix nullabilità `sesso`.

## [2.14.0] - 2026-05-26

- **Archiviazione Utenti e Filtri di Stato nell'Anagrafica**.

## [2.13.0] - 2026-05-26

- **Ridenominazione Note / Label delle Relazioni IA**.

## [2.12.0] - 2026-05-26

- **Storico Relazioni Multidimensionali e Iniezione Contesto**.

## [2.11.0] - 2026-05-26

- **Document Reader Clinico Virtuale (Fogli A4)**.

## [2.7.2] - 2026-05-23

- **Ottimizzazione Layout "Analisi Utente"**.
- **Evoluzione Data Visualization (Radar Chart)**.
- **Migrazione Modelli Gemini Deprecati**.

## [2.7.1] - 2026-05-23

- **Cancellazione Singolo Record Storico Valutazione**.

## [2.7.0] - 2026-05-23

- **Controllo degli Accessi Basato sui Ruoli (RBAC)**.

## [2.6.2] - 2026-05-22

- **Gestione Dinamica Validità delle Scale**.

## [2.6.1] - 2026-05-22

- **Tooltip Dettagliato Card KPI Dashboard**.

## [2.6.0] - 2026-05-22

- **Bonifica Semantica e Linguaggio Inclusivo**.

## [2.5.1] - 2026-05-22

- **Normalizzazione Scala San Martín**: Fix calcolo massimo teorico.

## [2.5.0] - 2026-05-22

- **Modalità Comparazione ("Compara")**.

## [2.4.1] - 2026-05-22

- **PDF - Rimozione Orari di Apertura, aggiornamento Logo**.

## [2.4.0] - 2026-05-22

- **Rilevamento Scala San Martín**: Fix accenti.

## [2.3.5] - 2026-05-22

- **Dashboard - Distribuzione Documentazione**: Fix percentuale.

## [2.3.4] - 2026-05-22

- **Analisi Utente**: Fix etichetta San Martín, grafici.

## [2.3.3] - 2026-05-22

- **Allineamento versione UI**.

## [2.3.2] - 2026-05-22

- **Build Flutter Web**: Fix errori tipizzazione.

## [2.3.1] - 2026-05-22

- **Dashboard Multidimensionale**: Fix rendering barre.
- **Docker**: Ottimizzazione build.

## [2.3.0] - 2026-05-22

- Modalità "Edit" dettaglio valutazione.
- Carta intestata PDF.

## [2.2.0] - Precedenti iterazioni

- Creazione frontend Flutter e backend FastAPI.
