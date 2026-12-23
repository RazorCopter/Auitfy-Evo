"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Download,
  Pencil,
  Save,
  X,
  AlertTriangle,
  Radar as RadarIcon,
  BarChart3,
  ClipboardList,
} from "lucide-react";
import { toast } from "sonner";
import { sisMaxScore } from "@/lib/sis-limits";
import { autifyApi, ApiError } from "@/lib/api";
import type {
  AggregatedEvaluation,
  Answer,
  Patient,
  PsychometricAnalysis,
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
import { Gauge } from "@/components/charts/gauge";
import { ChartTooltip } from "@/components/charts/tooltip";
import HoldButton from "@/components/kokonutui/hold-button";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface EvaluationDetailViewProps {
  patient: Patient;
  scale: Scale;
  isAdmin: boolean;
  onBack: () => void;
}

const DOMAIN_BAR_COLORS = [
  "#3B63F6",
  "#6366F1",
  "#8B5CF6",
  "#10B981",
  "#0EA5E9",
  "#F59E0B",
  "#EC4899",
  "#14B8A6",
];

interface QuestionMeta {
  text: string;
  sectionTitle: string;
}

function buildQuestionMetaMap(
  sourceScale: Record<string, unknown> | Scale | null | undefined
): { metaMap: Record<string, QuestionMeta>; domainMaxMap: Record<string, number> } {
  const metaMap: Record<string, QuestionMeta> = {};
  const domainMaxMap: Record<string, number> = {};
  if (!sourceScale || typeof sourceScale !== "object") {
    return { metaMap, domainMaxMap };
  }

  const sc = sourceScale as Record<string, unknown>;
  const isSis =
    sc.tipo_scala === "sis" ||
    String(sc.id ?? "").toLowerCase().includes("sis") ||
    String(sc.nome ?? "").toLowerCase().includes("sis");

  const registerSection = (
    secCode: string,
    secTitle: string,
    items: Record<string, unknown>[]
  ) => {
    let secMax = 0;
    for (const q of items) {
      const rawCode = String(q.codice ?? q.id_domanda ?? q.id ?? "");
      if (!rawCode) continue;
      const isSez3cC =
        isSis &&
        secCode === "SEZ3C" &&
        rawCode.startsWith("C") &&
        rawCode.length > 1 &&
        /^\d+$/.test(rawCode.slice(1));
      const canonical = isSez3cC ? `BC${rawCode.slice(1)}` : rawCode;
      const text = String(q.testo_domanda ?? q.testo ?? "");
      metaMap[canonical] = { text, sectionTitle: secTitle };

      if (q.tipo === "composito" && Array.isArray(q.sottodomande)) {
        secMax += q.sottodomande.length;
      } else if (Array.isArray(q.opzioni) && q.opzioni.length > 0) {
        const maxOpt = Math.max(
          ...q.opzioni.map((o) =>
            typeof (o as Record<string, unknown>).punteggio === "number"
              ? Number((o as Record<string, unknown>).punteggio)
              : 0
          )
        );
        secMax += Math.max(0, maxOpt);
      } else {
        secMax += 3;
      }
    }
    if (secCode && secMax > 0) {
      domainMaxMap[secCode] = secMax;
    }
  };

  const sezioni = (sc.sezioni ?? sc.domini ?? sc.sottoscale) as
    | Record<string, unknown>[]
    | undefined;
  if (Array.isArray(sezioni)) {
    for (const sec of sezioni) {
      const secCode = String(sec.codice_sezione ?? sec.codice ?? "");
      const secTitle = String(
        sec.titolo_sezione ?? sec.titolo ?? sec.nome ?? secCode
      );
      const domande = (sec.domande ?? []) as Record<string, unknown>[];
      registerSection(secCode, secTitle, domande);
    }
  }

  if (isSis) {
    const extraSections: [string, string, string][] = [
      ["sezione_2_protezione_tutela", "SEZ2", "Protezione e Tutela"],
      ["sezione_3_medica", "SEZ3M", "Bisogni di Sostegno Medici"],
      ["sezione_3_comportamentale", "SEZ3C", "Bisogni di Sostegno Comportamentali"],
    ];
    for (const [key, code, fallbackTitle] of extraSections) {
      const secObj = sc[key] as Record<string, unknown> | undefined;
      if (secObj && Array.isArray(secObj.item)) {
        registerSection(
          code,
          String(secObj.titolo ?? fallbackTitle),
          secObj.item as Record<string, unknown>[]
        );
      }
    }
  }

  return { metaMap, domainMaxMap };
}

function renderScoreValue(codice: string, score: unknown) {
  if (score && typeof score === "object" && "F" in score) {
    const obj = score as Record<string, number>;
    return (
      <div className="flex items-center gap-1 shrink-0">
        {(["F", "D", "T"] as const).map((dim) => (
          <span
            key={dim}
            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
              dim === "F"
                ? "border-blue-200/80 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
                : dim === "D"
                  ? "border-violet-200/80 dark:border-violet-500/40 bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300"
                  : "border-emerald-200/80 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {dim}:{obj[dim] ?? 0}
          </span>
        ))}
      </div>
    );
  }

  const upper = codice.toUpperCase();
  if (
    typeof score === "number" &&
    (upper.startsWith("M") || upper.startsWith("BC"))
  ) {
    if (score === 2) {
      return (
        <Badge variant="destructive" className="shrink-0 text-[11px]">
          2 · Estensivo
        </Badge>
      );
    }
    if (score === 1) {
      return (
        <Badge
          variant="secondary"
          className="shrink-0 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/40 text-[11px]"
        >
          1 · Parziale
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="shrink-0 font-mono text-[11px]">
        0 · Assente
      </Badge>
    );
  }

  return (
    <Badge variant="secondary" className="shrink-0 font-mono text-[11px]">
      {typeof score === "object" ? JSON.stringify(score) : String(score)}
    </Badge>
  );
}

/** I manuali indicano gli estremi come "<1" e ">99": per i grafici serve un numero. */
function percentileNumber(value: number | string | null | undefined): number {
  return Number(String(value).replace(/[<>]/, ""));
}

export function EvaluationDetailView({
  patient,
  scale,
  isAdmin,
  onBack,
}: EvaluationDetailViewProps) {
  const [history, setHistory] = useState<AggregatedEvaluation[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [analysis, setAnalysis] = useState<PsychometricAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Editing inline
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editOperator, setEditOperator] = useState("");
  const [editInterviewee, setEditInterviewee] = useState("");
  const [editAnswers, setEditAnswers] = useState<Answer[]>([]);
  const [showPercentiles, setShowPercentiles] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const list = await autifyApi.getAggregatedEvaluationHistory(
        patient.id,
        scale.id
      );
      const sorted = [...list].sort((a, b) =>
        b.data_compilazione.localeCompare(a.data_compilazione)
      );
      setHistory(sorted);
      if (sorted.length > 0) {
        setSelectedId((prev) =>
          sorted.some((e) => e.id_valutazione === prev)
            ? prev
            : sorted[0].id_valutazione
        );
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Impossibile caricare lo storico della scala."
      );
    } finally {
      setLoading(false);
    }
  }, [patient.id, scale.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const currentEval = useMemo(
    () => history.find((e) => e.id_valutazione === selectedId) ?? history[0],
    [history, selectedId]
  );

  useEffect(() => {
    if (!currentEval) return;
    setEditOperator(currentEval.nome_operatore ?? "");
    setEditInterviewee(currentEval.nome_intervistato ?? "");
    setEditAnswers(currentEval.risposte.map((r) => ({ ...r })));

    let active = true;
    autifyApi
      .getEvaluationAnalysis(currentEval.id_valutazione)
      .then((res) => {
        if (active) setAnalysis(res);
      })
      .catch(() => {
        if (active) setAnalysis(null);
      });
    return () => {
      active = false;
    };
  }, [currentEval]);

  const handleSaveEdit = async () => {
    if (!currentEval) return;
    setSaving(true);
    try {
      await autifyApi.updateEvaluation(currentEval.id_valutazione, {
        risposte: editAnswers,
        nome_operatore: editOperator.trim(),
        nome_intervistato: editInterviewee.trim() || null,
        demographics: currentEval.demographics ?? null,
      });
      toast.success("Valutazione aggiornata.");
      setEditMode(false);
      await loadHistory();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore aggiornamento."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!currentEval) return;
    try {
      await autifyApi.deleteEvaluation(currentEval.id_valutazione);
      toast.success("Valutazione eliminata.");
      await loadHistory();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Impossibile eliminare."
      );
    }
  };

  const handlePdf = async () => {
    if (!currentEval) return;
    setDownloadingPdf(true);
    try {
      await autifyApi.downloadEvaluationPdf(
        currentEval.id_valutazione,
        `${patient.cognome}_${scale.nome}.pdf`
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore download PDF."
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const { metaMap: questionMetaMap, domainMaxMap } = useMemo(
    () => buildQuestionMetaMap(currentEval?.snapshot_scala ?? scale),
    [currentEval?.snapshot_scala, scale]
  );

  const { radarMetrics, radarData, barData, hasPercentiles } = useMemo(() => {
    const domains = analysis?.domini ?? [];
    if (domains.length === 0) {
      return {
        radarMetrics: [],
        radarData: [],
        barData: [],
        hasPercentiles: false,
      };
    }

    const anyPercentile = domains.some(
      (d) => (d.percentile_dominio ?? d.percentile) != null
    );

    const metrics = domains.map((d) => ({
      key: d.codice,
      label: d.codice,
    }));

    const values: Record<string, number> = {};
    const bars = domains.map((d, idx) => {
      const directScore = Number(
        d.punteggio_diretto ?? d.punteggio_grezzo ?? 0
      );
      const stdScore =
        d.punteggio_standard != null ? Number(d.punteggio_standard) : null;
      const percScore =
        (d.percentile_dominio ?? d.percentile) != null
          ? percentileNumber(d.percentile_dominio ?? d.percentile)
          : null;

      // Calcola il valore normalizzato 0..100 per il grafico Radar
      let radarVal: number;
      if (showPercentiles && percScore != null) {
        radarVal = percScore;
      } else if (d.percentuale != null) {
        radarVal = Number(d.percentuale);
      } else if (stdScore != null) {
        // Scala standard 1..20 (San Martín / SIS) → 0..100
        radarVal = Math.round((stdScore / 20) * 100);
      } else {
        // Scala a punteggio diretto (POS) → percentuale sul massimo del dominio
        const theoreticalMax =
          domainMaxMap[d.codice] ?? Math.max(1, (d.num_domande ?? 6) * 3);
        radarVal = Math.round((directScore / theoreticalMax) * 100);
      }
      values[d.codice] = Math.min(100, Math.max(0, radarVal));

      const barVal =
        showPercentiles && percScore != null
          ? percScore
          : (stdScore ?? directScore);

      return {
        name: d.codice,
        label: d.etichetta,
        punteggio: barVal,
        color: DOMAIN_BAR_COLORS[idx % DOMAIN_BAR_COLORS.length],
      };
    });

    return {
      radarMetrics: metrics,
      radarData: [{ label: scale.nome, color: "var(--chart-1)", values }],
      barData: bars,
      hasPercentiles: anyPercentile,
    };
  }, [analysis, scale.nome, showPercentiles, domainMaxMap]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Caricamento dettaglio valutazione...
      </div>
    );
  }

  const maxBarY = Math.max(0, ...barData.map((b) => b.punteggio));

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
            Torna al profilo
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold text-foreground">
                {scale.nome} — {patient.cognome} {patient.nome}
              </h1>
              <Badge variant="outline" className="font-mono text-[11px] font-bold">
                v{Number((currentEval?.snapshot_scala as Record<string, unknown> | null)?.version ?? scale.version ?? 1)}
              </Badge>
            </div>
            {history.length > 0 && (
              <select
                value={currentEval?.id_valutazione ?? ""}
                onChange={(e) => setSelectedId(e.target.value)}
                className="mt-1 h-8 rounded-lg border border-input bg-white/80 dark:bg-white/5 px-2.5 text-xs font-semibold"
              >
                {history.map((h) => (
                  <option key={h.id_valutazione} value={h.id_valutazione}>
                    {h.data_compilazione.slice(0, 10)} ·{" "}
                    {h.nome_operatore || "Operatore"}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {currentEval && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePdf}
              disabled={downloadingPdf}
              className="gap-1.5 rounded-xl bg-white/80 dark:bg-white/5 font-semibold hover:bg-white dark:hover:bg-white/10"
            >
              <Download className="h-4 w-4" />
              {downloadingPdf ? "Generazione..." : "Esporta PDF"}
            </Button>
            {isAdmin && !editMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditMode(true)}
                className="gap-1.5 rounded-xl bg-white/80 dark:bg-white/5 font-semibold hover:bg-white dark:hover:bg-white/10"
              >
                <Pencil className="h-4 w-4" />
                Modifica
              </Button>
            )}
            {isAdmin && (
              <HoldButton
                variant="red"
                holdDuration={1100}
                holdingLabel="Tieni premuto..."
                completeLabel="Eliminato"
                onHoldComplete={handleDelete}
                className="h-9 min-w-0 px-3 text-xs"
              >
                Elimina
              </HoldButton>
            )}
          </div>
        )}
      </div>

      {/* Diagnostic Alert Banner if evaluation failed contract validation */}
      {analysis?.validation_status === "invalid_or_incomplete" && (
        <div className="autify-surface-card border-amber-300/90 dark:border-amber-500/40 bg-amber-50/85 dark:bg-amber-500/15 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-amber-950 dark:text-amber-300">
                Analisi Psicometrica Sospesa — Valutazione Incompleta o Da Verificare
              </h2>
              <p className="mt-0.5 text-xs font-medium text-amber-900 dark:text-amber-300">
                {analysis.validation_message ||
                  "Alcune risposte richieste dal protocollo mancano o non rispettano i limiti attesi."}
              </p>
            </div>
          </div>
          {isAdmin && currentEval && !editMode && (
            <Button
              size="sm"
              onClick={() => setEditMode(true)}
              className="gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 font-bold text-white"
            >
              <Pencil className="h-3.5 w-3.5" />
              Verifica / Modifica Risposte
            </Button>
          )}
        </div>
      )}

      {analysis?.avviso_punteggi && (
        <div className="autify-surface-card flex items-start gap-3 border-amber-300/90 dark:border-amber-500/40 bg-amber-50/85 dark:bg-amber-500/15 p-4 text-xs font-medium text-amber-900 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <p>{analysis.avviso_punteggi}</p>
        </div>
      )}

      {/* Indici di sintesi & Grafici Bklit */}
      {analysis && analysis.domini.length > 0 && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="autify-surface-card p-6 xl:col-span-5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300">
                  <RadarIcon className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-foreground">
                    Profilo Domini
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    {showPercentiles && hasPercentiles
                      ? "Scala Percentili (0–100°)"
                      : "Profilo normalizzato (0–100%)"}
                  </p>
                </div>
              </div>
              {hasPercentiles && (
                <button
                  type="button"
                  onClick={() => setShowPercentiles((v) => !v)}
                  className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary/10"
                >
                  {showPercentiles ? "Mostra Punteggi" : "Mostra Percentili"}
                </button>
              )}
            </div>

            {radarMetrics.length >= 3 ? (
              <RadarChart data={radarData} metrics={radarMetrics} size={280}>
                <RadarGrid />
                <RadarAxis />
                <RadarLabels />
                <RadarArea index={0} />
              </RadarChart>
            ) : (
              <p className="py-12 text-xs text-muted-foreground">
                Meno di 3 domini per il grafico radar.
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {analysis.indice_qv != null && (
                <Badge variant="default">Indice QdV: {analysis.indice_qv}</Badge>
              )}
              {analysis.totali_pos && (
                <>
                  <Badge variant="default">
                    Punteggio totale: {analysis.totali_pos.punteggio} / {analysis.totali_pos.massimo}
                  </Badge>
                  {analysis.totali_pos.fattori.map((f) => (
                    <Badge key={f.nome} variant="outline">
                      {f.nome}: {f.punteggio} / {f.massimo}
                    </Badge>
                  ))}
                </>
              )}
              {analysis.fascia_qv && (
                <Badge variant="secondary">{analysis.fascia_qv}</Badge>
              )}
              {analysis.indice_sis != null && (
                <Badge variant="default">
                  Indice SIS: {analysis.indice_sis}
                </Badge>
              )}
              {analysis.classificazione_intensita && (
                <Badge variant="secondary">
                  {analysis.classificazione_intensita}
                </Badge>
              )}
              {analysis.percentile != null && (
                <Badge variant="outline">
                  Percentile: {analysis.percentile}°
                </Badge>
              )}
            </div>

            {(analysis.indice_qv != null || analysis.indice_sis != null) && (
              <div className="mt-4 w-full max-w-[230px]">
                <Gauge
                  value={Math.min(
                    100,
                    Math.max(
                      0,
                      Math.round(
                        ((Number(
                          analysis.indice_sis ?? analysis.indice_qv ?? 100
                        ) -
                          50) /
                          100) *
                          100
                      )
                    )
                  )}
                  centerValue={Number(
                    analysis.indice_sis ?? analysis.indice_qv ?? 0
                  )}
                  defaultLabel={
                    analysis.indice_sis != null ? "Indice SIS" : "Indice QdV"
                  }
                  ruler
                  progressRing
                  centerDisc
                  zones={[
                    { from: 0, to: 35, color: "var(--chart-3)" },
                    { from: 35, to: 70, color: "var(--chart-2)" },
                    { from: 70, to: 100, color: "var(--chart-5)" },
                  ]}
                  height={145}
                />
              </div>
            )}
          </div>

          <div className="autify-surface-card p-6 xl:col-span-7 space-y-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold text-foreground">
                      Punteggi per Dominio
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                      {showPercentiles && hasPercentiles
                        ? "Confronto percentili di dominio"
                        : analysis.domini.some((d) => d.punteggio_standard != null)
                          ? "Punteggi standard (1–20) per ciascun dominio"
                          : "Punteggi diretti totalizzati per ciascun dominio"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="w-full">
                {barData.length > 0 && (
                  <BarChart
                    data={barData}
                    xDataKey="name"
                    aspectRatio="auto"
                    className="h-[240px] w-full"
                    margin={{ top: 14, right: 12, bottom: 34, left: 34 }}
                  >
                    <Grid
                      horizontal
                      numTicksRows={Math.min(5, Math.max(2, maxBarY))}
                      strokeDasharray="3,4"
                      strokeOpacity={0.65}
                    />
                    <YAxis
                      numTicks={Math.min(5, Math.max(2, maxBarY))}
                      formatValue={(v) =>
                        Math.abs(v - Math.round(v)) < 1e-6
                          ? String(Math.round(v))
                          : ""
                      }
                    />
                    <Bar
                      dataKey="punteggio"
                      colorKey="color"
                      fill="var(--chart-1)"
                      lineCap={10}
                    />
                    <BarXAxis showAllLabels />
                    <ChartTooltip showCrosshair={false} />
                  </BarChart>
                )}
              </div>
            </div>

            {/* Tabella Dettagliata Domini */}
            <div className="overflow-x-auto rounded-2xl border border-border/80 bg-white/60 dark:bg-white/5">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/80 bg-secondary/40 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5">Cod.</th>
                    <th className="px-3.5 py-2.5">Dominio</th>
                    <th className="px-3.5 py-2.5 text-right">Diretto</th>
                    <th className="px-3.5 py-2.5 text-right">Standard</th>
                    <th className="px-3.5 py-2.5 text-right">Percentile</th>
                    <th className="px-3.5 py-2.5 text-right">Fascia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {analysis.domini.map((d, idx) => (
                    <tr key={d.codice} className="hover:bg-white/70 dark:hover:bg-white/10">
                      <td className="px-3.5 py-2 font-extrabold">
                        <span
                          className="inline-block h-2 w-2 rounded-full mr-1.5"
                          style={{
                            backgroundColor:
                              DOMAIN_BAR_COLORS[idx % DOMAIN_BAR_COLORS.length],
                          }}
                        />
                        {d.codice}
                      </td>
                      <td className="px-3.5 py-2 font-semibold text-foreground">
                        {d.etichetta}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono font-bold tabular-nums">
                        {d.punteggio_diretto ?? d.punteggio_grezzo ?? "—"}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono font-bold tabular-nums text-primary">
                        {d.punteggio_standard ?? "—"}
                      </td>
                      <td className="px-3.5 py-2 text-right font-mono tabular-nums">
                        {(d.percentile_dominio ?? d.percentile) != null
                          ? `${d.percentile_dominio ?? d.percentile}°`
                          : "—"}
                      </td>
                      <td className="px-3.5 py-2 text-right">
                        {d.fascia || d.livello || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(analysis.alert_medico ||
              analysis.alert_comportamentale ||
              (analysis.sezione_2_top4 && analysis.sezione_2_top4.length > 0)) && (
              <div className="border-t border-border/70 pt-4 space-y-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  {analysis.alert_medico && (
                    <Badge variant="destructive">
                      Alert Sez. 3 Fisica (totale {analysis.dettaglio_medico?.totale ?? 0})
                    </Badge>
                  )}
                  {analysis.alert_comportamentale && (
                    <Badge variant="destructive">
                      Alert Sez. 3 Comportamentale (totale{" "}
                      {analysis.dettaglio_comportamentale?.totale ?? 0})
                    </Badge>
                  )}
                </div>
                {analysis.sezione_2_top4 && analysis.sezione_2_top4.length > 0 && (
                  <div>
                    <p className="font-bold text-foreground mb-1.5">
                      Priorità Sezione 2 (Protezione e Tutela):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.sezione_2_top4.map((item, idx) => (
                        <Badge key={idx} variant="outline" className="bg-white/80 dark:bg-white/5">
                          #{idx + 1}{" "}
                          {String(
                            item.codice ?? item.id ?? item.testo ?? ""
                          )}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Risposte & Editing Inline */}
      {currentEval && (
        <div className="autify-surface-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <ClipboardList className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-foreground">
                  Risposte Registrate ({currentEval.risposte.length})
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Operatore: {currentEval.nome_operatore || "—"}
                  {currentEval.nome_intervistato
                    ? ` · Intervistato: ${currentEval.nome_intervistato}`
                    : ""}
                </p>
              </div>
            </div>
            {editMode && (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditMode(false)}
                  className="gap-1 rounded-xl"
                >
                  <X className="h-3.5 w-3.5" />
                  Annulla
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveEdit}
                  disabled={saving}
                  className="gap-1 rounded-xl font-bold"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Salvataggio..." : "Salva Modifiche"}
                </Button>
              </div>
            )}
          </div>

          {editMode && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-border bg-white/60 dark:bg-white/5 p-4">
              <div>
                <span className="text-xs font-bold text-muted-foreground">
                  Educatore / Operatore
                </span>
                <Input
                  value={editOperator}
                  onChange={(e) => setEditOperator(e.target.value)}
                  className="mt-1 rounded-xl bg-white dark:bg-white/5"
                />
              </div>
              <div>
                <span className="text-xs font-bold text-muted-foreground">
                  Intervistato
                </span>
                <Input
                  value={editInterviewee}
                  onChange={(e) => setEditInterviewee(e.target.value)}
                  className="mt-1 rounded-xl bg-white dark:bg-white/5"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
            {(editMode ? editAnswers : currentEval.risposte).map((ans, idx) => {
              const meta = questionMetaMap[ans.codice_domanda];
              return (
                <div
                  key={`${ans.codice_domanda}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-white/65 dark:bg-white/5 px-3.5 py-2.5 text-xs transition-colors hover:bg-white dark:hover:bg-white/10"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-primary">
                        {ans.codice_domanda}
                      </span>
                      {meta?.sectionTitle && (
                        <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          · {meta.sectionTitle}
                        </span>
                      )}
                    </div>
                    {meta?.text && (
                      <p
                        className="mt-0.5 line-clamp-2 text-[11px] font-medium text-foreground/85 leading-snug"
                        title={meta.text}
                      >
                        {meta.text}
                      </p>
                    )}
                    {ans.nota && (
                      <p className="mt-0.5 truncate text-[11px] italic text-muted-foreground">
                        Nota: {ans.nota}
                      </p>
                    )}
                  </div>
                  {editMode && typeof ans.punteggio === "number" ? (
                    <Input
                      type="number"
                      value={ans.punteggio}
                      onChange={(e) => {
                        const next = [...editAnswers];
                        next[idx] = {
                          ...ans,
                          punteggio: Number(e.target.value || 0),
                        };
                        setEditAnswers(next);
                      }}
                      className="h-7 w-16 shrink-0 text-center rounded-lg bg-white dark:bg-white/5"
                    />
                  ) : editMode &&
                    typeof ans.punteggio === "object" &&
                    ans.punteggio !== null &&
                    "F" in ans.punteggio ? (
                    <div className="flex items-center gap-1 shrink-0">
                      {(["F", "D", "T"] as const).map((dim) => {
                        const obj = ans.punteggio as Record<string, number>;
                        const maxVal = sisMaxScore(ans.codice_domanda, dim);
                        return (
                          <Input
                            key={dim}
                            type="number"
                            min={0}
                            max={maxVal}
                            aria-label={`${ans.codice_domanda} ${dim}`}
                            value={obj[dim] ?? 0}
                            onChange={(e) => {
                              const v = Math.min(
                                maxVal,
                                Math.max(0, Number(e.target.value || 0))
                              );
                              const next = [...editAnswers];
                              next[idx] = {
                                ...ans,
                                punteggio: { ...obj, [dim]: v },
                              };
                              setEditAnswers(next);
                            }}
                            className="h-7 w-11 px-1 text-center rounded-lg bg-white dark:bg-white/5"
                          />
                        );
                      })}
                    </div>
                  ) : (
                    renderScoreValue(ans.codice_domanda, ans.punteggio)
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
