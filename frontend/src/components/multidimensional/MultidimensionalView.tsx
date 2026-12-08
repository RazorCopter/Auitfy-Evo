"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpenCheck,
  Download,
  ExternalLink,
  GitCompare,
  Paperclip,
  Pencil,
  Save,
  Sparkles,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type {
  AIAttachment,
  AICapabilities,
  AggregatedEvaluation,
  AiAnalysis,
  Patient,
  PsychometricAnalysis,
  Scale,
} from "@/lib/types";
import { RadarChart } from "@/components/charts/radar-chart";
import { RadarGrid } from "@/components/charts/radar-grid";
import { RadarAxis } from "@/components/charts/radar-axis";
import { RadarLabels } from "@/components/charts/radar-labels";
import { RadarArea } from "@/components/charts/radar-area";
import HoldButton from "@/components/kokonutui/hold-button";
import AILoadingState, { type AgentStep } from "@/components/kokonutui/ai-loading";
import AIToolApproval from "@/components/kokonutui/ai-tool-approval";
import { EvaluationDetailView } from "@/components/evaluation-detail/EvaluationDetailView";
import { DocumentReaderView } from "@/components/reader/DocumentReaderView";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

interface MultidimensionalViewProps {
  patient: Patient;
  isAdmin: boolean;
  onBack: () => void;
}

const LOADING_MESSAGES = [
  "Inizializzazione modulo psicometrico...",
  "Elaborazione correlazioni POS e San Martín...",
  "Definizione del profilo di funzionamento...",
  "Generazione raccomandazioni psico-educative...",
  "Stesura della relazione educativa di sintesi tramite IA...",
];

export function MultidimensionalView({
  patient,
  isAdmin,
  onBack,
}: MultidimensionalViewProps) {
  const [loading, setLoading] = useState(true);
  const [scales, setScales] = useState<Scale[]>([]);
  const [histories, setHistories] = useState<Record<string, AggregatedEvaluation[]>>({});
  const [analyses, setAnalyses] = useState<Record<string, PsychometricAnalysis | null>>({});
  const [savedAiReports, setSavedAiReports] = useState<AiAnalysis[]>([]);
  const [capabilities, setCapabilities] = useState<AICapabilities | null>(null);

  // Navigazione interna
  const [selectedDetailScale, setSelectedDetailScale] = useState<Scale | null>(null);
  const [readerReport, setReaderReport] = useState<{
    id?: string;
    text: string;
  } | null>(null);

  // Confronto storico
  const [compareMode, setCompareMode] = useState(false);

  // AI Composer C5
  const [selectedEvalIds, setSelectedEvalIds] = useState<string[]>([]);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);
  const [aiNotes, setAiNotes] = useState("");
  const [attachment, setAttachment] = useState<AIAttachment | null>(null);
  const [externalConfirmed, setExternalConfirmed] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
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
          const hist = await autifyApi.getAggregatedEvaluationHistory(
            patient.id,
            sc.id
          );
          const sorted = [...hist].sort((a, b) =>
            b.data_compilazione.localeCompare(a.data_compilazione)
          );
          nextHistories[sc.id] = sorted;
          if (sorted.length > 0) {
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

  const handleAttachmentChange = (file: File | null) => {
    if (!file) {
      setAttachment(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("L'allegato supera il limite massimo di 10 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      setAttachment({
        filename: file.name,
        extension: ext,
        mime_type: file.type || undefined,
        data_base64: base64,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRunAi = async () => {
    if (selectedEvalIds.length === 0) {
      toast.warning("Seleziona almeno una valutazione fonte.");
      return;
    }
    const hasExternal = Boolean(aiNotes.trim() || attachment);
    if (hasExternal && !externalConfirmed) {
      toast.warning(
        "Conferma l'invio di note o allegati liberi al provider IA prima di procedere."
      );
      return;
    }

    setAnalyzing(true);
    try {
      const res = await autifyApi.analyzeWithAi({
        id_paziente: patient.id,
        evaluation_ids: selectedEvalIds,
        history_report_ids: selectedHistoryIds,
        external_content_confirmed: hasExternal ? externalConfirmed : true,
        notes: aiNotes.trim() || undefined,
        attachment: attachment ?? undefined,
      });

      if (res.job_id) {
        // Polling job asincrono 202 Accepted (C4) con cleanup su unmount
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

  // Dati Radar aggregati
  const { radarMetrics, radarData } = useMemo(() => {
    const firstScale = scales[0];
    const latest = firstScale ? histories[firstScale.id]?.[0] : undefined;
    const latestAn = latest ? analyses[latest.id_valutazione] : null;
    if (!latestAn || latestAn.domini.length < 3) {
      return { radarMetrics: [], radarData: [] };
    }
    const metrics = latestAn.domini.map((d) => ({
      key: d.codice,
      label: d.codice,
    }));
    const currentValues: Record<string, number> = {};
    for (const d of latestAn.domini) {
      const direct = Number(d.punteggio_diretto ?? d.punteggio_grezzo ?? 0);
      const std =
        d.punteggio_standard != null ? Number(d.punteggio_standard) : null;
      const pct =
        d.percentuale != null
          ? Number(d.percentuale)
          : d.percentile_dominio != null
            ? Number(d.percentile_dominio)
            : std != null
              ? Math.round((std / 20) * 100)
              : Math.min(100, Math.round((direct / Math.max(1, (d.num_domande ?? 6) * 3)) * 100));
      currentValues[d.codice] = Math.min(100, Math.max(0, pct));
    }
    const series = [
      {
        label: `${firstScale.nome} (Ultima)`,
        color: "var(--chart-1)",
        values: currentValues,
      },
    ];
    if (compareMode && firstScale && (histories[firstScale.id]?.length ?? 0) > 1) {
      const prevEval = histories[firstScale.id][1];
      const prevValues: Record<string, number> = {};
      for (const dom of prevEval.domini) {
        prevValues[dom.codice] = Math.min(100, Math.max(0, dom.punteggio_totale));
      }
      series.push({
        label: `${firstScale.nome} (Precedente)`,
        color: "var(--chart-2)",
        values: prevValues,
      });
    }
    return { radarMetrics: metrics, radarData: series };
  }, [scales, histories, analyses, compareMode]);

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

  return (
    <div className="mx-auto max-w-[1640px] space-y-6 px-4 py-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="autify-surface-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="gap-1.5 rounded-xl"
          >
            <ArrowLeft className="h-4 w-4" />
            Utenza
          </Button>
          <div>
            <h1 className="text-xl font-extrabold text-foreground">
              Profilo Multidimensionale — {patient.cognome} {patient.nome}
            </h1>
            <p className="text-xs text-muted-foreground">
              ID: {patient.id} {patient.data_nascita ? `· Nato il ${patient.data_nascita}` : ""}
            </p>
          </div>
        </div>
        <Button
          variant={compareMode ? "default" : "outline"}
          size="sm"
          onClick={() => setCompareMode((v) => !v)}
          className="gap-1.5 rounded-xl font-bold"
        >
          <GitCompare className="h-4 w-4" />
          {compareMode ? "Confronto Storico Attivo" : "Confronta Storico"}
        </Button>
      </div>

      {loading ? (
        <div className="autify-surface-card p-10 text-center text-sm text-muted-foreground">
          Caricamento profilo multidimensionale...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Colonna Sinistra: Scale & Radar */}
          <div className="space-y-6 xl:col-span-7">
            {radarMetrics.length >= 3 && (
              <div className="autify-surface-card p-6 flex flex-col items-center">
                <h2 className="self-start text-sm font-extrabold text-foreground mb-2">
                  Panoramica Domini
                </h2>
                <RadarChart data={radarData} metrics={radarMetrics} size={300}>
                  <RadarGrid />
                  <RadarAxis />
                  <RadarLabels />
                  {radarData.map((_, idx) => (
                    <RadarArea key={idx} index={idx} />
                  ))}
                </RadarChart>
              </div>
            )}

            <div className="autify-surface-card p-6 space-y-3">
              <h2 className="text-base font-extrabold text-foreground">
                Scale Compilate ({scales.length})
              </h2>
              {scales.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nessuna valutazione registrata per questo utente.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {scales.map((sc) => {
                    const hist = histories[sc.id] ?? [];
                    const latest = hist[0];
                    return (
                      <div
                        key={sc.id}
                        className="rounded-2xl border border-border bg-secondary/30 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h3 className="text-sm font-extrabold text-foreground">
                            {sc.nome}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {hist.length} compilazion{hist.length === 1 ? "e" : "i"}
                            {latest
                              ? ` · Ultima: ${latest.data_compilazione.slice(0, 10)}`
                              : ""}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedDetailScale(sc)}
                          className="w-full gap-1.5 rounded-xl bg-card text-xs font-bold"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Apri Dettaglio &amp; Grafici
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Colonna Destra: Workspace Analisi Educativa IA & Storico Relazioni */}
          <div className="space-y-6 xl:col-span-5">
            <div className="autify-surface-card p-6 space-y-4">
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
                <div className="flex flex-col items-center justify-center py-4 space-y-4">
                  <motion.img
                    src="/images/avatar_bradipo_hd.png"
                    alt="Elaborazione IA"
                    animate={{ scale: [1, 1.04, 1] }}
                    transition={{ repeat: Infinity, duration: 2.2 }}
                    className="h-24 w-24 rounded-full object-cover shadow-md border border-border"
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
                    <div className="max-h-36 overflow-y-auto space-y-1.5 rounded-xl border border-border bg-secondary/30 p-2.5">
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
                                    : prev.filter((id) => id !== latest.id_valutazione)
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
                        Relazioni pregresse nel contesto ({selectedHistoryIds.length})
                      </span>
                      <div className="max-h-28 overflow-y-auto space-y-1.5 rounded-xl border border-border bg-secondary/30 p-2.5">
                        {savedAiReports.map((rep) => {
                          const checked = selectedHistoryIds.includes(rep.id);
                          return (
                            <label
                              key={rep.id}
                              className="flex items-center gap-2 text-xs font-medium cursor-pointer"
                            >
                              <Checkbox
                                checked={checked}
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
                                  : "Bozza"}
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
                    className="rounded-xl"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-secondary/40 px-3 py-1.5 text-xs font-semibold hover:bg-secondary">
                      <Paperclip className="h-3.5 w-3.5" />
                      <span>
                        {attachment?.filename ?? "Allega documento (max 10MB)"}
                      </span>
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) =>
                          handleAttachmentChange(e.target.files?.[0] ?? null)
                        }
                      />
                    </label>
                    {attachment && (
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        className="text-xs text-red-600 font-semibold"
                      >
                        Rimuovi allegato
                      </button>
                    )}
                  </div>

                  {(aiNotes.trim() || attachment) && (
                    <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-semibold text-amber-900 cursor-pointer">
                      <Checkbox
                        checked={externalConfirmed}
                        onCheckedChange={(v) => setExternalConfirmed(Boolean(v))}
                      />
                      <span>
                        Confermo l&apos;invio delle note/allegati liberi al
                        provider IA configurato.
                      </span>
                    </label>
                  )}

                  <Button
                    onClick={handleRunAi}
                    disabled={capabilities !== null && !capabilities.can_analyze}
                    className="w-full gap-2 rounded-xl font-bold"
                  >
                    <Sparkles className="h-4 w-4" />
                    Genera Relazione Educativa IA
                  </Button>
                </>
              )}
            </div>

            {/* Storico Relazioni IA */}
            <div className="autify-surface-card p-6 space-y-3">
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
                    const isDraft = rep.review_status === "draft";
                    return (
                      <div
                        key={rep.id}
                        className="rounded-2xl border border-border bg-secondary/25 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-foreground">
                            {rep.timestamp.slice(0, 10)}
                          </span>
                          <Badge variant={isDraft ? "secondary" : "default"}>
                            {isDraft ? "Bozza" : "Approvata"}
                          </Badge>
                        </div>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {rep.report}
                        </p>
                        {rep.evaluations_used.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {rep.evaluations_used.map((evId) => (
                              <Badge
                                key={evId}
                                variant="outline"
                                className="text-[10px] font-mono"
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
                              className="rounded-xl text-xs bg-card"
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
                            <p className="rounded-lg bg-card/80 px-2.5 py-1.5 text-[11px] text-muted-foreground">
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
                            className="gap-1 rounded-xl text-xs font-bold bg-card"
                          >
                            <BookOpenCheck className="h-3.5 w-3.5" />
                            Leggi
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={exportingPdfId === rep.id}
                            onClick={() => handleExportAiPdf(rep.id)}
                            className="gap-1 rounded-xl text-xs bg-card"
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
                              className="gap-1 rounded-xl text-xs bg-card"
                            >
                              <Pencil className="h-3 w-3" />
                              Note
                            </Button>
                          )}
                          {isAdmin && isDraft && (
                            <div className="w-full pt-2">
                              <AIToolApproval
                                calls={[
                                  {
                                    id: rep.id,
                                    tool: "approve_report",
                                    title: "Approva Relazione Educativa",
                                    input: {
                                      id_relazione: rep.id,
                                      hash_verifica: (
                                        rep.report_hash ?? "non_disponibile"
                                      ).slice(0, 16),
                                      fonti: rep.evaluations_used.length,
                                    },
                                    reason:
                                      "Conferma la revisione educativa per consolidare il documento ufficiale PDF.",
                                    state: "approval-requested",
                                  },
                                ]}
                                onRespond={(_callId, approved) => {
                                  if (approved) {
                                    handleApproveReport(rep);
                                  }
                                }}
                              />
                            </div>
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
        </div>
      )}
    </div>
  );
}
