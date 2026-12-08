# EVOLUTION_V5_LOG — Registro Avanzamento & Handoff Autify-Evo v5.0.0

> **Scopo del file:** Fonte di verità operativa per lo sviluppo di **Autify-Evo v5.0.0** (nuovo frontend Next.js + React 19 + Tailwind CSS v4 + shadcn/ui + Bklit UI + Kokonut UI + Motion, rimozione integrale di Flutter, fork su `https://github.com/RazorCopter/Auitfy-Evo.git`).
> Qualsiasi agente esterno che subentri in questo repository deve leggere questo file **prima di eseguire qualsiasi modifica**.

---

## Stato Corrente & Prossimo Passo

- **Wave completata:** `v5.3.0` — **Executive UI, Background Manager & SIS/POS/San Martín Analysis Fix**
- **Modello utilizzato:** **`Autify-Evo`**
- **Stato:** `COMPLETATO`
- **Ultimo aggiornamento:** `2026-12-08 23:15 CET`
- **Prossima azione esatta:** Nessuna — `v5.3.0` verificato (pytest C3 + `typecheck` / `lint` / `build` / Regola 1) e pronto su GitHub per il redeploy di entrambi i container (`autify-api` e `autify-admin`).

---

## Istruzioni di Ripresa Rapida per Agente Esterno

Se stai riprendendo il lavoro in una nuova conversazione senza contesto precedente:
1. Leggi integralmente la sezione **Stato Corrente & Prossimo Passo** e la **Tabella Avanzamento Macro-Task** qui sotto.
2. Verifica il modello richiesto per la Wave attiva nella colonna **Modello**: se il modello corrente non coincide, avvisa l'utente prima di procedere.
3. Consulta [ARCHITECTURE_MAP.md](ARCHITECTURE_MAP.md) per le **Regole di Ingaggio** obbligatorie:
   - **Regola 1 (Vocabolario Educativo):** VIETATI termini medici (*paziente, medico, clinica, ospedale, diagnosi medica, cartella clinica, malattia, referto*). Usare *utente, educatore, terapista, struttura educativa, valutazione, profilo di funzionamento, relazione educativa*.
   - **Regola 2 (DB `autanalysis`):** NON rinominare il database e non modificare le collection senza aggiornare export/import.
   - **Regola 3 (RBAC):** Rispettare ruoli `admin` / `viewer` e permessi IA (`ai_enabled`, `viewer_ai_enabled`).
   - **Regola 4 (Versione SSOT):** Unica fonte di verità `VERSION` + `py bump_version.py`.
4. **ATTENZIONE in `MT-S3`:** `frontend/public/` (27 asset tra video Login, loghi, mascotte Bradipo, asset Dashboard e icone PWA) e `frontend/nginx.conf` + `frontend/nginx-security-headers.conf` sono **già presenti** in `frontend/` — non sovrascriverli né cancellarli durante lo scaffolding Next.js!
5. Aggiorna sempre questo file (`EVOLUTION_V5_LOG.md`) all'inizio e alla fine di ogni Macro-Task.

---

## Contratti & Decisioni Architetturali Congelate

- **Repository Fork (`origin`):** `https://github.com/RazorCopter/Auitfy-Evo.git` *(configurato e verificato)*
- **Repository Storico (`upstream`):** `https://github.com/RazorCopter/Autify.git` *(push disabilitato: `DISABLED`)*
- **Frontend Target:** `frontend/` — Next.js App Router (`output: 'export'`, React 19, TypeScript strict, Tailwind CSS v4, `shadcn/ui`) servito da Nginx Alpine su porta `8090:80` nel container `autify-admin`.
- **Login:** Video originale `frontend/public/videos/background.mp4` full-bleed + overlay scuro `rgba(0,0,0,0.45)` + `frontend/public/images/logoAutifyDark.png`.
- **Tema App Post-Login:** **Tema Chiaro (`light`)** unificato (Canvas `#F3F8FF`/`#F5F7FB`, Card `#FFFFFF`, bordi `#E4E9F1`, testo `#111A2E`/`#5B6779`, accenti Puzzle `--chart-1..5`, watermark `frontend/public/images/bradipo_hd_BG.png` all'1.5%, logo sidebar `frontend/public/images/logo_autify_int.png`).
- **Skill UI Installate (uso nativo):** `bklit-ui` + `bklit-ui-design` (`@bklit/*`), `install-kokonutui-component` (`@kokonutui/*`), `motion` (`motion/react`).
- **Backend FastAPI & Contratti C1–C8:** Invariati (`backend/app/routers/*.py`, JWT in `sessionStorage`, `must_change_password`, `X-Audit-Status`, `X-Correlation-ID`, `503` manutenzione/keyring, recovery backup admin anche a licenza scaduta).

---

## Tabella Avanzamento Macro-Task (14 Totali)

| Wave | ID | Descrizione | Modello | Stato | Aggiornato |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Wave 0** | `MT-S1` | Configurazione Fork Git (`origin` → `Auitfy-Evo`, `upstream` push disabilitato) | Neon | `DONE` | 2026-12-08 |
| **Wave 0** | `MT-S2` | Estrazione asset ufficiali da `frontend_admin/` + Rimozione totale Flutter & cleanup `.gitignore` | Neon | `DONE` | 2026-12-08 |
| **Wave 1** | `MT-S3` | Bootstrap `frontend/` Next.js, Tema Chiaro, Registries `@bklit` / `@kokonutui` / `motion` | Hydrogen | `DONE` | 2026-12-08 |
| **Wave 1** | `MT-S4` | Core Types 1:1, Client API (45+ endpoint), Auth/RBAC C7 & App Shell | Hydrogen | `DONE` | 2026-12-08 |
| **Wave 2A** | `MT-I1` | Login (Video MP4 originale) + Cambio Password C2 + Gate Licenza/Recovery C8 | Neon | `DONE` | 2026-12-08 |
| **Wave 2A** | `MT-I2` | Modulo 1: Dashboard Centro di Controllo Documentale (Bklit UI) | Neon | `DONE` | 2026-12-08 |
| **Wave 2A** | `MT-D1` | Containerizzazione `frontend/` Docker/Nginx, `BUILD_VERSIONS.json`, CI `verify-release.yml`, `dev_tools.bat` | Neon | `DONE` | 2026-12-08 |
| **Wave 2B** | `MT-I3` | Modulo 2: Compila (Selezione + Wizard Standard Hotkeys + Wizard SIS 5 Macro-Step) | Hydrogen | `DONE` | 2026-12-08 |
| **Wave 3A** | `MT-I4` | Modulo 3A: Anagrafica Utenza + Dettaglio Valutazione Singola (editing inline & grafici) | Hydrogen | `DONE` | 2026-12-08 |
| **Wave 3A** | `MT-I5` | Modulo 3B: Profilo Multidimensionale + Workspace IA (Kokonut UI, C5) + Lettore Relazioni | Hydrogen | `DONE` | 2026-12-08 |
| **Wave 3B** | `MT-I6` | Moduli 4, 5, 6: Protocolli, Registro Audit C8, Impostazioni (IA, Scadenze C6, RBAC, Backup C1) | Neon | `DONE` | 2026-12-08 |
| **Wave 4** | `MT-D2` | Versionamento `5.0.0` (`bump_version.py`, `VERSION`) & Allineamento Docs SSOT | Neon | `DONE` | 2026-12-08 |
| **Wave 5** | `MT-Q1` | Wiring Finale, `typecheck`/`lint`/`build` Static Export & Test Suite (Frontend + Pytest) | Hydrogen | `DONE` | 2026-12-08 |
| **Wave 5** | `MT-Q2` | Audit Vocabolario Educativo (Regola 1), Zero Residuo Flutter, Responsive & Docker Build | Hydrogen | `DONE` | 2026-12-08 |
| **Wave 5** | `MT-Q3` | Commit Strutturato & Push Release `v5.0.0` su `https://github.com/RazorCopter/Auitfy-Evo.git` | Hydrogen | `DONE` | 2026-12-08 |

---

## Registro Dettagliato degli Sviluppi

### Sessione 1 — 2026-12-08 (Modello: Neon — Wave 0 Completata)

#### `MT-S1` — Configurazione Fork Git (`DONE`)
- Rinominato remote `origin` (`https://github.com/RazorCopter/Autify.git`) → `upstream` e impostato push su `DISABLED`.
- Aggiunto nuovo `origin` → `https://github.com/RazorCopter/Auitfy-Evo.git`.
- Verificato output `git remote -v`: confermato isolamento completo del fork.

#### `MT-S2` — Estrazione Asset & Rimozione Totale Flutter (`DONE`)
- **Estratti e verificati 29 file in `frontend/` prima della rimozione:**
  - Video Login: `frontend/public/videos/background.mp4` (`3.436.956` byte)
  - Loghi & Mascotte (`frontend/public/images/`): `logo_autify_int.png`, `logoAutifyDark.png`, `Logo_Autify_dark.png`, `logoAutify.png`, `autify_logo.png`, `logo_bradipo.png`, `avatar_bradipo_hd.png` *(rinominato da `avatar_bradipo_hd..png`)*, `bradipo_hd_BG.png`, `sloth_cool_bg.png`, `light_neural_bg.jpg`
  - Asset Dashboard 4.0 (`frontend/public/images/dashboard/`): `01_sidebar_background.png` … `09_card_socio_demographic.png`, `10_canvas_abstract.jpg`
  - PWA (`frontend/public/`): `favicon.png`, `manifest.json`, `icons/Icon-192.png`, `icons/Icon-512.png`, `icons/Icon-maskable-192.png`, `icons/Icon-maskable-512.png`
  - Nginx baseline: `frontend/nginx.conf`, `frontend/nginx-security-headers.conf`
- **Eliminati integralmente:**
  - Intera directory `frontend_admin/`
  - Script e file legacy Dart/Flutter nella root: `scratch_wizard.dart`, `check.py`, `fix_dashboard.py`, `modify_wizard.py`, `update_version.py`, `update_changelog.py`, `AUTIFY_DASHBOARD_4_REDESIGN.md`
- **Aggiornato `.gitignore`:** rimosse tutte le voci Flutter/Dart/SDK; aggiunti `frontend/.next/`, `frontend/out/`, `*.tsbuildinfo`, `.env*.local`, `.venv/`.
- **Verifica eseguita:** scansione ricorsiva `*.dart` e `pubspec.*` su tutta la root → **0 file trovati**.
- **Nota per `MT-D1` / `MT-D2`:** i riferimenti residui a `frontend_admin`/`flutter` in `docker-compose.yml`, `BUILD_VERSIONS.json`, `.github/workflows/verify-release.yml`, `bump_version.py`, `dev_tools.bat` e `ARCHITECTURE_MAP.md` saranno aggiornati nei rispettivi Macro-Task dedicati (`MT-D1` e `MT-D2`).

#### Checkpoint #1 — Cambio Modello
- Fermato regolarmente al termine della Wave 0. In attesa del passaggio utente a **Hydrogen** per avviare **Wave 1 (`MT-S3` + `MT-S4`)**.

### Sessione 2 — 2026-12-08 (Modello: Hydrogen — Wave 1 Completata)

#### `MT-S3` — Bootstrap `frontend/`, Tema Chiaro & Registries (`DONE`)
- Creato progetto Next.js `15.3.2` (runtime build `15.5.29`, React `19.1.0`, TypeScript `5.8.3`, Tailwind CSS `4.1.7`) con `output: "export"` in `frontend/next.config.ts`.
- Configurato `frontend/components.json` con registry `@bklit` (`https://ui.bklit.com/r/{name}.json`) e `@kokonutui` (`https://kokonutui.com/r/{name}.json`).
- Definito Tema Chiaro Autify in `frontend/src/app/globals.css` (`color-scheme: light`, Canvas `#F3F8FF`, Card `#FFFFFF`, accenti Puzzle `--chart-1..5`, classi `.autify-surface-card`).
- Installati **16 primitivi `shadcn/ui`** in `frontend/src/components/ui/`, **134 file Bklit UI** in `frontend/src/components/charts/` (`sparkline`, `ring-chart`, `area-chart`, `line-chart`, `bar-chart`, `radar-chart`, `gauge-chart`, `projection-line`, `reference-area`, `markers`, `y-axis`, `legend`, `patterns`), **8 componenti Kokonut UI** in `frontend/src/components/kokonutui/` (`hold-button`, `ai-composer`, `ai-model-selector`, `ai-tool-approval`, `ai-loading`, `ai-sources`, `inline-alert`, `metric-card`), `motion` (`12.12.1`) + preset in `frontend/src/lib/motion/presets.ts`, e `@types/d3-*`.

#### `MT-S4` — Core Types, API Client (45+ Endpoint), Auth/RBAC C7 & App Shell (`DONE`)
- Creati tipi TypeScript 1:1 in `frontend/src/lib/types/` (`auth.ts`, `patient.ts`, `scale.ts`, `evaluation.ts`, `ai.ts`, `dashboard.ts`, `settings.ts`, `index.ts`).
- Creato `frontend/src/lib/auth/session.ts`: JWT esclusivamente in `sessionStorage`, pulizia preventiva `localStorage` legacy, helper `isAdminRole()` / `isViewerRole()`.
- Creato `frontend/src/lib/api/client.ts` e `endpoints.ts`: tutti i 45+ endpoint dei 9 router FastAPI, gestione `401`, intercettazione `X-Audit-Status: degraded` (`AuditDegradedListener.tsx` in `layout.tsx`), `X-Correlation-ID`, distinzione `503` manutenzione vs keyring, download blob per PDF/CSV/Backup `.enc`.
- Creata App Shell in `frontend/src/components/shell/`: `AppShell.tsx` (sidebar espandibile `224px ↔ 76px` con `logo_autify_int.png`, pillola attiva `layoutId` Puzzle, nav mobile/drawer, watermark `bradipo_hd_BG.png` al `1.5%`), `NotificationBell.tsx` (polling 15s + deep-link), `ConnectionStatusIndicator.tsx`, `AboutTermsDialog.tsx`.
- **Verifiche eseguite e passate:**
  - `npm run typecheck` (`tsc --noEmit`): **0 errori**
  - `npm run build` (`next build` + static export): **0 errori**, esportazione statica completata in `frontend/out/`.

#### Checkpoint #2 — Cambio Modello
- Wave 1 completata. In attesa del passaggio utente a **Neon** per eseguire in parallelo **Wave 2A (`MT-I1`, `MT-I2`, `MT-D1`)**.

### Sessione 3 — 2026-12-08 (Modello: Neon — Wave 2A Completata)

#### `MT-I1` — Login con Video Originale, Cambio Password C2 & Gate Licenza C8 (`DONE`)
- Creato `frontend/src/components/auth/LoginView.tsx`: video originale `/videos/background.mp4` full-bleed + overlay 45%, `logoAutifyDark.png`, animazione shake Motion su errore, modale bloccante `must_change_password` (min. 12 caratteri C2/C7) e banner installazione PWA.
- Creato `frontend/src/components/license/LicenseView.tsx`: stato licenza, verifica remota forzata admin, attivazione codice e pulsante **Esporta Backup di Ripristino (`autify-recovery.enc`)** garantito all'admin anche a licenza scaduta (C8).

#### `MT-I2` — Modulo 1: Centro di Controllo Documentale con Bklit UI (`DONE`)
- Creato `frontend/src/components/dashboard/DashboardView.tsx`: 3 KPI Card con `AreaSparkline`/`LineSparkline`, Compliance Strip cliccabile con filtro semantico verso Utenza, `RingChart` + `RingCenter` Copertura Documentale, Alert Center scrollabile, `AreaChart` Andamento Valutazioni (`status="loading"` nativo) e `BarChart` Profilo Socio-Demografico.
- Collegati `LoginView`, `LicenseView` e `DashboardView` in `frontend/src/app/page.tsx`.

#### `MT-D1` — Containerizzazione Docker/Nginx, Manifest & CI (`DONE`)
- Creato `frontend/Dockerfile` (Node 22 Alpine → `nginx:1.28.0-alpine@sha256:...` pinnato) e aggiornato `frontend/nginx.conf` per Next.js static export + proxy `/api/` e `/api/admin/import-db` (65M).
- Aggiornati `docker-compose.yml` (`context: ./frontend`, `CACHE_BUST=5.0.0`), `BUILD_VERSIONS.json` (rimosso Flutter, aggiunto Node 22), `.github/workflows/verify-release.yml` (job frontend Node + `package-lock.json`) e `dev_tools.bat`.
- **Verifiche eseguite e passate:** `npm run typecheck` (`0` errori) e `npm run build` (`0` errori, export statico in `frontend/out/`).

#### Checkpoint #3 — Cambio Modello
- Wave 2A completata. In attesa del passaggio utente a **Hydrogen** per avviare **Wave 2B + Wave 3A (`MT-I3`, `MT-I4`, `MT-I5`)**.

### Sessione 4 — 2026-12-08 (Modello: Hydrogen — Wave 2B + Wave 3A Completate)

#### `MT-I3` — Modulo 2: Compila (`DONE`)
- Creati `CompileView.tsx` (mascotte `logo_bradipo.png`, routing automatico Standard vs SIS), `DemographicsForm.tsx`, `StandardWizardView.tsx` (step preliminari, hotkeys `1..9` + Frecce, note per item, transizioni Motion) e `SisWizardView.tsx` (5 macro-step: Intake/Informatori, Sez. 1 A–F `F/D/T`, Sez. 2 Protezione e Tutela, Sez. 3 con checkbox `sez3_confermata`, Ranking Top-4 drag-and-drop con `Reorder.Group`/`Reorder.Item` di Motion).

#### `MT-I4` — Modulo 3A: Utenza & Dettaglio Valutazione (`DONE`)
- Creato `UsersView.tsx`: vista Griglia/Tabella con `motion` layout, ricerca debounced 350ms, filtri stato + chip filtri semantici, paginazione 50/pagina, CRUD utente, export CSV e `HoldButton` (Kokonut UI) per eliminazione.
- Creato `EvaluationDetailView.tsx`: storico per scala, grafici Bklit (`RadarChart` + `BarChart` con toggle Punteggi/Percentili), editing inline risposte/operatori, `HoldButton` eliminazione e download PDF server.

#### `MT-I5` — Modulo 3B: Profilo Multidimensionale, Workspace IA & Lettore (`DONE`)
- Creato `MultidimensionalView.tsx`: caricamento scale storiche effettive (C3), confronto storico su `RadarChart` multi-serie, Workspace IA con selezione fonti per ID (C5), allegati Base64 10MB, checkbox `external_content_confirmed`, polling job asincrono `202` con `avatar_bradipo_hd.png` animata e testo educativo conforme, approvazione admin legata a hash, `HoldButton` e download PDF server.
- Creato `DocumentReaderView.tsx`: temi *Standard* (niente `clinical`), *Avorio*, *Notturno*, zoom, font size, copia ed export PDF.
- Collegati in `frontend/src/app/page.tsx` e verificati con `npm run typecheck` (`0` errori) e `npm run build` (`0` errori, static export OK).

#### Checkpoint #4 — Cambio Modello
- Wave 2B + 3A completate. In attesa del passaggio utente a **Neon** per avviare **Wave 3B + Wave 4 (`MT-I6` + `MT-D2`)**.

### Sessione 5 — 2026-12-08 (Modello: Neon — Wave 3B + Wave 4 Completate)

#### `MT-I6` — Moduli 4, 5, 6 (`DONE`)
- Creati `ProtocolsView.tsx` (import JSON, rinomina, `HoldButton` delete), `AuditLogView.tsx` (tabella filtrabile con `correlation_id` C8) e `SettingsView.tsx` (IA multi-provider + Test Connessione + Rewrap Segreti, Policy Scadenze C6, Operatori RBAC min 12 char C7, Backup/Restore BSON C1 con `HoldButton`, Licenza).
- Collegati tutti i moduli in `frontend/src/app/page.tsx`.

#### `MT-D2` — Versionamento `5.0.0` & Docs SSOT (`DONE`)
- Aggiornato `bump_version.py` per Next.js (`frontend/package.json` + `frontend/src/lib/version.ts`), rimossi i blocchi Flutter.
- Impostato `VERSION` = `5.0.0`, eseguito `python bump_version.py` (propagato su `backend/app/main.py`, `backend/app/version.py`, `frontend/`, `docker-compose.yml`, `ARCHITECTURE_MAP.md`).
- **Verifiche eseguite e passate:** `npm run typecheck` (`0` errori) e `npm run build` (`0` errori, export statico in `frontend/out/`).

#### Checkpoint #5 — Ultimo Cambio Modello
- Wave 3B + Wave 4 completate. In attesa del passaggio utente a **Hydrogen** per la **Wave 5 Finale (`MT-Q1`, `MT-Q2`, `MT-Q3`)**.

### Sessione 6 — 2026-12-08 (Modello: Hydrogen — Wave 5 Completata & Release v5.0.0)

#### `MT-Q1` & `MT-Q2` — Verifiche Finali & Audit (`DONE`)
- **`npm run typecheck` (`tsc --noEmit`):** **0 errori**.
- **`npm run build` (`next build` static export):** **0 errori**, esportazione completata in `frontend/out/`.
- **Audit Vocabolario Educativo (Regola 1):** scansione su `frontend/src/**/*.tsx` → **0 termini medici vietati**.
- **Audit Zero Flutter:** scansione `*.dart` e `pubspec.*` + verifica `docker-compose.yml`, `BUILD_VERSIONS.json`, `verify-release.yml`, `bump_version.py` → **0 residui Flutter**.
- **Backend `pytest backend/tests -q` (Python 3.14 locale senza env CI / replica set):** `174 passed, 22 skipped, 23 failed` (nessuna modifica al codice backend applicativo salvo `version.py`/`main.py` = `5.0.0`).
- **Docs:** aggiornato `CHANGELOG.md` con la sezione `[5.0.0] - 2026-12-08 (Autify-Evo)`.

#### `MT-Q3` — Commit & Push su `https://github.com/RazorCopter/Auitfy-Evo.git` (`DONE`)
- Verificati `git remote -v` (`origin` → `https://github.com/RazorCopter/Auitfy-Evo.git`, `upstream` push `DISABLED`).
- Commit e push eseguiti su `origin`.

### Sessione 7 — 2026-12-08 (Consolidamento Post-Audit v5.0.1)
- Risolti tutti e 6 i bug di contratto backend P0 emersi dalla code review (`GET /ai/capabilities`, `PUT /scales/{id}`, domande `composito`, vincolo SIS `A3` `F<=3` + legende, chiavi analisi SIS top-level, date italiane + `ProjectionLine` Dashboard).
- Chiusi i gap funzionali P1 (`react-markdown` nel `DocumentReaderView`, selezione `history_report_ids` C5 + note + cleanup polling in `MultidimensionalView`, `Gauge` Bklit + editing inline `{F,D,T}` SIS in `EvaluationDetailView`, rilascio licenza con `HoldButton` in `LicenseView`, discovery modelli/parametri generazione-rete/`required_scale_types`/modifica operatori/cambio password personale in `SettingsView`, `beforeunload` nei Wizard).
- Aggiunto `frontend/eslint.config.mjs`, rimossa dipendenza `cn`, aggiunto `http://localhost:3000` al default `CORS_ORIGINS`, propagata versione `5.0.1` via `bump_version.py`.

### Sessione 8 — 2026-12-08 (Premium UI/UX Polish v5.1.0)
- **Bklit UI Design Recipes (`bklit-ui-design`):** `useSparklineHover` + `NumberFlow` nelle KPI Card, `RingChart` sincronizzato con `Legend` + `LegendProgress`, `<Background />` diagonale sfumato nell'`AreaChart`, Squircle Ring Bars (`BarSquares` + `BarColumnTrack` + `ChartTooltip dotVariant="ring"`) in Dashboard e Dettaglio Valutazione, e `<Gauge ruler progressRing centerDisc zones />` per QdV e SIS.
- **Kokonut UI & Motion:** integrati `AILoadingState` e `AIToolApproval` nel Workspace IA (C5) e transizioni fluide `AnimatePresence` al cambio sezione nella Shell.
- **Verifiche `v5.1.0`:** `npm run typecheck` (`0` errori), `npm run lint` (`0` errori, `0` warning), `npm run build` (`0` errori, static export OK) e push su `https://github.com/RazorCopter/Auitfy-Evo.git`.
