"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FilePlus2,
  GitCompare,
  Layers,
  Paperclip,
  Pencil,
  Save,
  Sparkles,
  Info,
  UserCheck,
  ClipboardList,
} from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type {
  AIAnalyzeRequest,
  AIAttachment,
  AICapabilities,
  AIPreviewResponse,
  AggregatedEvaluation,
  AiAnalysis,
  Patient,
  PsychometricAnalysis,
  PsychometricDomainResult,
  Scale,
} from "@/lib/types";
import { RadarChart } from "@/components/charts/radar-chart";
import { RadarGrid } from "@/components/charts/radar-grid";
import { RadarAxis } from "@/components/charts/radar-axis";
import { RadarLabels } from "@/components/charts/radar-labels";
import { RadarArea } from "@/components/charts/radar-area";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { YAxis } from "@/components/charts/y-axis";
import { ChartTooltip } from "@/components/charts/tooltip";
import HoldButton from "@/components/kokonutui/hold-button";
import AILoadingState, { type AgentStep } from "@/components/kokonutui/ai-loading";
import { getAuthSession } from "@/lib/auth/session";
import { EvaluationDetailView } from "@/components/evaluation-detail/EvaluationDetailView";
import { AnonymizationPreview } from "@/components/multidimensional/AnonymizationPreview";
import { DocumentReaderView } from "@/components/reader/DocumentReaderView";
import { AutifyParticleLoader } from "@/components/shared/AutifyParticleLoader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function getShortScaleLabel(sc: Scale): string {
  const n = sc.nome.toLowerCase();
  const id = sc.id.toLowerCase();
  if (n.includes("pos") || id.includes("pos")) return "POS";
  if (n.includes("martin") || id.includes("martin")) return "San Martín";
  if (n.includes("sis") || id.includes("sis") || n.includes("supports intensity")) return "SIS";
  if (n.includes("autonomie") || n.includes("ogva") || id.includes("ogva")) return "OGVA";
  if (n.includes("sabs") || id.includes("sabs")) return "SABS";
  if (n.includes("funzioni di base") || n.includes("oso") || id.includes("oso")) return "OSO";
  return sc.nome;
}

const ATTACHMENT_EXTENSIONS = ["pdf", "docx", "txt", "csv"];
// Il server accetta richieste fino a 10 MB e l'allegato codificato pesa un terzo in più.
const MAX_ATTACHMENT_MB = 7;

interface MultidimensionalViewProps {
  patient: Patient;
  isAdmin: boolean;
  onBack: () => void;
  onStartEvaluation?: (scaleId?: string) => void;
}

const COMPARE_PALETTE = [
  "#F59E0B",
  "#10B981",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#EF4444",
];

const LOADING_MESSAGES = [
  "Inizializzazione modulo psicometrico...",
  "Elaborazione correlazioni POS e San Martín...",
  "Definizione del profilo di funzionamento...",
  "Generazione raccomandazioni psico-educative...",
  "Stesura della relazione educativa di sintesi tramite IA...",
];

const QDV_CANONICAL_DOMAINS: {
  key: string;
  label: string;
  codes: string[];
}[] = [
  { key: "SP", label: "Sviluppo Personale", codes: ["SP"] },
  { key: "AD", label: "Autodeterminazione", codes: ["AD", "AU"] },
  { key: "RI", label: "Relazioni Interpersonali", codes: ["RI"] },
  { key: "IS", label: "Inclusione Sociale", codes: ["IS"] },
  { key: "DI", label: "Diritti", codes: ["D", "DI"] },
  { key: "BE", label: "Benessere Emotivo", codes: ["BE"] },
  { key: "BF", label: "Benessere Fisico", codes: ["BF"] },
  { key: "BM", label: "Benessere Materiale", codes: ["BM"] },
];

function normalizeText(value?: string): string {
  return (value ?? "")
    .toLowerCase()
    .replaceAll("ì", "i")
    .replaceAll("í", "i")
    .replaceAll("à", "a")
    .replaceAll("á", "a")
    .replaceAll("è", "e")
    .replaceAll("é", "e")
    .replaceAll("ò", "o")
    .replaceAll("ó", "o")
    .replaceAll("ù", "u")
    .replaceAll("ú", "u")
    .replace(/[^a-z0-9]/g, "");
}

function classifyScaleKind(
  sc: Scale
): "pos" | "san_martin" | "sis" | "behavior" {
  const idN = normalizeText(sc.id);
  const nameN = normalizeText(sc.nome);
  if (idN.includes("sis") || nameN.includes("sis") || idN.includes("supportsintensity")) {
    return "sis";
  }
  if (idN.includes("sanmartin") || idN.includes("martin") || nameN.includes("sanmartin")) {
    return "san_martin";
  }
  if (
    idN.includes("sabs") ||
    idN.includes("odflab") ||
    idN.includes("behavior") ||
    idN.includes("comportament") ||
    idN.includes("autonomie") ||
    nameN.includes("sabs") ||
    nameN.includes("odflab")
  ) {
    return "behavior";
  }
  return "pos";
}

function computeNormalizedDomainPct(
  d: PsychometricDomainResult,
  kind: "pos" | "san_martin" | "sis" | "behavior"
): number {
  if (d.percentuale != null) {
    return Math.min(100, Math.max(0, Math.round(Number(d.percentuale))));
  }
  if (d.punteggio_standard != null) {
    return Math.min(
      100,
      Math.max(0, Math.round((Number(d.punteggio_standard) / 20) * 100))
    );
  }
  const direct = Number(d.punteggio_diretto ?? d.punteggio_grezzo ?? 0);
  const maxPerItem = kind === "san_martin" ? 4 : 3;
  const max = Math.max(1, (d.num_domande ?? 6) * maxPerItem);
  return Math.min(100, Math.max(0, Math.round((direct / max) * 100)));
}

function stripMarkdownForPreview(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/\n+/g, " ")
    .trim();
}

export function MultidimensionalView({
  patient,
  isAdmin,
  onBack,
  onStartEvaluation,
}: MultidimensionalViewProps) {
  const [loading, setLoading] = useState(true);
  const [scales, setScales] = useState<Scale[]>([]);
  const [histories, setHistories] = useState<
    Record<string, AggregatedEvaluation[]>
  >({});
  const [analyses, setAnalyses] = useState<
    Record<string, PsychometricAnalysis | null>
  >({});
  const [savedAiReports, setSavedAiReports] = useState<AiAnalysis[]>([]);
  const [capabilities, setCapabilities] = useState<AICapabilities | null>(null);
  const canApproveReports =
    isAdmin ||
    (getAuthSession()?.role === "educatore" &&
      capabilities?.can_analyze === true);

  // Navigazione interna
  const [selectedDetailScale, setSelectedDetailScale] =
    useState<Scale | null>(null);
  const [readerReport, setReaderReport] = useState<{
    id?: string;
    text: string;
  } | null>(null);

  // Confronto Multi-Scala ("compare_qdv") vs Singola Scala (scaleId) + Confronto Storico
  const [viewSelection, setViewSelection] = useState<string>("compare_qdv");
  const [compareMode, setCompareMode] = useState(false);
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);

  // AI Composer C5
  const [selectedEvalIds, setSelectedEvalIds] = useState<string[]>([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [aiNotes, setAiNotes] = useState("");
  const [attachment, setAttachment] = useState<AIAttachment | null>(null);
  const [attachmentTipOpen, setAttachmentTipOpen] = useState(false);
  const attachmentTipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [preview, setPreview] = useState<AIPreviewResponse | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [maskTerms, setMaskTerms] = useState<string[]>([]);
  const [keepTerms, setKeepTerms] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const mountedRef = useRef(true);
  const requestedAnalysesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (attachmentTipTimer.current) clearTimeout(attachmentTipTimer.current);
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [histScales, aiList, caps] = await Promise.all([
        autifyApi.getHistoricalScales(patient.id),
        autifyApi.getPatientAiAnalyses(patient.id),
        autifyApi.getAiCapabilities().catch(() => null),
      ]);
      setScales(histScales);
      setSavedAiReports(aiList);
      setCapabilities(caps);

      const nextHistories: Record<string, AggregatedEvaluation[]> = {};
      const nextAnalyses: Record<string, PsychometricAnalysis | null> = {};
      const defaultSelected: string[] = [];

      await Promise.all(
        histScales.map(async (sc) => {
          const hist = await autifyApi
            .getAggregatedEvaluationHistory(patient.id, sc.id)
            .catch(() => [] as AggregatedEvaluation[]);
          const sorted = [...hist].sort((a, b) =>
            b.data_compilazione.localeCompare(a.data_compilazione)
          );
          if (sorted.length > 0) {
            nextHistories[sc.id] = sorted;
            defaultSelected.push(sorted[0].id_valutazione);
            try {
              const an = await autifyApi.getEvaluationAnalysis(
                sorted[0].id_valutazione
              );
              nextAnalyses[sorted[0].id_valutazione] = an;
            } catch {
              nextAnalyses[sorted[0].id_valutazione] = null;
            }
          }
        })
      );

      setScales(histScales.filter((sc) => (nextHistories[sc.id]?.length ?? 0) > 0));
      setHistories(nextHistories);
      setAnalyses(nextAnalyses);
      setSelectedEvalIds(defaultSelected);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore nel caricamento del profilo multidimensionale."
      );
    } finally {
      setLoading(false);
    }
  }, [patient.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!analyzing) return;
    const t = setInterval(() => {
      setLoadingMsgIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 2500);
    return () => clearInterval(t);
  }, [analyzing]);

  const posScale = useMemo(
    () => scales.find((s) => classifyScaleKind(s) === "pos") ?? null,
    [scales]
  );
  const sanMartinScale = useMemo(
    () => scales.find((s) => classifyScaleKind(s) === "san_martin") ?? null,
    [scales]
  );
  const canComparePosAndSm = Boolean(posScale && sanMartinScale);

  useEffect(() => {
    if (!loading && scales.length > 0) {
      if (canComparePosAndSm) {
        setViewSelection((prev) =>
          prev === "compare_qdv" || scales.some((s) => s.id === prev)
            ? prev
            : "compare_qdv"
        );
      } else {
        setViewSelection((prev) =>
          scales.some((s) => s.id === prev) ? prev : scales[0].id
        );
      }
    }
  }, [loading, scales, canComparePosAndSm]);

  const handleAttachmentChange = (file: File | null) => {
    if (!file) {
      setAttachment(null);
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ATTACHMENT_EXTENSIONS.includes(ext)) {
      toast.error(
        "Si possono allegare solo PDF con testo, Word (.docx), TXT o CSV. Foto e scansioni non si possono anonimizzare."
      );
      return;
    }
    if (file.size > MAX_ATTACHMENT_MB * 1024 * 1024) {
      toast.error(`L'allegato supera il limite massimo di ${MAX_ATTACHMENT_MB} MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      setAttachment({
        filename: file.name,
        extension: ext,
        data_base64: base64,
      });
      setAttachmentTipOpen(true);
      if (attachmentTipTimer.current) clearTimeout(attachmentTipTimer.current);
      attachmentTipTimer.current = setTimeout(
        () => setAttachmentTipOpen(false),
        8000
      );
    };
    reader.readAsDataURL(file);
  };

  const buildAiRequest = (
    mask: string[],
    keep: string[]
  ): AIAnalyzeRequest => ({
    id_paziente: patient.id,
    evaluation_ids: selectedEvalIds,
    history_report_ids: selectedHistoryIds,
    external_content_confirmed: false,
    notes: aiNotes.trim() || undefined,
    attachment: attachment ?? undefined,
    mask_terms: mask,
    keep_terms: keep,
  });

  const loadPreview = async (mask: string[], keep: string[]) => {
    setPreviewing(true);
    try {
      setPreview(await autifyApi.previewAiText(buildAiRequest(mask, keep)));
      setMaskTerms(mask);
      setKeepTerms(keep);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Impossibile preparare il testo anonimizzato."
      );
    } finally {
      setPreviewing(false);
    }
  };

  const handleGenerate = async () => {
    if (selectedEvalIds.length === 0) {
      toast.warning("Seleziona almeno una valutazione fonte.");
      return;
    }
    // I testi liberi partono solo dopo aver controllato l'anteprima anonimizzata.
    if (aiNotes.trim() || attachment || selectedHistoryIds.length > 0) {
      await loadPreview([], []);
      return;
    }
    await handleRunAi();
  };

  const handleRunAi = async (previewHash?: string) => {
    setPreview(null);
    setAnalyzing(true);
    try {
      const res = await autifyApi.analyzeWithAi({
        ...buildAiRequest(maskTerms, keepTerms),
        external_content_confirmed: Boolean(previewHash),
        preview_hash: previewHash,
      });

      if (res.job_id) {
        let done = false;
        while (!done && mountedRef.current) {
          await new Promise((r) => setTimeout(r, 3000));
          if (!mountedRef.current) return;
          const job = await autifyApi.getAiJob(res.job_id);
          if (job.status === "completed") {
            done = true;
            toast.success("Relazione educativa IA generata in bozza!");
            await loadAll();
          } else if (job.status === "failed") {
            throw new Error(job.error_message || "Elaborazione IA fallita.");
          }
        }
      } else {
        toast.success("Relazione educativa IA completata!");
        await loadAll();
      }
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Errore durante l'elaborazione IA."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleApproveReport = async (report: AiAnalysis) => {
    try {
      await autifyApi.approveAiAnalysis(report.id, report.report_hash);
      toast.success("Relazione educativa approvata!");
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Impossibile approvare la relazione."
      );
    }
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await autifyApi.deleteAiAnalysis(id);
      toast.success("Relazione eliminata.");
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore eliminazione."
      );
    }
  };

  const handleSaveReportNote = async (id: string) => {
    try {
      await autifyApi.updateAiAnalysis(id, editingNoteText);
      toast.success("Note della relazione aggiornate.");
      setEditingNoteId(null);
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore aggiornamento note."
      );
    }
  };

  const handleExportAiPdf = async (analysisId: string) => {
    setExportingPdfId(analysisId);
    try {
      await autifyApi.downloadAiAnalysisPdf(
        analysisId,
        `relazione_${patient.cognome}_${analysisId}.pdf`
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore download PDF IA."
      );
    } finally {
      setExportingPdfId(null);
    }
  };

  // Confronto Multi-Scala (POS vs San Martín sugli 8 domini QdV normalizzati 0–100%)
  const crossComparison = useMemo(() => {
    if (!posScale || !sanMartinScale) return null;
    const posLatest = histories[posScale.id]?.[0];
    const smLatest = histories[sanMartinScale.id]?.[0];
    if (!posLatest || !smLatest) return null;

    const posAn = analyses[posLatest.id_valutazione];
    const smAn = analyses[smLatest.id_valutazione];

    const resolveDomainPct = (
      evalDoc: AggregatedEvaluation,
      an: PsychometricAnalysis | null | undefined,
      codes: string[],
      kind: "pos" | "san_martin"
    ): number => {
      const fromAnalysis = an?.domini?.find((d) => codes.includes(d.codice));
      if (fromAnalysis) {
        return computeNormalizedDomainPct(fromAnalysis, kind);
      }
      const fromAgg = evalDoc.domini.find((d) => codes.includes(d.codice));
      if (!fromAgg) return 0;
      const maxPerItem = kind === "san_martin" ? 4 : 3;
      const max = Math.max(1, fromAgg.num_domande * maxPerItem);
      return Math.min(
        100,
        Math.max(0, Math.round((fromAgg.punteggio_totale / max) * 100))
      );
    };

    const metrics = QDV_CANONICAL_DOMAINS.map((c) => ({
      key: c.key,
      label: c.key,
    }));
    const posValues: Record<string, number> = {};
    const smValues: Record<string, number> = {};
    const groupedBars: {
      name: string;
      fullName: string;
      pos: number;
      san_martin: number;
    }[] = [];

    for (const c of QDV_CANONICAL_DOMAINS) {
      const pVal = resolveDomainPct(posLatest, posAn, c.codes, "pos");
      const sVal = resolveDomainPct(smLatest, smAn, c.codes, "san_martin");
      posValues[c.key] = pVal;
      smValues[c.key] = sVal;
      groupedBars.push({
        name: c.key,
        fullName: c.label,
        pos: pVal,
        san_martin: sVal,
      });
    }

    return {
      metrics,
      radarData: [
        { label: "Scala POS", color: "#3B63F6", values: posValues },
        { label: "Scala San Martín", color: "#F59E0B", values: smValues },
      ],
      groupedBars,
    };
  }, [posScale, sanMartinScale, histories, analyses]);

  // Singola Scala selezionata (con supporto Confronto Storico)
  const selectedScale = useMemo(
    () => scales.find((s) => s.id === viewSelection) ?? scales[0] ?? null,
    [scales, viewSelection]
  );

  // Reset/preselect historical comparison when patient, scale, or compareMode changes
  useEffect(() => {
    if (!selectedScale) {
      setSelectedCompareIds([]);
      return;
    }
    const hist = histories[selectedScale.id] ?? [];
    if (!compareMode || hist.length < 2) {
      setSelectedCompareIds([]);
      return;
    }
    const validPrevIds = new Set(hist.slice(1).map((ev) => ev.id_valutazione));
    setSelectedCompareIds((prev) => {
      const kept = prev.filter((id) => validPrevIds.has(id));
      return kept.length > 0 ? kept : [hist[1].id_valutazione];
    });
  }, [patient.id, selectedScale, histories, compareMode]);

  // Il confronto usa la stessa analisi (stessa unità di misura) per ogni data:
  // carica quella delle valutazioni precedenti solo quando vengono selezionate.
  useEffect(() => {
    if (!compareMode) return;
    for (const id of selectedCompareIds) {
      if (id in analyses || requestedAnalysesRef.current.has(id)) continue;
      requestedAnalysesRef.current.add(id);
      autifyApi
        .getEvaluationAnalysis(id)
        .catch(() => null)
        .then((an) => {
          requestedAnalysesRef.current.delete(id);
          if (mountedRef.current) {
            setAnalyses((prev) => ({ ...prev, [id]: an }));
          }
        });
    }
  }, [compareMode, selectedCompareIds, analyses]);

  const singleScaleProfile = useMemo(() => {
    if (!selectedScale) return null;
    const hist = histories[selectedScale.id] ?? [];
    const latest = hist[0];
    const latestAn = latest ? analyses[latest.id_valutazione] : null;
    const kind = classifyScaleKind(selectedScale);
    const domains = latestAn?.domini ?? [];

    if (domains.length === 0) {
      return {
        scale: selectedScale,
        analysis: latestAn,
        radarMetrics: [],
        radarData: [],
        domainChips: [],
        previousEvaluations: [] as {
          id: string;
          date: string;
          label: string;
        }[],
      };
    }

    const metrics = domains.map((d) => ({ key: d.codice, label: d.codice }));
    const currentValues: Record<string, number> = {};
    const domainChips: { code: string; label: string; value: number; pct: number }[] =
      [];

    for (const d of domains) {
      const pct = computeNormalizedDomainPct(d, kind);
      currentValues[d.codice] = pct;
      domainChips.push({
        code: d.codice,
        label: d.etichetta,
        value: Number(
          d.punteggio_standard ?? d.punteggio_diretto ?? d.punteggio_grezzo ?? 0
        ),
        pct,
      });
    }

    const latestDate = latest?.data_compilazione?.slice(0, 10) ?? "";
    const series = [
      {
        label: latestDate ? `Ultima (${latestDate})` : `${selectedScale.nome} (Ultima)`,
        color: "#3B63F6",
        values: currentValues,
      },
    ];

    const prevList = hist.slice(1);
    const dateCounts = new Map<string, number>();
    for (const ev of prevList) {
      const d = ev.data_compilazione.slice(0, 10);
      dateCounts.set(d, (dateCounts.get(d) ?? 0) + 1);
    }

    const previousEvaluations = prevList.map((ev) => {
      const d = ev.data_compilazione.slice(0, 10);
      const isDuplicateDate = (dateCounts.get(d) ?? 0) > 1;
      const op = ev.nome_operatore ? ` · ${ev.nome_operatore}` : "";
      const shortId = ` · #${ev.id_valutazione.slice(0, 6)}`;
      return {
        id: ev.id_valutazione,
        date: d,
        label: isDuplicateDate ? `${d}${op}${shortId}` : d,
      };
    });

    if (compareMode && prevList.length > 0 && selectedCompareIds.length > 0) {
      const selectedSet = new Set(selectedCompareIds);
      let colorIdx = 0;
      for (const prevEval of prevList) {
        if (!selectedSet.has(prevEval.id_valutazione)) continue;
        const prevAn = analyses[prevEval.id_valutazione];
        // Mai ripiegare sui punteggi grezzi: non sono confrontabili con quelli standard.
        if (!prevAn?.domini?.length) continue;
        const prevValues: Record<string, number> = {};
        for (const dom of prevAn.domini) {
          prevValues[dom.codice] = computeNormalizedDomainPct(dom, kind);
        }
        const meta = previousEvaluations.find((p) => p.id === prevEval.id_valutazione);
        series.push({
          label: meta?.label ?? prevEval.data_compilazione.slice(0, 10),
          color: COMPARE_PALETTE[colorIdx % COMPARE_PALETTE.length],
          values: prevValues,
        });
        colorIdx += 1;
      }
    }

    return {
      scale: selectedScale,
      analysis: latestAn,
      radarMetrics: metrics,
      radarData: series,
      domainChips,
      previousEvaluations,
    };
  }, [selectedScale, histories, analyses, compareMode, selectedCompareIds]);

  const { qdvScales, behaviorScales } = useMemo(() => {
    const qdv: Scale[] = [];
    const beh: Scale[] = [];
    for (const sc of scales) {
      if (classifyScaleKind(sc) === "behavior") {
        beh.push(sc);
      } else {
        qdv.push(sc);
      }
    }
    return { qdvScales: qdv, behaviorScales: beh };
  }, [scales]);

  if (selectedDetailScale) {
    return (
      <EvaluationDetailView
        patient={patient}
        scale={selectedDetailScale}
        isAdmin={isAdmin}
        onBack={() => {
          setSelectedDetailScale(null);
          loadAll();
        }}
      />
    );
  }

  if (readerReport) {
    return (
      <DocumentReaderView
        patient={patient}
        report={readerReport.text}
        isExportingPdf={Boolean(
          readerReport.id && exportingPdfId === readerReport.id
        )}
        onExportPdf={() => {
          if (readerReport.id) handleExportAiPdf(readerReport.id);
        }}
        onBack={() => setReaderReport(null)}
      />
    );
  }

  const initials =
    `${(patient.cognome?.[0] ?? "").toUpperCase()}${
      (patient.nome?.[0] ?? "").toUpperCase()
    }` || "UT";

  const totalCompilations = Object.values(histories).reduce(
    (acc, list) => acc + (list?.length ?? 0),
    0
  );

  let latestCompilationDate: string | null = null;
  for (const list of Object.values(histories)) {
    const d = list?.[0]?.data_compilazione?.slice(0, 10) ?? "";
    if (d && (!latestCompilationDate || d > latestCompilationDate)) {
      latestCompilationDate = d;
    }
  }

  const renderScaleCard = (sc: Scale) => {
    const hist = histories[sc.id] ?? [];
    const latest = hist[0];
    const an = latest ? analyses[latest.id_valutazione] : null;
    const kind = classifyScaleKind(sc);

    return (
      <div
        key={sc.id}
        className="rounded-2xl border border-border/80 bg-white/70 dark:bg-white/5 p-4 flex flex-col justify-between gap-3 transition-colors hover:bg-white dark:hover:bg-white/10"
      >
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-extrabold text-foreground leading-snug">
              {sc.nome}{" "}
              <span className="ml-1 inline-flex items-center rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary">
                v{sc.version ?? 1}
              </span>
            </h3>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                kind === "sis"
                  ? "bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-500/40"
                  : kind === "san_martin"
                    ? "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/40"
                    : kind === "behavior"
                      ? "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-200/80 dark:border-violet-500/40"
                      : "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-500/40"
              }`}
            >
              {kind === "san_martin"
                ? "San Martín"
                : kind === "sis"
                  ? "SIS"
                  : kind === "behavior"
                    ? "Adattivo"
                    : "QdV"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {hist.length} compilazion{hist.length === 1 ? "e" : "i"}
            {latest ? ` · Ultima: ${latest.data_compilazione.slice(0, 10)}` : ""}
          </p>
          {an && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {an.indice_qv != null && (
                <Badge variant="secondary" className="text-[10px]">
                  Indice QdV: {an.indice_qv}
                </Badge>
              )}
              {an.indice_sis != null && (
                <Badge variant="secondary" className="text-[10px]">
                  Indice SIS: {an.indice_sis}
                </Badge>
              )}
              {an.percentile != null && (
                <Badge variant="outline" className="text-[10px] bg-white dark:bg-white/5">
                  {an.percentile}° perc.
                </Badge>
              )}
              {an.totali_pos && (
                <Badge variant="outline" className="text-[10px] bg-white dark:bg-white/5">
                  Totale {an.totali_pos.punteggio} / {an.totali_pos.massimo}
                </Badge>
              )}
              {an.avviso_punteggi && (
                <Badge variant="outline" title={an.avviso_punteggi} className="border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300">
                  Punteggi da verificare
                </Badge>
              )}
              {an.validation_status === "invalid_or_incomplete" && (
                <Badge variant="destructive" className="text-[10px]">
                  Verifica richiesta
                </Badge>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSelectedDetailScale(sc)}
            className="flex-1 gap-1.5 rounded-xl bg-white dark:bg-card text-xs font-bold hover:bg-primary/5 hover:text-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Apri Dettaglio
          </Button>
          {onStartEvaluation && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onStartEvaluation(sc.id)}
              title={`Avvia nuova compilazione ${sc.nome} per ${patient.cognome} ${patient.nome}`}
              className="gap-1 rounded-xl bg-white dark:bg-card text-xs font-bold text-primary border-primary/30 hover:bg-primary hover:text-white"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              Compila
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1640px] space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      {/* Header Compatto con Foto Utente & Metriche Sintetiche */}
      <div className="autify-surface-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="gap-1.5 rounded-xl shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Utenza
          </Button>
          {patient.foto_url ? (
            <img
              src={patient.foto_url}
              alt={`${patient.cognome} ${patient.nome}`}
              className="h-14 w-14 shrink-0 rounded-2xl object-cover border border-white/80 dark:border-white/15 shadow-sm"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-base font-extrabold text-white shadow-sm">
              {initials}
            </div>
          )}
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-extrabold text-foreground truncate">
              {patient.cognome} {patient.nome}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>ID: {patient.id}</span>
              {patient.data_nascita && <span>· Nato il {patient.data_nascita}</span>}
              {patient.operatore_referente && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/90 dark:border-indigo-500/35 bg-indigo-50/90 dark:bg-indigo-500/15 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  <UserCheck className="h-3 w-3" />
                  Referente: {patient.operatore_referente}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="rounded-xl border border-border/80 bg-secondary/50 px-3 py-1.5 font-bold text-foreground">
              {scales.length} scale · {totalCompilations} compilazioni
            </span>
            {latestCompilationDate && (
              <span className="rounded-xl border border-border/80 bg-secondary/50 px-3 py-1.5 font-semibold text-muted-foreground">
                Ultima: <strong className="text-foreground">{latestCompilationDate}</strong>
              </span>
            )}
          </div>
          {onStartEvaluation && (
            <Button
              size="sm"
              onClick={() => onStartEvaluation()}
              className="ms-btn-shine gap-1.5 rounded-xl font-bold"
            >
              <FilePlus2 className="h-4 w-4" />
              Nuova Valutazione
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="autify-surface-card p-10 text-center text-sm text-muted-foreground">
          Caricamento profilo multidimensionale...
        </div>
      ) : (
        <Tabs defaultValue="profilo" className="space-y-5">
          <TabsList className="flex flex-wrap h-auto group-data-[orientation=horizontal]/tabs:h-auto gap-1.5 rounded-2xl border border-border bg-card/85 backdrop-blur-xl p-1.5 shadow-xs">
            <TabsTrigger value="profilo" className="gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
              <Layers className="h-3.5 w-3.5" />
              Profilo &amp; Confronto
            </TabsTrigger>
            <TabsTrigger value="scale" className="gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
              <ClipboardList className="h-3.5 w-3.5" />
              Scale Compilate ({scales.length})
            </TabsTrigger>
            <TabsTrigger value="ai" className="gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5" />
              Relazioni IA ({savedAiReports.length})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: PROFILO DOMINI & CONFRONTO STORICO / MULTI-SCALA */}
          <TabsContent value="profilo">
            {scales.length > 0 ? (
              <div className="autify-surface-card p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
                      <Layers className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-foreground">
                        {viewSelection === "compare_qdv" && crossComparison
                          ? "Confronto Domini Comuni — Qualità della Vita (POS vs San Martín)"
                          : `Profilo Domini — ${selectedScale?.nome ?? "Scala"}`}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {viewSelection === "compare_qdv" && crossComparison
                          ? "Confronto diretto normalizzato (0–100%) tra scale sugli stessi domini QdV"
                          : "Seleziona una scala o attiva il confronto storico delle valutazioni"}
                      </p>
                    </div>
                  </div>

                  {viewSelection !== "compare_qdv" && (() => {
                    const canCompareHistory =
                      Boolean(selectedScale) &&
                      (histories[selectedScale!.id]?.length ?? 0) > 1;
                    return (
                      <Button
                        variant={compareMode && canCompareHistory ? "default" : "outline"}
                        size="sm"
                        disabled={!canCompareHistory}
                        title={
                          canCompareHistory
                            ? "Confronta l'ultima valutazione con le precedenti"
                            : "Servono almeno 2 compilazioni della stessa scala per confrontare lo storico"
                        }
                        onClick={() => {
                          setCompareMode((prev) => {
                            const next = !prev;
                            if (next && selectedScale) {
                              const hist = histories[selectedScale.id] ?? [];
                              setSelectedCompareIds(
                                hist.length > 1 ? [hist[1].id_valutazione] : []
                              );
                            } else {
                              setSelectedCompareIds([]);
                            }
                            return next;
                          });
                        }}
                        className={
                          compareMode && canCompareHistory
                            ? "gap-1.5 rounded-xl font-bold shadow-xs"
                            : "gap-1.5 rounded-xl bg-white/80 dark:bg-card font-bold"
                        }
                      >
                        <GitCompare className="h-4 w-4" />
                        {compareMode && canCompareHistory
                          ? "Confronto Storico Attivo"
                          : "Confronta Storico"}
                      </Button>
                    );
                  })()}
                </div>

                {/* Selettore Modalità Confronto / Scala compatto */}
                <div className="flex flex-wrap gap-1.5">
                  {canComparePosAndSm && (
                    <button
                      type="button"
                      onClick={() => setViewSelection("compare_qdv")}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all ${
                        viewSelection === "compare_qdv"
                          ? "border-primary bg-primary text-white shadow-xs"
                          : "border-border bg-white/80 dark:bg-card text-foreground hover:bg-white dark:hover:bg-secondary"
                      }`}
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                      Compara POS &amp; San Martín
                    </button>
                  )}
                  {scales.map((sc) => {
                    const active = viewSelection === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        title={sc.nome}
                        onClick={() => setViewSelection(sc.id)}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all ${
                          active
                            ? "border-primary bg-primary/10 text-primary ring-2 ring-primary/20"
                            : "border-border bg-white/80 dark:bg-card text-muted-foreground hover:bg-white dark:hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        {getShortScaleLabel(sc)}
                      </button>
                    );
                  })}
                </div>

                {/* Vista 1: Confronto Multi-Scala POS vs San Martín */}
                {viewSelection === "compare_qdv" && crossComparison ? (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-bold">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full bg-[#3B63F6]" />
                        Scala POS (Auto/Etero)
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full bg-[#F59E0B]" />
                        Scala San Martín (Osservativa)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
                      <div className="lg:col-span-5 flex justify-center">
                        <RadarChart
                          data={crossComparison.radarData}
                          metrics={crossComparison.metrics}
                          size={280}
                        >
                          <RadarGrid />
                          <RadarAxis />
                          <RadarLabels />
                          <RadarArea index={0} />
                          <RadarArea index={1} />
                        </RadarChart>
                      </div>
                      <div className="lg:col-span-7 w-full">
                        <BarChart
                          data={crossComparison.groupedBars}
                          xDataKey="name"
                          aspectRatio="auto"
                          className="h-[250px] w-full"
                          margin={{ top: 12, right: 10, bottom: 32, left: 36 }}
                        >
                          <Grid
                            horizontal
                            numTicksRows={4}
                            strokeDasharray="3,4"
                            strokeOpacity={0.65}
                          />
                          <YAxis
                            numTicks={4}
                            formatValue={(v) => `${Math.round(v)}%`}
                          />
                          <Bar dataKey="pos" fill="#3B63F6" lineCap={8} />
                          <Bar dataKey="san_martin" fill="#F59E0B" lineCap={8} />
                          <BarXAxis />
                          <ChartTooltip showCrosshair={false} />
                        </BarChart>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200/80 dark:border-blue-500/40 bg-blue-50/70 dark:bg-blue-500/15 p-3.5 text-xs text-blue-950 dark:text-blue-300">
                      <Info className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-300 mt-0.5" />
                      <p className="leading-relaxed">
                        I punteggi di ciascun dominio (compresi{" "}
                        <strong>AD/AU · Autodeterminazione</strong> e{" "}
                        <strong>D/DI · Diritti</strong>) sono normalizzati in
                        percentuale (0–100%) per consentire il confronto diretto
                        tra scale con pesi e tabelle differenti.
                      </p>
                    </div>
                  </div>
                ) : singleScaleProfile &&
                  singleScaleProfile.radarMetrics.length >= 3 ? (
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-center">
                    <div className="lg:col-span-6 flex flex-col items-center gap-3">
                      <RadarChart
                        data={singleScaleProfile.radarData}
                        metrics={singleScaleProfile.radarMetrics}
                        size={285}
                      >
                        <RadarGrid />
                        <RadarAxis />
                        <RadarLabels />
                        {singleScaleProfile.radarData.map((_, idx) => (
                          <RadarArea key={idx} index={idx} />
                        ))}
                      </RadarChart>

                      {/* Legenda serie attive */}
                      <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold">
                        {singleScaleProfile.radarData.map((s) => (
                          <span key={s.label} className="inline-flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: s.color }}
                            />
                            <span className="text-foreground">{s.label}</span>
                          </span>
                        ))}
                      </div>

                      {/* Selettore multiplo valutazioni precedenti */}
                      {compareMode &&
                        singleScaleProfile.previousEvaluations.length > 0 && (
                          <div className="w-full rounded-2xl border border-border/80 bg-secondary/40 p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                              <span>
                                Valutazioni precedenti da confrontare (
                                {selectedCompareIds.length}/
                                {singleScaleProfile.previousEvaluations.length})
                              </span>
                              {selectedCompareIds.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedCompareIds([])}
                                  className="text-primary hover:underline normal-case font-semibold"
                                >
                                  Deseleziona tutte
                                </button>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {singleScaleProfile.previousEvaluations.map((ev) => {
                                const checked = selectedCompareIds.includes(ev.id);
                                return (
                                  <label
                                    key={ev.id}
                                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                      checked
                                        ? "border-primary/50 bg-primary/10 text-foreground"
                                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    <Checkbox
                                      checked={checked}
                                      onCheckedChange={(v) => {
                                        setSelectedCompareIds((prev) =>
                                          v
                                            ? prev.includes(ev.id)
                                              ? prev
                                              : [...prev, ev.id]
                                            : prev.filter((id) => id !== ev.id)
                                        );
                                      }}
                                    />
                                    <span>
                                      {ev.label}
                                      {checked && !(ev.id in analyses) && " · caricamento…"}
                                      {checked &&
                                        ev.id in analyses &&
                                        !analyses[ev.id]?.domini?.length &&
                                        " · non confrontabile"}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                    </div>
                    <div className="lg:col-span-6 space-y-2">
                      {singleScaleProfile.domainChips.map((dc) => (
                        <div
                          key={dc.code}
                          className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-white/75 dark:bg-white/5 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-extrabold text-primary mr-1.5">
                              {dc.code}
                            </span>
                            <span className="font-medium text-foreground truncate">
                              {dc.label}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono font-bold text-foreground tabular-nums">
                            {dc.value}{" "}
                            <span className="text-muted-foreground font-normal">
                              ({dc.pct}%)
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Nessun profilo domini disponibile per la scala selezionata (apri
                    il dettaglio per verificare eventuali risposte mancanti).
                  </p>
                )}
              </div>
            ) : (
              <div className="autify-surface-card p-8 text-center text-sm text-muted-foreground">
                Nessuna valutazione registrata per questo utente.
              </div>
            )}
          </TabsContent>

          {/* TAB 2: SCALE COMPILATE RAGGRUPPATE PER AREA */}
          <TabsContent value="scale">
            <div className="autify-surface-card p-6 space-y-5">
              <h2 className="text-base font-extrabold text-foreground">
                Scale Compilate ({scales.length})
              </h2>
              {scales.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nessuna valutazione registrata per questo utente.
                </p>
              ) : (
                <div className="space-y-6">
                  {qdvScales.length > 0 && (
                    <div className="space-y-3">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                        Qualità della Vita &amp; Sostegni ({qdvScales.length})
                      </p>
                      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                        {qdvScales.map(renderScaleCard)}
                      </div>
                    </div>
                  )}
                  {behaviorScales.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-border/70">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-violet-700 dark:text-violet-400">
                        Comportamento Adattivo &amp; Autonomie (
                        {behaviorScales.length})
                      </p>
                      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                        {behaviorScales.map(renderScaleCard)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </TabsContent>

          {/* TAB 3: WORKSPACE ANALISI EDUCATIVA IA & STORICO RELAZIONI */}
          <TabsContent value="ai">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              <div className="autify-surface-card p-6 space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  <h2 className="text-base font-extrabold text-foreground">
                    Analisi Educativa IA
                  </h2>
                </div>
                {capabilities && (
                  <Badge variant="secondary" className="text-[11px]">
                    {capabilities.active_provider} ·{" "}
                    {capabilities[capabilities.active_provider]?.model || "default"}
                  </Badge>
                )}
              </div>

              {analyzing ? (
                <div className="flex flex-col items-center justify-center py-2 space-y-4">
                  <AutifyParticleLoader
                    mode="orb"
                    height={175}
                    ariaLabel="Intelligenza Artificiale in elaborazione"
                  />
                  <AILoadingState
                    collapseWhenDone={false}
                    steps={LOADING_MESSAGES.map<AgentStep>((label, idx) => ({
                      id: `ai-step-${idx}`,
                      label,
                      status:
                        idx < loadingMsgIdx
                          ? "done"
                          : idx === loadingMsgIdx
                            ? "running"
                            : "pending",
                    }))}
                    className="w-full"
                  />
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-muted-foreground">
                      Fonti canoniche selezionate ({selectedEvalIds.length})
                    </span>
                    <div className="max-h-36 overflow-y-auto space-y-1.5 rounded-xl border border-border bg-white/60 dark:bg-white/5 p-2.5">
                      {scales.map((sc) => {
                        const latest = histories[sc.id]?.[0];
                        if (!latest) return null;
                        const checked = selectedEvalIds.includes(
                          latest.id_valutazione
                        );
                        return (
                          <label
                            key={latest.id_valutazione}
                            className="flex items-center gap-2 text-xs font-medium cursor-pointer"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(v) =>
                                setSelectedEvalIds((prev) =>
                                  v
                                    ? [...prev, latest.id_valutazione]
                                    : prev.filter(
                                        (id) => id !== latest.id_valutazione
                                      )
                                )
                              }
                            />
                            <span className="truncate">
                              {sc.nome} ({latest.data_compilazione.slice(0, 10)})
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {savedAiReports.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-muted-foreground">
                        Relazioni pregresse nel contesto (
                        {selectedHistoryIds.length})
                      </span>
                      <div className="max-h-28 overflow-y-auto space-y-1.5 rounded-xl border border-border bg-white/60 dark:bg-white/5 p-2.5">
                        {savedAiReports.map((rep) => {
                          const checked = selectedHistoryIds.includes(rep.id);
                          return (
                            <label
                              key={rep.id}
                              className="flex items-center gap-2 text-xs font-medium cursor-pointer"
                            >
                              <Checkbox
                                checked={checked}
                                disabled={rep.review_status !== "approved"}
                                onCheckedChange={(v) =>
                                  setSelectedHistoryIds((prev) =>
                                    v
                                      ? [...prev, rep.id]
                                      : prev.filter((id) => id !== rep.id)
                                  )
                                }
                              />
                              <span className="truncate">
                                Relazione del {rep.timestamp.slice(0, 10)} (
                                {rep.review_status === "approved"
                                  ? "Approvata"
                                  : "Da approvare"}
                                )
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <Textarea
                    value={aiNotes}
                    onChange={(e) => setAiNotes(e.target.value)}
                    placeholder="Note educative aggiuntive per contestualizzare la relazione..."
                    rows={3}
                    className="rounded-xl bg-white/75 dark:bg-white/5"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <TooltipProvider>
                      <Tooltip
                        open={attachmentTipOpen}
                        onOpenChange={setAttachmentTipOpen}
                      >
                        <TooltipTrigger asChild>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white/80 dark:bg-white/5 px-3 py-1.5 text-xs font-semibold hover:bg-white dark:hover:bg-white/10">
                            <Paperclip className="h-3.5 w-3.5" />
                            <span>
                              {attachment?.filename ??
                                `Allega PDF, Word, TXT o CSV (max ${MAX_ATTACHMENT_MB} MB)`}
                            </span>
                            <Info className="h-3.5 w-3.5 text-muted-foreground" />
                            <input
                              type="file"
                              accept=".pdf,.docx,.txt,.csv"
                              className="sr-only"
                              onChange={(e) => {
                                handleAttachmentChange(
                                  e.target.files?.[0] ?? null
                                );
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </TooltipTrigger>
                        <TooltipContent
                          side="top"
                          sideOffset={6}
                          className="max-w-72"
                        >
                          I dati del documento vengono anonimizzati prima
                          dell&apos;invio all&apos;IA e il file originale non parte.
                          Potrai controllare il testo prima di confermare.
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    {attachment && (
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        className="text-xs text-red-600 dark:text-red-300 font-semibold"
                      >
                        Rimuovi allegato
                      </button>
                    )}
                  </div>

                  {preview && (
                    <AnonymizationPreview
                      preview={preview}
                      maskTerms={maskTerms}
                      keepTerms={keepTerms}
                      busy={previewing}
                      onTermsChange={loadPreview}
                      onCancel={() => setPreview(null)}
                      onConfirm={() => handleRunAi(preview.preview_hash)}
                    />
                  )}

                  <Button
                    onClick={handleGenerate}
                    disabled={
                      previewing ||
                      (capabilities !== null && !capabilities.can_analyze)
                    }
                    className="w-full gap-2 rounded-xl font-bold"
                  >
                    <Sparkles className="h-4 w-4" />
                    {previewing
                      ? "Preparo il testo anonimizzato..."
                      : "Genera Relazione Educativa IA"}
                  </Button>
                </>
              )}
            </div>

            {/* Storico Relazioni IA */}
            <div className="autify-surface-card p-6 space-y-3 lg:col-span-7">
              <h2 className="text-base font-extrabold text-foreground">
                Relazioni Educative ({savedAiReports.length})
              </h2>
              {savedAiReports.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Nessuna relazione educativa salvata.
                </p>
              ) : (
                <div className="space-y-3">
                  {savedAiReports.map((rep) => {
                    // Anche le relazioni salvate da versioni precedenti vanno approvate.
                    const isApproved = rep.review_status === "approved";
                    return (
                      <div
                        key={rep.id}
                        className="rounded-2xl border border-border/80 bg-white/70 dark:bg-white/5 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-foreground">
                            {rep.timestamp.slice(0, 10)}
                          </span>
                          <Badge variant={isApproved ? "default" : "secondary"}>
                            {isApproved
                              ? "Approvata"
                              : rep.review_status === "draft"
                                ? "Bozza"
                                : "Da approvare"}
                          </Badge>
                        </div>
                        <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                          {stripMarkdownForPreview(rep.report)}
                        </p>
                        {rep.evaluations_used.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {rep.evaluations_used.map((evId) => (
                              <Badge
                                key={evId}
                                variant="outline"
                                className="text-[10px] font-mono bg-white dark:bg-white/5"
                              >
                                Fonte: {evId.slice(0, 10)}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {editingNoteId === rep.id ? (
                          <div className="space-y-2 pt-1">
                            <Textarea
                              value={editingNoteText}
                              onChange={(e) => setEditingNoteText(e.target.value)}
                              rows={2}
                              className="rounded-xl text-xs bg-white dark:bg-white/5"
                              placeholder="Note educative sulla relazione..."
                            />
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                onClick={() => handleSaveReportNote(rep.id)}
                                className="h-7 gap-1 rounded-lg text-xs font-bold"
                              >
                                <Save className="h-3 w-3" />
                                Salva Nota
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingNoteId(null)}
                                className="h-7 rounded-lg text-xs"
                              >
                                Annulla
                              </Button>
                            </div>
                          </div>
                        ) : (
                          rep.notes && (
                            <p className="rounded-lg bg-white/80 dark:bg-white/5 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                              Note: {rep.notes}
                            </p>
                          )
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setReaderReport({ id: rep.id, text: rep.report })
                            }
                            className="gap-1 rounded-xl text-xs font-bold bg-white dark:bg-white/5"
                          >
                            <BookOpenCheck className="h-3.5 w-3.5" />
                            Leggi
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={exportingPdfId === rep.id}
                            onClick={() => handleExportAiPdf(rep.id)}
                            className="gap-1 rounded-xl text-xs bg-white dark:bg-white/5"
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </Button>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingNoteId(rep.id);
                                setEditingNoteText(rep.notes ?? "");
                              }}
                              className="gap-1 rounded-xl text-xs bg-white dark:bg-white/5"
                            >
                              <Pencil className="h-3 w-3" />
                              Note
                            </Button>
                          )}
                          {canApproveReports && !isApproved && (
                            <Button
                              size="sm"
                              onClick={() => handleApproveReport(rep)}
                              className="gap-1 rounded-xl text-xs font-bold"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approva relazione
                            </Button>
                          )}
                          {isAdmin && (
                            <HoldButton
                              variant="red"
                              holdDuration={1100}
                              holdingLabel="Tieni premuto..."
                              completeLabel="Eliminato"
                              onHoldComplete={() => handleDeleteReport(rep.id)}
                              className="h-8 min-w-0 px-2.5 text-xs ml-auto"
                            >
                              Elimina
                            </HoldButton>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
