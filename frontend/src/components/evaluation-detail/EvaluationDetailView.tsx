"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Download,
  Pencil,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";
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
import { BarColumnTrack, BarSquares } from "@/components/charts/bar-squares";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { PatternPreset } from "@/components/charts/pattern-preset";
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

  const { radarMetrics, radarData, barData } = useMemo(() => {
    const domains = analysis?.domini ?? [];
    if (domains.length === 0) {
      return { radarMetrics: [], radarData: [], barData: [] };
    }

    const metrics = domains.map((d) => ({
      key: d.codice,
      label: d.codice,
    }));

    const values: Record<string, number> = {};
    for (const d of domains) {
      const rawScore = showPercentiles
        ? (d.percentile ?? d.punteggio_standard ?? d.percentuale ?? d.punteggio_grezzo)
        : (d.percentuale ?? d.punteggio_standard ?? d.punteggio_grezzo);
      values[d.codice] = Math.min(100, Math.max(0, Number(rawScore ?? 0)));
    }

    const bars = domains.map((d) => ({
      name: d.codice,
      punteggio: Number(
        showPercentiles
          ? (d.percentile ?? d.punteggio_standard ?? d.punteggio_grezzo)
          : (d.punteggio_standard ?? d.punteggio_grezzo)
      ),
    }));

    return {
      radarMetrics: metrics,
      radarData: [{ label: scale.nome, color: "var(--chart-1)", values }],
      barData: bars,
    };
  }, [analysis, scale.nome, showPercentiles]);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Caricamento dettaglio valutazione...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-4 sm:px-6 lg:px-8">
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
            <h1 className="text-lg font-extrabold text-foreground">
              {scale.nome} — {patient.cognome} {patient.nome}
            </h1>
            {history.length > 0 && (
              <select
                value={currentEval?.id_valutazione ?? ""}
                onChange={(e) => setSelectedId(e.target.value)}
                className="mt-1 h-8 rounded-lg border border-input bg-secondary/50 px-2.5 text-xs font-semibold"
              >
                {history.map((h) => (
                  <option key={h.id_valutazione} value={h.id_valutazione}>
                    {h.data_compilazione.slice(0, 10)} · {h.nome_operatore || "Operatore"}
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
              className="gap-1.5 rounded-xl font-semibold"
            >
              <Download className="h-4 w-4" />
              {downloadingPdf ? "Generazione..." : "Esporta PDF"}
            </Button>
            {isAdmin && !editMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditMode(true)}
                className="gap-1.5 rounded-xl font-semibold"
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

      {/* Indici di sintesi & Grafici Bklit */}
      {analysis && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="autify-surface-card p-6 xl:col-span-5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-2">
              <h2 className="text-sm font-extrabold text-foreground">
                Profilo Domini
              </h2>
              <button
                type="button"
                onClick={() => setShowPercentiles((v) => !v)}
                className="text-xs font-bold text-primary hover:underline"
              >
                {showPercentiles ? "Mostra Punteggi" : "Mostra Percentili"}
              </button>
            </div>
            {radarMetrics.length >= 3 ? (
              <RadarChart data={radarData} metrics={radarMetrics} size={290}>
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
                <Badge variant="outline">Percentile: {analysis.percentile}°</Badge>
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
                        ((Number(analysis.indice_sis ?? analysis.indice_qv ?? 100) - 50) /
                          100) *
                          100
                      )
                    )
                  )}
                  centerValue={Number(analysis.indice_sis ?? analysis.indice_qv ?? 0)}
                  defaultLabel={analysis.indice_sis != null ? "Indice SIS" : "Indice QdV"}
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

          <div className="autify-surface-card p-6 xl:col-span-7 space-y-5">
            <div>
              <h2 className="text-sm font-extrabold text-foreground mb-4">
                Punteggi per Dominio
              </h2>
              <div className="h-[260px] w-full">
                {barData.length > 0 && (
                  <BarChart
                    data={barData}
                    xDataKey="name"
                    aspectRatio="16 / 9"
                    squareSnap={{ squareGap: 3 }}
                  >
                    <PatternPreset
                      id="autify-domain-track"
                      preset="diagonal-up"
                      color="var(--chart-grid)"
                    />
                    <BarColumnTrack
                      fill="url(#autify-domain-track)"
                      opacity={0.5}
                      squareGap={3}
                      squareRadius={0.5}
                    />
                    <BarSquares
                      dataKey="punteggio"
                      fill="var(--chart-1)"
                      squareGap={3}
                      squareRadius={0.5}
                    />
                    <BarXAxis />
                    <ChartTooltip
                      showCrosshair={false}
                      dotVariant="ring"
                      dotRadiusFraction={0.5}
                    />
                  </BarChart>
                )}
              </div>
            </div>

            {(analysis.alert_medico ||
              analysis.alert_comportamentale ||
              (analysis.sezione_2_top4 && analysis.sezione_2_top4.length > 0)) && (
              <div className="border-t border-border pt-4 space-y-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  {analysis.alert_medico && (
                    <Badge variant="destructive">
                      Alert Sez. 3 Fisica ({analysis.dettaglio_medico?.totale ?? 0} segnalazioni)
                    </Badge>
                  )}
                  {analysis.alert_comportamentale && (
                    <Badge variant="destructive">
                      Alert Sez. 3 Comportamentale ({analysis.dettaglio_comportamentale?.totale ?? 0} segnalazioni)
                    </Badge>
                  )}
                </div>
                {analysis.sezione_2_top4 && analysis.sezione_2_top4.length > 0 && (
                  <div>
                    <p className="font-bold text-foreground mb-1">
                      Priorità Sezione 2 (Protezione e Tutela):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.sezione_2_top4.map((item, idx) => (
                        <Badge key={idx} variant="outline">
                          #{idx + 1} {String(item.codice ?? item.id ?? item.testo ?? "")}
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
            <h2 className="text-base font-extrabold text-foreground">
              Risposte Registrate ({currentEval.risposte.length})
            </h2>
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-border bg-secondary/40 p-4">
              <div>
                <span className="text-xs font-bold text-muted-foreground">
                  Educatore / Operatore
                </span>
                <Input
                  value={editOperator}
                  onChange={(e) => setEditOperator(e.target.value)}
                  className="mt-1 rounded-xl bg-card"
                />
              </div>
              <div>
                <span className="text-xs font-bold text-muted-foreground">
                  Intervistato
                </span>
                <Input
                  value={editInterviewee}
                  onChange={(e) => setEditInterviewee(e.target.value)}
                  className="mt-1 rounded-xl bg-card"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(editMode ? editAnswers : currentEval.risposte).map((ans, idx) => (
              <div
                key={`${ans.codice_domanda}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-border bg-secondary/25 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <span className="font-bold text-foreground">
                    {ans.codice_domanda}
                  </span>
                  {ans.nota && (
                    <p className="truncate text-[11px] text-muted-foreground">
                      {ans.nota}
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
                    className="h-7 w-16 text-center rounded-lg bg-card"
                  />
                ) : editMode &&
                  typeof ans.punteggio === "object" &&
                  ans.punteggio !== null &&
                  "F" in ans.punteggio ? (
                  <div className="flex items-center gap-1">
                    {(["F", "D", "T"] as const).map((dim) => {
                      const obj = ans.punteggio as Record<string, number>;
                      const maxVal =
                        ans.codice_domanda === "A3" && dim === "F" ? 3 : 4;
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
                          className="h-7 w-11 px-1 text-center rounded-lg bg-card"
                        />
                      );
                    })}
                  </div>
                ) : (
                  <Badge variant="secondary" className="font-mono">
                    {typeof ans.punteggio === "object"
                      ? JSON.stringify(ans.punteggio)
                      : String(ans.punteggio)}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
