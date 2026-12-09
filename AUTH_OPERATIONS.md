# Identità e autorizzazioni C2 — 4.0.4

Implementazione locale del 30 ottobre 2026, da verificare tramite i casi C2 in test.md. Nessuna distribuzione effettuata.

## Primo avvio e aggiornamenti

Su database vuoto configurare `INITIAL_ADMIN_PASSWORD` con una password casuale di almeno 12 caratteri e massimo 72 byte UTF-8. Compose passa la variabile al backend; senza valore valido l'avvio si interrompe, senza creare credenziali prevedibili. Il nome iniziale resta `admin`. Custodire la password fuori da Git e cambiarla al primo accesso. La variabile non resetta account di un database già popolato; dopo bootstrap può essere rimossa dalla configurazione dell'installazione conservata in sicurezza. Non modificata la `.env` locale durante i fix.

Da Autify Evo 5.7.2 la credenziale amministrativa predefinita delle vecchie versioni viene rifiutata al login e al cambio password. Per recuperare quell’account, impostare `LEGACY_ADMIN_RESET_PASSWORD` tramite il canale dei segreti, avviare il backend e cambiare la password temporanea al primo accesso. Rimuovere quindi la variabile. Il recupero ruota anche la versione delle sessioni. Per un archivio con il solo amministratore legacy, questa configurazione è necessaria prima del ripristino. Gli altri account conservano hash e ruoli. Per il rilascio, consultare [AUDIT_FIXES.md](AUDIT_FIXES.md).

## Cambio password e sessioni

Il login restituisce il token e `must_change_password`. Se il flag è attivo, il server rifiuta tutte le altre API protette con 403 e codice `password_change_required`; la sola eccezione è `POST /api/admin/auth/change-password`. Login e health restano pubblici. Il frontend torna al login anche al refresh o quando riceve tale codice; il controllo del localStorage non è un controllo di sicurezza.

Il cambio personale accetta soltanto `current_password`, `new_password`, `confirm_password`, con token dell'interessato. La nuova password deve essere diversa, almeno 12 caratteri, massimo 72 byte, confermata e non composta da soli spazi. La scrittura confronta hash e versione sessione correnti per evitare sovrascritture concorrenti; al successo revoca tutte le sessioni e richiede un nuovo login. Non viene emesso un token sostitutivo. In caso di risposta persa dopo il salvataggio, ripetere il login con la nuova password; non dedurre che il salvataggio sia fallito dal solo errore di rete.

I token richiedono `sub`, `exp`, `iat` e `token_version`. I nuovi JWT includono anche `account_id`, verificato sul documento dell’operatore. I nuovi account ricevono una versione di sessione casuale per impedire che il riuso dello username riattivi un token precedente. Ruolo e abilitazione IA sono letti dall’account corrente nel database.

Il cambio personale funziona anche con licenza scaduta e in manutenzione C1; in manutenzione viene serializzato come le altre richieste consentite. Gli account ripristinati con cambio obbligatorio devono completarlo prima di poter usare nuovamente le API backup. La policy precedente di lunghezza per creazione/reset amministrativo di altri account resta invariata: la soglia nuova riguarda bootstrap e cambio personale, non una migrazione forzata di tutte le password.

## Matrice sintetica delle autorizzazioni

| Funzione | Admin | Viewer |
|---|---|---|
| Cambio password personale | Consentito con password corrente | Consentito con password corrente |
| Gestione utenze/impostazioni | Consentita dopo eventuale cambio obbligatorio | Vietata |
| GET settings/ai | Configurazione amministrativa mascherata | 403 |
| GET ai/capabilities | Metadati minimi | Metadati minimi e can_analyze, senza prompt/URL/header/hint chiavi |
| Generazione IA | Richiede flag IA personale | Richiede flag personale e globale, nessun override prompt |
| Lettura job/notifiche | Propri | Propri, anche senza permesso di nuova generazione |
| POST notifica/read e read-all | Solo proprie | Solo proprie |
| Scritture dati educativi | Regole esistenti | Vietate, salvo eccezioni esplicite preesistenti |

Il frontend viewer usa capabilities e omette system_prompt dalle richieste. Il server usa il prompt configurato e rifiuta override viewer anche vuoti. GET settings per viewer non espone gemini_prompt. Job e notifiche sono filtrati per identità dell’operatore. I record legacy ancora legati allo username vengono attribuiti all’identità uscente quando quell’account viene eliminato.

Aggiornare frontend e backend insieme: il vecchio client tenta il cambio con PUT users e invia il prompt viewer, entrambi incompatibili con il nuovo percorso obbligatorio. Pianificare verifica completa e rilascio congiunto; nessuna garanzia end-to-end finché i casi in test.md non sono eseguiti.
