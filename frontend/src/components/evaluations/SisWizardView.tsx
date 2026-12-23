"use client";

import { todayInRome } from "@/lib/evaluation-date";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  RotateCcw,
  Save,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { sisMaxScore } from "@/lib/sis-limits";
import { autifyApi, ApiError } from "@/lib/api";
import type { Answer, OperatorSummary, Patient, Scale, ScaleSection, SISItemResponse } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SisDraftSnapshot {
  draftId?: string | null;
  updatedAtIso?: string;
  updatedAtMs: number;
  fdtAnswers?: Record<string, Partial<SISItemResponse>>;
  sez3Answers?: Record<string, number>;
  sez3Confirmed?: boolean;
  macroStep?: number;
  activeSubscaleIdx?: number;
  compileDate?: string;
  operatorName?: string;
  intervieweeName?: string;
  livelloAssistenza?: string;
  livelloDipendenza?: string;
  inf1Nome?: string;
  inf1Relazione?: string;
  inf2Enabled?: boolean;
  inf2Nome?: string;
  inf2Relazione?: string;
}

function formatSisDraftDateTime(isoOrMs: string | number | undefined): string {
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

interface SisWizardViewProps {
  patient: Patient;
  scaleId: string;
  defaultOperator?: string;
  loggedOperator?: string;
  autoResumeDraft?: boolean;
  onCancel: () => void;
  onCompleted: () => void;
}

const MACRO_STEPS = [
  "Intake & Informatori",
  "Sez. 1 — Sostegni (A–F)",
  "Sez. 2 — Protezione e Tutela",
  "Sez. 3 — Bisogni Non Ordinari",
  "Ranking Top-4 & Riepilogo",
];

const FDT_LABELS: {
  key: keyof SISItemResponse;
  label: string;
  shortTag: string;
  boxClass: string;
  labelClass: string;
  activeBtnClass: string;
  legend: string[];
}[] = [
  {
    key: "F",
    label: "Frequenza",
    shortTag: "F",
    boxClass:
      "border-blue-200/90 bg-blue-50/55 dark:border-blue-500/30 dark:bg-blue-950/25",
    labelClass: "text-blue-700 dark:text-blue-300",
    activeBtnClass: "border-blue-600 bg-blue-600 text-white shadow-xs",
    legend: [
      "0: nessuna / <1/mese",
      "1: almeno 1/mese",
      "2: almeno 1/settimana",
      "3: almeno 1/giorno",
      "4: ogni ora o più",
    ],
  },
  {
    key: "D",
    label: "Durata",
    shortTag: "D",
    boxClass:
      "border-violet-200/90 bg-violet-50/55 dark:border-violet-500/30 dark:bg-violet-950/25",
    labelClass: "text-violet-700 dark:text-violet-300",
    activeBtnClass: "border-violet-600 bg-violet-600 text-white shadow-xs",
    legend: [
      "0: nessuno",
      "1: < 30 min",
      "2: 30 min – 2 ore",
      "3: 2 – 4 ore",
      "4: 4 ore o più",
    ],
  },
  {
    key: "T",
    label: "Tipo sostegno",
    shortTag: "T",
    boxClass:
      "border-emerald-200/90 bg-emerald-50/55 dark:border-emerald-500/30 dark:bg-emerald-950/25",
    labelClass: "text-emerald-700 dark:text-emerald-300",
    activeBtnClass: "border-emerald-600 bg-emerald-600 text-white shadow-xs",
    legend: [
      "0: nessuno",
      "1: monitoraggio",
      "2: prompt verbale/gestuale",
      "3: assistenza fisica parziale",
      "4: assistenza fisica totale",
    ],
  },
];

export function SisWizardView({
  patient,
  scaleId,
  defaultOperator = "",
  loggedOperator = "",
  autoResumeDraft = false,
  onCancel,
  onCompleted,
}: SisWizardViewProps) {
  const [scale, setScale] = useState<Scale | null>(null);
  const [operators, setOperators] = useState<OperatorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [macroStep, setMacroStep] = useState(0);
  const [activeSubscaleIdx, setActiveSubscaleIdx] = useState(0);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [draftRestored, setDraftRestored] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<SisDraftSnapshot | null>(null);
  const hydratedRef = useRef(false);

  const draftKey = `autify_sis_draft_${patient.id}_${scaleId}`;

  // Intake
  const [compileDate, setCompileDate] = useState(todayInRome);
  const [operatorName, setOperatorName] = useState(
    patient.operatore_referente || defaultOperator || loggedOperator
  );
  const [intervieweeName, setIntervieweeName] = useState("");
  const [livelloAssistenza, setLivelloAssistenza] = useState("");
  const [livelloDipendenza, setLivelloDipendenza] = useState("");
  const [inf1Nome, setInf1Nome] = useState("");
  const [inf1Relazione, setInf1Relazione] = useState("");
  const [inf2Enabled, setInf2Enabled] = useState(false);
  const [inf2Nome, setInf2Nome] = useState("");
  const [inf2Relazione, setInf2Relazione] = useState("");

  // Answers: itemKey -> {F,D,T} oppure number (Sez 3)
  const [fdtAnswers, setFdtAnswers] = useState<Record<string, Partial<SISItemResponse>>>({});
  const [sez3Answers, setSez3Answers] = useState<Record<string, number>>({});
  const [sez3Confirmed, setSez3Confirmed] = useState(false);

  const applySisDraftSnapshot = useCallback((chosen: SisDraftSnapshot) => {
    if (chosen.fdtAnswers) {
      // Le bozze salvate prima dei massimi del modulo possono superarli: quei valori vanno riscelti.
      setFdtAnswers(
        Object.fromEntries(
          Object.entries(chosen.fdtAnswers).map(([item, answer]) => [
            item,
            Object.fromEntries(
              Object.entries(answer).filter(
                ([dim, value]) =>
                  Number(value) <= sisMaxScore(item, dim as keyof SISItemResponse)
              )
            ),
          ])
        )
      );
    }
    if (chosen.sez3Answers) setSez3Answers(chosen.sez3Answers);
    if (typeof chosen.sez3Confirmed === "boolean") setSez3Confirmed(chosen.sez3Confirmed);
    if (typeof chosen.macroStep === "number") {
      setMacroStep(Math.max(0, Math.min(MACRO_STEPS.length - 1, chosen.macroStep)));
    }
    if (typeof chosen.activeSubscaleIdx === "number") {
      setActiveSubscaleIdx(Math.max(0, chosen.activeSubscaleIdx));
    }
    if (chosen.compileDate) setCompileDate(chosen.compileDate);
    if (chosen.operatorName) setOperatorName(chosen.operatorName);
    if (chosen.intervieweeName) setIntervieweeName(chosen.intervieweeName);
    if (chosen.livelloAssistenza) setLivelloAssistenza(chosen.livelloAssistenza);
    if (chosen.livelloDipendenza) setLivelloDipendenza(chosen.livelloDipendenza);
    if (chosen.inf1Nome) setInf1Nome(chosen.inf1Nome);
    if (chosen.inf1Relazione) setInf1Relazione(chosen.inf1Relazione);
    if (typeof chosen.inf2Enabled === "boolean") setInf2Enabled(chosen.inf2Enabled);
    if (chosen.inf2Nome) setInf2Nome(chosen.inf2Nome);
    if (chosen.inf2Relazione) setInf2Relazione(chosen.inf2Relazione);
    setDraftStatus("saved");
    setDraftRestored(true);
  }, []);

  // Ripristino automatico eventuale bozza (Server + localStorage, scegliendo la più recente)
  useEffect(() => {
    if (!scale || hydratedRef.current) return;
    hydratedRef.current = true;
    let active = true;

    const restore = async () => {
      let localSnap: SisDraftSnapshot | null = null;
      try {
        const raw = window.localStorage.getItem(draftKey);
        if (raw) {
          const parsed = JSON.parse(raw) as SisDraftSnapshot & { updated_at?: string };
          localSnap = {
            ...parsed,
            updatedAtIso: parsed.updated_at,
            updatedAtMs: parsed.updated_at ? Date.parse(parsed.updated_at) || 0 : 0,
          };
        }
      } catch {
        // ignore corrupted local draft
      }

      let serverSnap: SisDraftSnapshot | null = null;
      try {
        const list = await autifyApi.getEvaluationDrafts({
          id_paziente: patient.id,
          id_scala: scaleId,
        });
        const srv = list[0];
        if (srv && active) {
          setDraftId(srv.id);
          const p = (srv.payload ?? {}) as Record<string, unknown>;
          const dem = (srv.demographics ?? {}) as Record<string, unknown>;
          const inf1 = (dem.informatore_1 ?? {}) as Record<string, unknown>;
          const inf2 = (dem.informatore_2 ?? {}) as Record<string, unknown>;
          serverSnap = {
            draftId: srv.id,
            updatedAtIso: srv.updated_at,
            updatedAtMs: Date.parse(srv.updated_at) || 0,
            fdtAnswers:
              (p.fdtAnswers as Record<string, Partial<SISItemResponse>> | undefined) ??
              undefined,
            sez3Answers: (p.sez3Answers as Record<string, number> | undefined) ?? undefined,
            sez3Confirmed:
              typeof p.sez3Confirmed === "boolean" ? p.sez3Confirmed : undefined,
            macroStep: typeof p.macroStep === "number" ? p.macroStep : undefined,
            activeSubscaleIdx:
              typeof p.activeSubscaleIdx === "number" ? p.activeSubscaleIdx : undefined,
            compileDate: srv.data_compilazione ?? undefined,
            operatorName: srv.nome_operatore || undefined,
            intervieweeName: srv.nome_intervistato ?? undefined,
            livelloAssistenza:
              typeof dem.livello_assistenza === "string"
                ? dem.livello_assistenza
                : undefined,
            livelloDipendenza:
              typeof dem.livello_dipendenza === "string"
                ? dem.livello_dipendenza
                : undefined,
            inf1Nome: typeof inf1.nome === "string" ? inf1.nome : undefined,
            inf1Relazione:
              typeof inf1.relazione === "string" ? inf1.relazione : undefined,
            inf2Enabled: Boolean(dem.informatore_2),
            inf2Nome: typeof inf2.nome === "string" ? inf2.nome : undefined,
            inf2Relazione:
              typeof inf2.relazione === "string" ? inf2.relazione : undefined,
          };
        }
      } catch {
        // offline fallback
      }

      if (!active) return;
      const chosen =
        serverSnap && (!localSnap || serverSnap.updatedAtMs >= localSnap.updatedAtMs)
          ? serverSnap
          : localSnap;

      if (!chosen) return;
      const hasAnswers =
        (chosen.fdtAnswers && Object.keys(chosen.fdtAnswers).length > 0) ||
        (chosen.sez3Answers && Object.keys(chosen.sez3Answers).length > 0);
      if (!hasAnswers) return;

      if (autoResumeDraft) {
        applySisDraftSnapshot(chosen);
        toast.info("Bozza SIS precedente ripristinata automaticamente.");
      } else {
        setPendingDraft(chosen);
      }
    };

    restore();
    return () => {
      active = false;
    };
  }, [scale, draftKey, patient.id, scaleId, autoResumeDraft, applySisDraftSnapshot]);

  useEffect(() => {
    if (Object.keys(fdtAnswers).length === 0 && Object.keys(sez3Answers).length === 0) {
      return;
    }
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [fdtAnswers, sez3Answers]);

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
            : "Impossibile caricare la scala SIS."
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

  const { sec1Subscales, sec2Sections, sec3Sections } = useMemo(() => {
    const subs: ScaleSection[] = [];
    const s2: ScaleSection[] = [];
    const s3: ScaleSection[] = [];
    if (!scale) return { sec1Subscales: subs, sec2Sections: s2, sec3Sections: s3 };

    for (const sec of scale.sezioni) {
      const code = (sec.codice_sezione ?? "").toUpperCase();
      const title = sec.titolo_sezione.toLowerCase();
      if (
        code.startsWith("S2") ||
        code === "SEZ2" ||
        title.includes("protezione") ||
        title.includes("tutela")
      ) {
        s2.push(sec);
      } else if (
        code.startsWith("S3") ||
        code === "SEZ3" ||
        title.includes("non ordinari") ||
        title.includes("eccezional") ||
        title.includes("comportament") ||
        title.includes("medic")
      ) {
        s3.push(sec);
      } else {
        subs.push(sec);
      }
    }
    return { sec1Subscales: subs, sec2Sections: s2, sec3Sections: s3 };
  }, [scale]);

  const countFdtCompleted = (section: ScaleSection) =>
    section.domande.filter((q) => {
      const a = fdtAnswers[q.codice || q.id_domanda];
      return a?.F !== undefined && a?.D !== undefined && a?.T !== undefined;
    }).length;

  const getSez3QuestionKey = (sec: ScaleSection, q: { codice?: string | null; id_domanda: string }) => {
    const raw = q.codice || q.id_domanda;
    const secCode = (sec.codice_sezione ?? "").toUpperCase();
    const isSez3c =
      secCode === "SEZ3C" || sec.titolo_sezione.toLowerCase().includes("comportament");
    if (isSez3c && /^C\d+$/.test(raw)) {
      return `BC${raw.slice(1)}`;
    }
    return raw;
  };

  const countSez3Completed = (section: ScaleSection) =>
    section.domande.filter((q) => sez3Answers[getSez3QuestionKey(section, q)] !== undefined).length;

  const isComplete = (section: ScaleSection) =>
    countFdtCompleted(section) === section.domande.length;

  const sec1Done = sec1Subscales.reduce((sum, s) => sum + countFdtCompleted(s), 0);
  const sec1Total = sec1Subscales.reduce((sum, s) => sum + s.domande.length, 0);
  const sec2Done = sec2Sections.reduce((sum, s) => sum + countFdtCompleted(s), 0);
  const sec2Total = sec2Sections.reduce((sum, s) => sum + s.domande.length, 0);
  const sec3Done = sec3Sections.reduce((sum, s) => sum + countSez3Completed(s), 0);
  const sec3Total = sec3Sections.reduce((sum, s) => sum + s.domande.length, 0);
  const totalItems = sec1Total + sec2Total + sec3Total;
  const totalDone = sec1Done + sec2Done + sec3Done;
  const globalPct = totalItems > 0 ? Math.round((totalDone / totalItems) * 100) : 0;

  const scrollTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const buildSisDraftPayload = useCallback(
    () => ({
      id_paziente: patient.id,
      id_scala: scaleId,
      scale_kind: "sis" as const,
      data_compilazione: compileDate,
      nome_operatore: operatorName.trim(),
      nome_intervistato: intervieweeName.trim() || null,
      demographics: {
        livello_assistenza: livelloAssistenza || null,
        livello_dipendenza: livelloDipendenza || null,
        informatore_1: inf1Nome ? { nome: inf1Nome, relazione: inf1Relazione } : null,
        informatore_2:
          inf2Enabled && inf2Nome
            ? { nome: inf2Nome, relazione: inf2Relazione }
            : null,
      },
      payload: {
        macroStep,
        activeSubscaleIdx,
        fdtAnswers,
        sez3Answers,
        sez3Confirmed,
      },
      answered_count: totalDone,
      total_count: totalItems,
    }),
    [
      patient.id,
      scaleId,
      compileDate,
      operatorName,
      intervieweeName,
      livelloAssistenza,
      livelloDipendenza,
      inf1Nome,
      inf1Relazione,
      inf2Enabled,
      inf2Nome,
      inf2Relazione,
      macroStep,
      activeSubscaleIdx,
      fdtAnswers,
      sez3Answers,
      sez3Confirmed,
      totalDone,
      totalItems,
    ]
  );

  // Salvataggio automatico bozza locale + debounced sul server
  useEffect(() => {
    if (!scale || pendingDraft) return;
    if (
      Object.keys(fdtAnswers).length === 0 &&
      Object.keys(sez3Answers).length === 0
    ) {
      return;
    }
    const nowIso = new Date().toISOString();
    try {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({
          updated_at: nowIso,
          macroStep,
          activeSubscaleIdx,
          fdtAnswers,
          sez3Answers,
          sez3Confirmed,
          compileDate,
          operatorName,
          intervieweeName,
          livelloAssistenza,
          livelloDipendenza,
          inf1Nome,
          inf1Relazione,
          inf2Enabled,
          inf2Nome,
          inf2Relazione,
        })
      );
    } catch {
      // ignore quota errors
    }

    const timer = window.setTimeout(async () => {
      setDraftStatus("saving");
      try {
        const res = await autifyApi.saveEvaluationDraft(buildSisDraftPayload());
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
    macroStep,
    activeSubscaleIdx,
    fdtAnswers,
    sez3Answers,
    sez3Confirmed,
    compileDate,
    operatorName,
    intervieweeName,
    livelloAssistenza,
    livelloDipendenza,
    inf1Nome,
    inf1Relazione,
    inf2Enabled,
    inf2Nome,
    inf2Relazione,
    pendingDraft,
    buildSisDraftPayload,
  ]);

  const handleAcceptPendingDraft = () => {
    if (!pendingDraft) return;
    applySisDraftSnapshot(pendingDraft);
    setPendingDraft(null);
    toast.info("Compilazione SIS ripresa dal punto salvato.");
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
      const res = await autifyApi.saveEvaluationDraft(buildSisDraftPayload());
      setDraftId(res.id);
      setDraftStatus("saved");
      toast.success("Bozza SIS salvata sul server. Potrai riprenderla in qualsiasi momento.");
    } catch {
      setDraftStatus("error");
      toast.warning("Bozza SIS salvata localmente (connessione al server non disponibile).");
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
        // ignore
      }
    }
    setDraftId(null);
    setDraftStatus("idle");
    setFdtAnswers({});
    setSez3Answers({});
    setSez3Confirmed(false);
    setDraftRestored(false);
    setMacroStep(0);
    setActiveSubscaleIdx(0);
    toast.success("Bozza locale azzerata.");
  };

  const handleNextGuided = () => {
    if (macroStep === 1 && activeSubscaleIdx < sec1Subscales.length - 1) {
      setActiveSubscaleIdx((i) => i + 1);
      scrollTop();
      return;
    }
    setMacroStep((s) => Math.min(MACRO_STEPS.length - 1, s + 1));
    scrollTop();
  };

  const handlePrevGuided = () => {
    if (macroStep === 1 && activeSubscaleIdx > 0) {
      setActiveSubscaleIdx((i) => i - 1);
      scrollTop();
      return;
    }
    if (macroStep === 2 && sec1Subscales.length > 0) {
      setActiveSubscaleIdx(sec1Subscales.length - 1);
    }
    setMacroStep((s) => Math.max(0, s - 1));
    scrollTop();
  };

  const updateFdt = (
    key: string,
    dim: keyof SISItemResponse,
    val: number
  ) => {
    setFdtAnswers((prev) => {
      const current = prev[key];
      return { ...prev, [key]: { ...current, [dim]: val } };
    });
  };

  const handleSubmit = async () => {
    if (!scale) return;
    if (!sec1Subscales.every(isComplete) || !sec2Sections.every(isComplete)) {
      const firstMissingSubIdx = sec1Subscales.findIndex((s) => !isComplete(s));
      if (firstMissingSubIdx >= 0) {
        setActiveSubscaleIdx(firstMissingSubIdx);
        setMacroStep(1);
        toast.warning(
          `Completa tutti gli item della sottosezione "${sec1Subscales[firstMissingSubIdx].codice_sezione ?? sec1Subscales[firstMissingSubIdx].titolo_sezione}".`
        );
      } else {
        setMacroStep(2);
        toast.warning("Completa tutti gli item della Sezione 2 (Protezione e Tutela).");
      }
      scrollTop();
      return;
    }
    if (sec3Sections.some((section) => section.domande.some(
      (q) => sez3Answers[getSez3QuestionKey(section, q)] === undefined
    ))) {
      toast.warning("Seleziona un valore per ogni item della Sezione 3.");
      setMacroStep(3);
      return;
    }
    if (!sez3Confirmed && sec3Sections.length > 0) {
      toast.warning(
        "Conferma la verifica della Sezione 3 (Bisogni non ordinari) prima di salvare."
      );
      setMacroStep(3);
      return;
    }

    setSubmitting(true);
    try {
      const risposte: Answer[] = [];

      for (const sec of [...sec1Subscales, ...sec2Sections]) {
        for (const q of sec.domande) {
          const key = q.codice || q.id_domanda;
          risposte.push({ codice_domanda: key, punteggio: fdtAnswers[key] as SISItemResponse });
        }
      }

      for (const sec of sec3Sections) {
        for (const q of sec.domande) {
          const key = getSez3QuestionKey(sec, q);
          risposte.push({
            codice_domanda: key,
            punteggio: sez3Answers[key],
          });
        }
      }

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
        demographics: {
          livello_assistenza: livelloAssistenza || null,
          livello_dipendenza: livelloDipendenza || null,
          informatore_1: inf1Nome ? { nome: inf1Nome, relazione: inf1Relazione } : null,
          informatore_2:
            inf2Enabled && inf2Nome
              ? { nome: inf2Nome, relazione: inf2Relazione }
              : null,
          sez3_confermata: sez3Confirmed,
        },
        risposte,
      });

      window.localStorage.removeItem(draftKey);
      toast.success("Valutazione SIS salvata correttamente!");
      onCompleted();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore durante il salvataggio della valutazione SIS."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-8 text-center text-sm text-muted-foreground">
        Caricamento protocollo SIS...
      </div>
    );
  }

  if (!scale) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center space-y-4">
        <p className="text-sm text-muted-foreground">Scala SIS non disponibile.</p>
        <Button onClick={onCancel} variant="outline" className="rounded-xl">
          Indietro
        </Button>
      </div>
    );
  }

  const renderFdtSections = (sections: ScaleSection[]) => (
    <div className="space-y-5">
      {sections.map((sec) => {
        const doneCount = countFdtCompleted(sec);
        const totalCount = sec.domande.length;
        const allDone = doneCount === totalCount && totalCount > 0;
        return (
          <div key={sec.titolo_sezione} className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2.5">
              <h3 className="text-sm sm:text-base font-extrabold text-primary">
                {sec.titolo_sezione}
              </h3>
              <Badge
                variant={allDone ? "default" : "secondary"}
                className={
                  allDone
                    ? "bg-emerald-600 text-white font-bold"
                    : "font-bold"
                }
              >
                {doneCount}/{totalCount} completati
              </Badge>
            </div>

            {sec.domande.map((q) => {
              const key = q.codice || q.id_domanda;
              const current = fdtAnswers[key] ?? {};
              const filledDims =
                (current.F !== undefined ? 1 : 0) +
                (current.D !== undefined ? 1 : 0) +
                (current.T !== undefined ? 1 : 0);
              const itemDone = filledDims === 3;
              const itemPartial = filledDims > 0 && filledDims < 3;

              return (
                <div
                  key={key}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 transition-colors ${
                    itemDone
                      ? "border-emerald-300/80 bg-emerald-50/20 dark:border-emerald-500/35 dark:bg-emerald-950/15"
                      : itemPartial
                        ? "border-amber-300/90 bg-amber-50/25 dark:border-amber-500/40 dark:bg-amber-950/15"
                        : "border-border bg-card/70 dark:bg-card/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-bold text-foreground leading-snug">
                      <span className="inline-flex items-center justify-center rounded-lg bg-primary/12 px-2 py-0.5 text-xs font-extrabold text-primary mr-2">
                        {key}
                      </span>
                      {q.testo_domanda}
                    </p>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        itemDone
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : itemPartial
                            ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {itemDone && <CheckCircle2 className="h-3 w-3" />}
                      {filledDims}/3
                    </span>
                  </div>

                  {/* 3 riquadri ben distinti per Frequenza, Durata e Tipo sostegno */}
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                    {FDT_LABELS.map((dim) => {
                      const maxAllowed = sisMaxScore(key, dim.key);
                      const selectedVal = current[dim.key];
                      return (
                        <div
                          key={dim.key}
                          className={`rounded-xl border p-3 space-y-2 ${dim.boxClass}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-extrabold uppercase tracking-wide ${dim.labelClass}`}>
                              {dim.label} (0–{maxAllowed})
                            </span>
                            {selectedVal !== undefined && (
                              <span className={`text-[10px] font-extrabold ${dim.labelClass}`}>
                                Valore: {selectedVal}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1.5">
                            {[0, 1, 2, 3, 4].map((val) => {
                              const disabled = val > maxAllowed;
                              const active = selectedVal === val;
                              return (
                                <button
                                  key={val}
                                  type="button"
                                  disabled={disabled}
                                  title={dim.legend[val]}
                                  onClick={() => updateFdt(key, dim.key, val)}
                                  className={`h-9 flex-1 rounded-lg border text-xs font-extrabold transition-all ${
                                    disabled
                                      ? "border-border/40 bg-muted/40 text-muted-foreground/40 cursor-not-allowed line-through"
                                      : active
                                        ? dim.activeBtnClass
                                        : "border-border/80 bg-card/90 text-foreground hover:bg-card hover:border-foreground/30"
                                  }`}
                                >
                                  {val}
                                </button>
                              );
                            })}
                          </div>
                          <p className="text-[11px] text-muted-foreground min-h-[16px] truncate">
                            {selectedVal !== undefined
                              ? dim.legend[selectedVal]
                              : "Seleziona un punteggio..."}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-4 sm:px-6">
      {/* Header & Stepper */}
      <div className="autify-surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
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
          <div className="flex flex-wrap items-center gap-2">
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
            {(draftRestored || totalDone > 0) && (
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
                  Azzera bozza
                </Button>
              </>
            )}
            <Badge variant="secondary" className="font-bold">
              {totalDone}/{totalItems} item ({globalPct}%)
            </Badge>
          </div>
        </div>

        <Progress value={globalPct} className="h-2" />

        <div className="flex flex-wrap gap-2">
          {MACRO_STEPS.map((label, idx) => {
            const stepMeta =
              idx === 1
                ? `${sec1Done}/${sec1Total}`
                : idx === 2
                  ? `${sec2Done}/${sec2Total}`
                  : idx === 3
                    ? `${sec3Done}/${sec3Total}`
                    : null;
            const stepComplete =
              (idx === 1 && sec1Total > 0 && sec1Done === sec1Total) ||
              (idx === 2 && sec2Total > 0 && sec2Done === sec2Total) ||
              (idx === 3 && sec3Total > 0 && sec3Done === sec3Total && sez3Confirmed);
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setMacroStep(idx);
                  scrollTop();
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  macroStep === idx
                    ? "bg-primary text-white shadow-xs"
                    : stepComplete
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {stepComplete && <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>
                  {idx + 1}. {label}
                </span>
                {stepMeta && (
                  <span className="font-mono text-[10px]">
                    ({stepMeta})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <div className="autify-surface-card p-6 sm:p-8 space-y-6">
        {macroStep === 0 && (
          <div className="space-y-5">
            <h2 className="text-lg font-extrabold text-foreground">
              Intake &amp; Informatori SIS
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Data compilazione</Label>
                <Input
                  type="date"
                  value={compileDate}
                  onChange={(e) => setCompileDate(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Educatore / Operatore Responsabile</Label>
                <select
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
                <Label>Intervistato principale</Label>
                <Input
                  value={intervieweeName}
                  onChange={(e) => setIntervieweeName(e.target.value)}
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Livello di assistenza</Label>
                <select
                  value={livelloAssistenza}
                  onChange={(e) => setLivelloAssistenza(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">Seleziona...</option>
                  <option value="Esteso">Esteso</option>
                  <option value="Generalizzato">Generalizzato</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Livello dipendenza</Label>
                <select
                  value={livelloDipendenza}
                  onChange={(e) => setLivelloDipendenza(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">Seleziona...</option>
                  <option value="Grado I">Grado I</option>
                  <option value="Grado II">Grado II</option>
                  <option value="Grado III">Grado III</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Informatore 1 — Nome</Label>
                <Input
                  value={inf1Nome}
                  onChange={(e) => setInf1Nome(e.target.value)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Informatore 1 — Relazione</Label>
                <Input
                  value={inf1Relazione}
                  onChange={(e) => setInf1Relazione(e.target.value)}
                  className="rounded-xl"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-foreground cursor-pointer">
              <Checkbox
                checked={inf2Enabled}
                onCheckedChange={(v) => setInf2Enabled(Boolean(v))}
              />
              <span>Aggiungi secondo informatore</span>
            </label>

            {inf2Enabled && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Informatore 2 — Nome</Label>
                  <Input
                    value={inf2Nome}
                    onChange={(e) => setInf2Nome(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Informatore 2 — Relazione</Label>
                  <Input
                    value={inf2Relazione}
                    onChange={(e) => setInf2Relazione(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {macroStep === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-foreground">
                  Sezione 1 — Scala dei Bisogni di Sostegno (A–F)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Sottosezione {Math.min(activeSubscaleIdx + 1, sec1Subscales.length)} di{" "}
                  {sec1Subscales.length} — usa &quot;Prossima sottosezione&quot; in fondo per
                  procedere in ordine senza saltare nessuna area.
                </p>
              </div>
            </div>

            {sec1Subscales.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {sec1Subscales.map((sub, idx) => {
                  const done = countFdtCompleted(sub);
                  const total = sub.domande.length;
                  const complete = done === total && total > 0;
                  const active = idx === activeSubscaleIdx;
                  return (
                    <button
                      key={sub.titolo_sezione}
                      type="button"
                      onClick={() => {
                        setActiveSubscaleIdx(idx);
                        scrollTop();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all ${
                        active
                          ? "border-primary bg-primary text-white shadow-xs"
                          : complete
                            ? "border-emerald-300 bg-emerald-50/80 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : done > 0
                              ? "border-amber-300 bg-amber-50/80 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                              : "border-border bg-card text-foreground hover:bg-secondary"
                      }`}
                    >
                      {complete && <CheckCircle2 className="h-3.5 w-3.5" />}
                      <span>{sub.codice_sezione ?? `Area ${idx + 1}`}</span>
                      <span className="font-mono text-[10px]">
                        {done}/{total}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {sec1Subscales[activeSubscaleIdx] &&
              renderFdtSections([sec1Subscales[activeSubscaleIdx]])}
          </div>
        )}

        {macroStep === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-foreground">
              Sezione 2 — Protezione e Tutela
            </h2>
            {sec2Sections.length > 0 ? (
              renderFdtSections(sec2Sections)
            ) : (
              <p className="text-sm text-muted-foreground">
                Nessun item di Sezione 2 presente nel protocollo.
              </p>
            )}
          </div>
        )}

        {macroStep === 3 && (
          <div className="space-y-5">
            <h2 className="text-lg font-extrabold text-foreground">
              Sezione 3 — Bisogni di Sostegno Non Ordinari
            </h2>
            {sec3Sections.map((sec) => (
              <div key={sec.titolo_sezione} className="space-y-2.5">
                <h3 className="text-sm font-extrabold text-primary">
                  {sec.titolo_sezione}
                </h3>
                {sec.domande.map((q) => {
                  const key = getSez3QuestionKey(sec, q);
                  const val = sez3Answers[key];
                  return (
                    <div
                      key={key}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3.5"
                    >
                      <span className="text-xs sm:text-sm font-semibold text-foreground flex-1 min-w-[200px]">
                        <strong className="text-primary mr-1.5">{key}.</strong>
                        {q.testo_domanda}
                      </span>
                      <div className="flex gap-1.5">
                        {[
                          { v: 0, l: "0 — Nessuno" },
                          { v: 1, l: "1 — Parziale" },
                          { v: 2, l: "2 — Estensivo" },
                        ].map((opt) => (
                          <button
                            key={opt.v}
                            type="button"
                            onClick={() => {
                              setSez3Confirmed(false);
                              setSez3Answers((prev) => ({
                                ...prev,
                                [key]: opt.v,
                              }));
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                              val === opt.v
                                ? "border-primary bg-primary text-white"
                                : "border-border bg-card hover:bg-secondary"
                            }`}
                          >
                            {opt.l}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            <label className="flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 p-4 text-xs font-semibold text-amber-900 dark:text-amber-300 cursor-pointer">
              <Checkbox
                checked={sez3Confirmed}
                onCheckedChange={(v) => setSez3Confirmed(Boolean(v))}
              />
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                Confermo di aver verificato tutti gli item della Sezione 3 (bisogni
                di supporto non ordinari) per questa compilazione.
              </span>
            </label>
          </div>
        )}

        {macroStep === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-foreground">
                Verifica Completezza &amp; Salvataggio SIS
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Controlla lo stato di tutte le sezioni prima di salvare. Clicca su una
                sezione incompleta per raggiungerla direttamente.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {sec1Subscales.map((sub, idx) => {
                const done = countFdtCompleted(sub);
                const total = sub.domande.length;
                const ok = done === total;
                return (
                  <div
                    key={sub.titolo_sezione}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                      ok
                        ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/35 dark:bg-emerald-950/20"
                        : "border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-950/25"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-foreground truncate">
                        Sez. 1 · {sub.codice_sezione ?? sub.titolo_sezione}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {done}/{total} item completati
                      </p>
                    </div>
                    {ok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActiveSubscaleIdx(idx);
                          setMacroStep(1);
                          scrollTop();
                        }}
                        className="h-7 rounded-lg text-[11px] font-bold shrink-0"
                      >
                        Completa →
                      </Button>
                    )}
                  </div>
                );
              })}

              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  sec2Done === sec2Total
                    ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/35 dark:bg-emerald-950/20"
                    : "border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-950/25"
                }`}
              >
                <div>
                  <p className="font-bold text-foreground">Sez. 2 · Protezione e Tutela</p>
                  <p className="text-[11px] text-muted-foreground">
                    {sec2Done}/{sec2Total} item completati
                  </p>
                </div>
                {sec2Done === sec2Total ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMacroStep(2);
                      scrollTop();
                    }}
                    className="h-7 rounded-lg text-[11px] font-bold shrink-0"
                  >
                    Completa →
                  </Button>
                )}
              </div>

              <div
                className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                  sec3Done === sec3Total && sez3Confirmed
                    ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/35 dark:bg-emerald-950/20"
                    : "border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-950/25"
                }`}
              >
                <div>
                  <p className="font-bold text-foreground">
                    Sez. 3 · Bisogni Non Ordinari
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {sec3Done}/{sec3Total} item · Conferma: {sez3Confirmed ? "Sì" : "Mancante"}
                  </p>
                </div>
                {sec3Done === sec3Total && sez3Confirmed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" />
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMacroStep(3);
                      scrollTop();
                    }}
                    className="h-7 rounded-lg text-[11px] font-bold shrink-0"
                  >
                    Completa →
                  </Button>
                )}
              </div>
            </div>

            {totalDone === totalItems && (sez3Confirmed || sec3Sections.length === 0) ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/35 dark:bg-emerald-950/20 p-4 text-xs flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Tutti gli {totalItems} item sono completi. Pronto per il salvataggio della valutazione SIS!
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-950/20 p-4 text-xs flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                Mancano ancora {totalItems - totalDone} item{!sez3Confirmed && sec3Sections.length > 0 ? " o la spunta di conferma in Sezione 3" : ""} prima di poter salvare.
              </div>
            )}
          </div>
        )}

        {/* Footer Navigazione Guidata */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button
            variant="outline"
            disabled={macroStep === 0}
            onClick={handlePrevGuided}
            className="gap-1.5 rounded-xl"
          >
            <ArrowLeft className="h-4 w-4" />
            {macroStep === 1 && activeSubscaleIdx > 0
              ? `Precedente (${sec1Subscales[activeSubscaleIdx - 1]?.codice_sezione ?? "Area"})`
              : "Step Precedente"}
          </Button>

          {macroStep < MACRO_STEPS.length - 1 ? (
            <Button
              onClick={handleNextGuided}
              className="gap-1.5 rounded-xl font-bold"
            >
              {macroStep === 1 && activeSubscaleIdx < sec1Subscales.length - 1
                ? `Prossima sottosezione (${sec1Subscales[activeSubscaleIdx + 1]?.codice_sezione ?? "Avanti"})`
                : "Step Successivo"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 font-bold text-white"
            >
              <Save className="h-4 w-4" />
              {submitting ? "Salvataggio..." : "Salva Valutazione SIS"}
            </Button>
          )}
        </div>
      </div>

      {/* Popup conferma ripresa / eliminazione compilazione parziale SIS */}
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
                {formatSisDraftDateTime(
                  pendingDraft?.updatedAtIso ?? pendingDraft?.updatedAtMs
                )}
              </strong>
              ?
              <span className="mt-1.5 block text-xs text-muted-foreground">
                Item salvati:{" "}
                <strong>
                  {Object.keys(pendingDraft?.fdtAnswers ?? {}).length +
                    Object.keys(pendingDraft?.sez3Answers ?? {}).length}
                </strong>{" "}
                su <strong>{totalItems}</strong>. Se scegli &quot;NO&quot;, la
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
