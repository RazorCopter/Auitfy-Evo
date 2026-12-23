"use client";

import { todayInRome } from "@/lib/evaluation-date";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Keyboard,
  MessageSquarePlus,
  RotateCcw,
  Save,
  UserCheck,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { Answer, OperatorSummary, Patient, Scale, ScaleQuestion } from "@/lib/types";
import { AUTIFY_SPRING } from "@/lib/motion/presets";
import {
  DemographicsForm,
  type DemographicsData,
} from "@/components/evaluations/DemographicsForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface StdDraftSnapshot {
  draftId?: string | null;
  updatedAtIso?: string;
  updatedAtMs: number;
  compileDate?: string;
  operatorName?: string;
  intervieweeName?: string;
  demographics?: DemographicsData;
  phase?: "preliminary" | "demographics" | "questions";
  currentIndex?: number;
  answers?: Record<string, number>;
  compositeChecks?: Record<string, boolean[]>;
  notes?: Record<string, string>;
}

function formatDraftDateTime(isoOrMs: string | number | undefined): string {
  const d =
    typeof isoOrMs === "number" && isoOrMs > 0
      ? new Date(isoOrMs)
      : typeof isoOrMs === "string" && isoOrMs
        ? new Date(isoOrMs)
        : new Date();
  if (Number.isNaN(d.getTime())) return "data recente";
  return d
    .toLocaleString("it-IT", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    .replace(",", "");
}

interface FlatQuestion {
  sectionTitle: string;
  question: ScaleQuestion;
  key: string;
}

interface StandardWizardViewProps {
  patient: Patient;
  scaleId: string;
  defaultOperator?: string;
  loggedOperator?: string;
  autoResumeDraft?: boolean;
  onCancel: () => void;
  onCompleted: () => void;
}

export function StandardWizardView({
  patient,
  scaleId,
  defaultOperator = "",
  loggedOperator = "",
  autoResumeDraft = false,
  onCancel,
  onCompleted,
}: StandardWizardViewProps) {
  const [scale, setScale] = useState<Scale | null>(null);
  const [operators, setOperators] = useState<OperatorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Preliminary & Demographics
  const [phase, setPhase] = useState<"preliminary" | "demographics" | "questions">(
    "preliminary"
  );
  const [compileDate, setCompileDate] = useState(todayInRome);
  const [operatorName, setOperatorName] = useState(
    patient.operatore_referente || defaultOperator || loggedOperator
  );
  const [intervieweeName, setIntervieweeName] = useState("");
  const [demographics, setDemographics] = useState<DemographicsData>({});

  // Questions state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [compositeChecks, setCompositeChecks] = useState<Record<string, boolean[]>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [noteOpen, setNoteOpen] = useState(false);

  // Draft state (localStorage + Server)
  const draftKey = `autify_std_draft_${patient.id}_${scaleId}`;
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [draftRestored, setDraftRestored] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<StdDraftSnapshot | null>(null);
  const hydratedRef = useRef(false);

  const prefersReduced = useReducedMotion();

  // Guardia anti-uscita accidentale durante la compilazione
  useEffect(() => {
    if (phase !== "questions" || Object.keys(answers).length === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [phase, answers]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const s = await autifyApi.getClientScale(scaleId);
        if (active) setScale(s);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Impossibile caricare la scala selezionata."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    autifyApi.getOperators().then((list) => {
      if (active) setOperators(list);
    }).catch(() => {});
    return () => {
      active = false;
    };
  }, [scaleId]);

  const isSanMartin = useMemo(() => {
    const idNorm = scaleId.toLowerCase();
    const nameNorm = (scale?.nome ?? "").toLowerCase();
    return (
      idNorm.includes("martin") ||
      idNorm.includes("san") ||
      nameNorm.includes("martin")
    );
  }, [scaleId, scale?.nome]);

  const flatQuestions = useMemo<FlatQuestion[]>(() => {
    if (!scale) return [];
    const list: FlatQuestion[] = [];
    for (const sec of scale.sezioni) {
      for (const q of sec.domande) {
        list.push({
          sectionTitle: sec.titolo_sezione,
          question: q,
          key: q.codice || q.id_domanda,
        });
      }
    }
    return list;
  }, [scale]);

  const currentItem = flatQuestions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progressPct =
    flatQuestions.length > 0
      ? Math.round((answeredCount / flatQuestions.length) * 100)
      : 0;

  const applyDraftSnapshot = useCallback(
    (chosen: StdDraftSnapshot) => {
      if (chosen.compileDate) setCompileDate(chosen.compileDate);
      if (chosen.operatorName) setOperatorName(chosen.operatorName);
      if (chosen.intervieweeName !== undefined) setIntervieweeName(chosen.intervieweeName);
      if (chosen.demographics) setDemographics(chosen.demographics);
      if (chosen.answers) setAnswers(chosen.answers);
      if (chosen.compositeChecks) setCompositeChecks(chosen.compositeChecks);
      if (chosen.notes) setNotes(chosen.notes);
      if (chosen.phase) setPhase(chosen.phase);
      if (typeof chosen.currentIndex === "number" && flatQuestions.length > 0) {
        setCurrentIndex(Math.max(0, Math.min(flatQuestions.length - 1, chosen.currentIndex)));
      }
      setDraftStatus("saved");
      setDraftRestored(true);
    },
    [flatQuestions.length]
  );

  // Ripristino bozza (Server + localStorage, scegliendo la più recente) al caricamento scala
  useEffect(() => {
    if (!scale || hydratedRef.current) return;
    hydratedRef.current = true;
    let active = true;

    const restore = async () => {
      let localSnap: StdDraftSnapshot | null = null;
      try {
        const raw = window.localStorage.getItem(draftKey);
        if (raw) {
          const parsed = JSON.parse(raw) as StdDraftSnapshot & { updated_at?: string };
          localSnap = {
            ...parsed,
            updatedAtIso: parsed.updated_at,
            updatedAtMs: parsed.updated_at ? Date.parse(parsed.updated_at) || 0 : 0,
          };
        }
      } catch {
        // ignore corrupted local draft
      }

      let serverSnap: StdDraftSnapshot | null = null;
      try {
        const list = await autifyApi.getEvaluationDrafts({
          id_paziente: patient.id,
          id_scala: scaleId,
        });
        const srv = list[0];
        if (srv && active) {
          setDraftId(srv.id);
          const p = (srv.payload ?? {}) as Record<string, unknown>;
          serverSnap = {
            draftId: srv.id,
            updatedAtIso: srv.updated_at,
            updatedAtMs: Date.parse(srv.updated_at) || 0,
            compileDate: srv.data_compilazione ?? undefined,
            operatorName: srv.nome_operatore || undefined,
            intervieweeName: srv.nome_intervistato ?? undefined,
            demographics: (srv.demographics as DemographicsData | null) ?? undefined,
            phase:
              p.phase === "preliminary" || p.phase === "demographics" || p.phase === "questions"
                ? p.phase
                : undefined,
            currentIndex: typeof p.currentIndex === "number" ? p.currentIndex : undefined,
            answers: (p.answers as Record<string, number> | undefined) ?? undefined,
            compositeChecks:
              (p.compositeChecks as Record<string, boolean[]> | undefined) ?? undefined,
            notes: (p.notes as Record<string, string> | undefined) ?? undefined,
          };
        }
      } catch {
        // fallback silently to localStorage if offline
      }

      if (!active) return;
      const chosen =
        serverSnap && (!localSnap || serverSnap.updatedAtMs >= localSnap.updatedAtMs)
          ? serverSnap
          : localSnap;

      if (!chosen) return;
      const hasData =
        (chosen.answers && Object.keys(chosen.answers).length > 0) ||
        (chosen.notes && Object.keys(chosen.notes).length > 0) ||
        (chosen.phase && chosen.phase !== "preliminary");
      if (!hasData) return;

      if (autoResumeDraft) {
        applyDraftSnapshot(chosen);
        toast.info("Bozza precedente ripristinata automaticamente.");
      } else {
        setPendingDraft(chosen);
      }
    };

    restore();
    return () => {
      active = false;
    };
  }, [scale, draftKey, patient.id, scaleId, autoResumeDraft, applyDraftSnapshot]);

  const buildDraftPayload = useCallback(
    () => ({
      id_paziente: patient.id,
      id_scala: scaleId,
      scale_kind: "standard" as const,
      data_compilazione: compileDate,
      nome_operatore: operatorName.trim(),
      nome_intervistato: intervieweeName.trim() || null,
      demographics: isSanMartin ? demographics : null,
      payload: {
        phase,
        currentIndex,
        answers,
        compositeChecks,
        notes,
      },
      answered_count: Object.keys(answers).length,
      total_count: flatQuestions.length,
    }),
    [
      patient.id,
      scaleId,
      compileDate,
      operatorName,
      intervieweeName,
      isSanMartin,
      demographics,
      phase,
      currentIndex,
      answers,
      compositeChecks,
      notes,
      flatQuestions.length,
    ]
  );

  // Salvataggio automatico locale + debounced sul server
  useEffect(() => {
    if (!scale || pendingDraft) return;
    const hasProgress =
      Object.keys(answers).length > 0 ||
      Object.keys(notes).length > 0 ||
      phase !== "preliminary";
    if (!hasProgress) return;

    const nowIso = new Date().toISOString();
    try {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({
          updated_at: nowIso,
          compileDate,
          operatorName,
          intervieweeName,
          demographics,
          phase,
          currentIndex,
          answers,
          compositeChecks,
          notes,
        })
      );
    } catch {
      // ignore quota errors
    }

    const timer = window.setTimeout(async () => {
      setDraftStatus("saving");
      try {
        const res = await autifyApi.saveEvaluationDraft(buildDraftPayload());
        setDraftId(res.id);
        setDraftStatus("saved");
      } catch {
        setDraftStatus("error");
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [
    scale,
    draftKey,
    compileDate,
    operatorName,
    intervieweeName,
    demographics,
    phase,
    currentIndex,
    answers,
    compositeChecks,
    notes,
    pendingDraft,
    buildDraftPayload,
  ]);

  const handleAcceptPendingDraft = () => {
    if (!pendingDraft) return;
    applyDraftSnapshot(pendingDraft);
    setPendingDraft(null);
    toast.info("Compilazione ripresa dal punto salvato.");
  };

  const handleDiscardPendingDraft = async () => {
    const targetDraftId = pendingDraft?.draftId ?? draftId;
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    if (targetDraftId) {
      try {
        await autifyApi.deleteEvaluationDraft(targetDraftId);
      } catch {
        // ignore if already deleted
      }
    }
    setDraftId(null);
    setDraftStatus("idle");
    setDraftRestored(false);
    setPendingDraft(null);
    toast.success("Compilazione parziale eliminata. Puoi iniziare da zero.");
  };

  const handleSaveDraftAndExit = async () => {
    setDraftStatus("saving");
    try {
      const res = await autifyApi.saveEvaluationDraft(buildDraftPayload());
      setDraftId(res.id);
      setDraftStatus("saved");
      toast.success("Bozza salvata sul server. Potrai riprenderla in qualsiasi momento.");
    } catch {
      setDraftStatus("error");
      toast.warning("Bozza salvata localmente (connessione al server non disponibile).");
    }
    onCancel();
  };

  const handleClearDraft = async () => {
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    if (draftId) {
      try {
        await autifyApi.deleteEvaluationDraft(draftId);
      } catch {
        // ignore if already deleted
      }
    }
    setDraftId(null);
    setDraftStatus("idle");
    setDraftRestored(false);
    setAnswers({});
    setCompositeChecks({});
    setNotes({});
    setCurrentIndex(0);
    setPhase("preliminary");
    toast.success("Bozza azzerata.");
  };

  const goToIndex = useCallback(
    (next: number) => {
      if (next < 0 || next >= flatQuestions.length) return;
      setDirection(next >= currentIndex ? 1 : -1);
      setCurrentIndex(next);
      const nextKey = flatQuestions[next]?.key ?? "";
      setNoteOpen(Boolean(notes[nextKey]?.trim()));
    },
    [currentIndex, flatQuestions, notes]
  );

  const selectOption = useCallback(
    (score: number) => {
      if (!currentItem) return;
      setAnswers((prev) => ({ ...prev, [currentItem.key]: score }));
      if (currentIndex < flatQuestions.length - 1) {
        setTimeout(() => goToIndex(currentIndex + 1), 110);
      }
    },
    [currentItem, currentIndex, flatQuestions.length, goToIndex]
  );

  // Scorciatoie tastiera 1..9 e Frecce Sinistra/Destra
  useEffect(() => {
    if (phase !== "questions" || !currentItem) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }

      if (e.key >= "1" && e.key <= "9") {
        const idx = Number(e.key) - 1;
        const opt = currentItem.question.opzioni[idx];
        if (opt) {
          e.preventDefault();
          selectOption(opt.punteggio);
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToIndex(currentIndex + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToIndex(currentIndex - 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [phase, currentItem, currentIndex, goToIndex, selectOption]);

  const handleSubmit = async () => {
    if (!scale) return;
    if (answeredCount < flatQuestions.length) {
      toast.warning(
        `Completa tutte le domande prima di salvare (${answeredCount}/${flatQuestions.length}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const risposte: Answer[] = flatQuestions.map((item) => ({
        codice_domanda: item.key,
        punteggio: answers[item.key],
        nota: notes[item.key]?.trim() ? notes[item.key].trim() : null,
      }));

      const parsedDate = new Date(`${compileDate}T12:00:00Z`);
      const anno = Number.isNaN(parsedDate.getTime())
        ? new Date().getFullYear()
        : parsedDate.getUTCFullYear();

      await autifyApi.submitEvaluation({
        id_paziente: patient.id,
        id_scala: scale.id,
        anno,
        data_compilazione: parsedDate.toISOString(),
        nome_operatore: operatorName.trim(),
        nome_intervistato: intervieweeName.trim() || null,
        demographics: isSanMartin ? demographics : null,
        risposte,
      });

      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
      toast.success("Valutazione salvata correttamente!");
      onCompleted();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore durante il salvataggio della valutazione."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center text-sm text-muted-foreground">
        Caricamento protocollo di valutazione...
      </div>
    );
  }

  if (!scale) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center space-y-4">
        <p className="text-sm text-muted-foreground">Scala non disponibile.</p>
        <Button onClick={onCancel} variant="outline" className="rounded-xl">
          Torna alla selezione
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-4 sm:px-6">
      {/* Header Wizard */}
      <div className="autify-surface-card flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="gap-1.5 rounded-xl"
          >
            <ArrowLeft className="h-4 w-4" />
            Indietro
          </Button>
          <div>
            <h1 className="text-base font-extrabold text-foreground">
              {scale.nome}
            </h1>
            <p className="text-xs text-muted-foreground">
              Utente: <strong className="text-foreground">{patient.nome} {patient.cognome}</strong>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {draftStatus === "saving" && (
            <span className="text-[11px] font-semibold text-muted-foreground">
              Salvataggio bozza...
            </span>
          )}
          {draftStatus === "saved" && (
            <Badge variant="secondary" className="gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <BookmarkCheck className="h-3 w-3" />
              Bozza salvata
            </Badge>
          )}
          {(draftRestored || answeredCount > 0 || phase !== "preliminary") && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSaveDraftAndExit}
                className="h-8 gap-1.5 rounded-xl text-xs font-bold"
              >
                <Save className="h-3.5 w-3.5" />
                Salva bozza ed esci
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearDraft}
                className="h-8 gap-1 rounded-xl text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Azzera
              </Button>
            </>
          )}
          {phase === "questions" && (
            <div className="flex items-center gap-3 min-w-[180px]">
              <div className="flex-1">
                <div className="flex justify-between text-[11px] font-semibold text-muted-foreground mb-1">
                  <span>
                    Domanda {currentIndex + 1}/{flatQuestions.length}
                  </span>
                  <span>{progressPct}%</span>
                </div>
                <Progress value={progressPct} className="h-2" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Phase 1: Preliminary */}
      {phase === "preliminary" && (
        <div className="autify-surface-card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-extrabold text-foreground">
              Dati Preliminari della Compilazione
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Inserisci la data, il nome dell&apos;educatore compilatore e
              l&apos;eventuale informatore.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="wiz-date">Data compilazione</Label>
              <Input
                id="wiz-date"
                type="date"
                value={compileDate}
                onChange={(e) => setCompileDate(e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wiz-op">Educatore / Operatore Responsabile</Label>
              <select
                id="wiz-op"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm font-medium"
              >
                {operatorName &&
                  !operators.some((op) => op.username === operatorName) && (
                    <option value={operatorName}>{operatorName}</option>
                  )}
                {operators.map((op) => {
                  const tags: string[] = [];
                  if (patient.operatore_referente === op.username) tags.push("Referente");
                  if (loggedOperator === op.username) tags.push("Tu");
                  return (
                    <option key={op.username} value={op.username}>
                      {op.username}
                      {tags.length ? ` (${tags.join(" · ")})` : ""}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wiz-int">Intervistato / Informatore</Label>
              <Input
                id="wiz-int"
                value={intervieweeName}
                onChange={(e) => setIntervieweeName(e.target.value)}
                placeholder="Opzionale"
                className="rounded-xl"
              />
            </div>
          </div>

          {loggedOperator &&
            operatorName.trim() &&
            operatorName.trim().toLowerCase() !== loggedOperator.trim().toLowerCase() && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-200">
                <UserCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                <p className="leading-relaxed">
                  <strong>Compilazione per conto di {operatorName}:</strong> nei documenti
                  PDF finali figurerà <strong>{operatorName}</strong> come operatore
                  responsabile, mentre il Registro Eventi traccerà che l&apos;operazione è
                  stata eseguita da <strong>{loggedOperator}</strong>.
                </p>
              </div>
            )}

          <div className="flex justify-end">
            <Button
              onClick={() =>
                setPhase(isSanMartin ? "demographics" : "questions")
              }
              className="gap-2 rounded-xl font-bold"
            >
              Prosegui
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Phase 2: Demographics (solo San Martín) */}
      {phase === "demographics" && (
        <div className="autify-surface-card p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-extrabold text-foreground">
              Profilo Socio-Demografico (Scala San Martín)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Informazioni di contesto associate alla compilazione.
            </p>
          </div>

          <DemographicsForm value={demographics} onChange={setDemographics} />

          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={() => setPhase("preliminary")}
              className="rounded-xl"
            >
              Indietro
            </Button>
            <Button
              onClick={() => setPhase("questions")}
              className="gap-2 rounded-xl font-bold"
            >
              Inizia Domande
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Phase 3: Questions */}
      {phase === "questions" && currentItem && (
        <div className="space-y-4">
          <AnimatePresence initial={false}>
            <motion.div
              key={`${currentIndex}-${currentItem.key}`}
              initial={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, x: direction * 20 }
              }
              animate={{ opacity: 1, x: 0 }}
              transition={AUTIFY_SPRING}
              className="autify-surface-card p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="secondary" className="font-bold text-primary">
                  {currentItem.sectionTitle}
                </Badge>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <Keyboard className="h-3.5 w-3.5" />
                  Tasti 1–{currentItem.question.opzioni.length} per rispondere ·
                  Frecce per scorrere
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-foreground leading-snug">
                  {currentItem.question.codice && (
                    <span className="mr-2 text-primary">
                      {currentItem.question.codice}.
                    </span>
                  )}
                  {currentItem.question.testo_domanda}
                </h2>
                {currentItem.question.note && (
                  <p className="rounded-xl bg-secondary/60 px-3.5 py-2 text-xs text-muted-foreground">
                    {currentItem.question.note}
                  </p>
                )}
              </div>

              {currentItem.question.tipo === "composito" &&
              Array.isArray(currentItem.question.sottodomande) &&
              currentItem.question.sottodomande.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      Seleziona tutti i sotto-elementi osservati (punteggio:{" "}
                      <strong className="text-primary">
                        {answers[currentItem.key] ?? 0}/
                        {currentItem.question.sottodomande.length}
                      </strong>
                      )
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const len = currentItem.question.sottodomande?.length ?? 0;
                        setCompositeChecks((prev) => ({
                          ...prev,
                          [currentItem.key]: Array(len).fill(false),
                        }));
                        setAnswers((prev) => ({ ...prev, [currentItem.key]: 0 }));
                      }}
                      className="font-semibold text-primary hover:underline"
                    >
                      Nessuno (0)
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {currentItem.question.sottodomande.map((sub, idx) => {
                      const checks =
                        compositeChecks[currentItem.key] ??
                        Array(currentItem.question.sottodomande?.length ?? 0).fill(
                          false
                        );
                      const checked = Boolean(checks[idx]);
                      const label = String(
                        sub.testo ?? sub.label ?? sub.nome ?? `Elemento ${idx + 1}`
                      );
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            const next = [...checks];
                            next[idx] = !next[idx];
                            const total = next.filter(Boolean).length;
                            setCompositeChecks((prev) => ({
                              ...prev,
                              [currentItem.key]: next,
                            }));
                            setAnswers((prev) => ({
                              ...prev,
                              [currentItem.key]: total,
                            }));
                          }}
                          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                            checked
                              ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                              : "border-border bg-card hover:bg-secondary/50"
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-extrabold ${
                              checked
                                ? "bg-primary text-white"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            {checked ? "✓" : idx + 1}
                          </span>
                          <span className="text-sm font-semibold text-foreground">
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {currentItem.question.opzioni.map((opt, idx) => {
                    const selected = answers[currentItem.key] === opt.punteggio;
                    return (
                      <motion.button
                        key={`${opt.punteggio}-${idx}`}
                        type="button"
                        whileHover={{ y: -2, scale: 1.01 }}
                        whileTap={{ scale: 0.985 }}
                        transition={{ duration: 0.14 }}
                        onClick={() => selectOption(opt.punteggio)}
                        className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                          selected
                            ? "border-primary bg-gradient-to-br from-blue-50/90 dark:from-blue-500/15 to-indigo-50/70 dark:to-indigo-500/15 shadow-sm shadow-blue-500/10 ring-2 ring-primary/25"
                            : "border-border/80 bg-white/80 dark:bg-white/5 hover:border-primary/40 hover:bg-white dark:hover:bg-white/10 hover:shadow-sm"
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold transition-colors ${
                            selected
                              ? "bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-500/30"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-foreground">
                            {opt.testo_risposta}
                          </p>
                          {opt.descrizione && (
                            <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                              {opt.descrizione}
                            </p>
                          )}
                        </div>
                        {selected && (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {/* Nota opzionale per item */}
              <div className="pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setNoteOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  {noteOpen ? "Nascondi nota item" : "Aggiungi nota educativa"}
                </button>
                {noteOpen && (
                  <Textarea
                    value={notes[currentItem.key] ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({
                        ...prev,
                        [currentItem.key]: e.target.value,
                      }))
                    }
                    placeholder="Annotazioni osservative su questo item..."
                    className="mt-2 rounded-xl"
                    rows={2}
                  />
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Footer Navigazione */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => goToIndex(currentIndex - 1)}
              className="gap-1.5 rounded-xl bg-card"
            >
              <ArrowLeft className="h-4 w-4" />
              Precedente
            </Button>

            <div className="flex items-center gap-2">
              {currentIndex < flatQuestions.length - 1 ? (
                <Button
                  onClick={() => goToIndex(currentIndex + 1)}
                  className="gap-1.5 rounded-xl font-bold"
                >
                  Successiva
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-bold text-white"
                >
                  <Save className="h-4 w-4" />
                  {submitting
                    ? "Salvataggio..."
                    : `Salva Valutazione (${answeredCount}/${flatQuestions.length})`}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Popup conferma ripresa / eliminazione compilazione parziale */}
      <Dialog open={Boolean(pendingDraft)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookmarkCheck className="h-5 w-5 text-primary" />
              Compilazione parziale trovata
            </DialogTitle>
            <DialogDescription className="pt-1 leading-relaxed">
              Vuoi continuare la compilazione del{" "}
              <strong className="text-foreground">
                {formatDraftDateTime(
                  pendingDraft?.updatedAtIso ?? pendingDraft?.updatedAtMs
                )}
              </strong>
              ?
              <span className="mt-1.5 block text-xs text-muted-foreground">
                Risposte salvate:{" "}
                <strong>{Object.keys(pendingDraft?.answers ?? {}).length}</strong> su{" "}
                <strong>{flatQuestions.length}</strong>. Se scegli &quot;NO&quot;, la
                compilazione parziale verrà eliminata.
              </span>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDiscardPendingDraft}
              className="rounded-xl font-bold text-red-600 dark:text-red-300 border-red-200 hover:bg-red-50 dark:border-red-500/40 dark:hover:bg-red-950/30"
            >
              NO, elimina bozza
            </Button>
            <Button
              type="button"
              onClick={handleAcceptPendingDraft}
              className="rounded-xl font-bold"
            >
              SÌ, continua
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
