"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import NumberFlow from "@number-flow/react";
import {
  Users,
  ClipboardCheck,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { motion } from "motion/react";
import { autifyApi, ApiError } from "@/lib/api";
import type { DashboardStats, SemanticPatientFilter } from "@/lib/types";
import {
  staggerContainerVariants,
  fadeSlideUpVariants,
} from "@/lib/motion/presets";
import {
  AreaSparkline,
  LineSparkline,
  useSparklineHover,
} from "@/components/charts/sparkline";
import { RingChart } from "@/components/charts/ring-chart";
import { Ring } from "@/components/charts/ring";
import { RingCenter } from "@/components/charts/ring-center";
import {
  Legend,
  LegendItem,
  LegendLabel,
  LegendMarker,
  LegendProgress,
  LegendValue,
} from "@/components/charts/legend";
import { AreaChart } from "@/components/charts/area-chart";
import { Area } from "@/components/charts/area";
import { Background } from "@/components/charts/background";
import { ProjectionLine } from "@/components/charts/projection-line";
import { XAxis } from "@/components/charts/x-axis";
import { ChartTooltip } from "@/components/charts/tooltip";
import { BarChart } from "@/components/charts/bar-chart";
import { BarColumnTrack, BarSquares } from "@/components/charts/bar-squares";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { PatternPreset } from "@/components/charts/pattern-preset";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface TrendRow {
  date: Date;
  label: string;
  valutazioni: number;
  [key: string]: unknown;
}

interface DashboardViewProps {
  onNavigateToUsers: (options?: {
    search?: string;
    filter?: SemanticPatientFilter;
  }) => void;
}

export function DashboardView({ onNavigateToUsers }: DashboardViewProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [hoveredRing, setHoveredRing] = useState<number | null>(null);

  const sparkHover = useSparklineHover<TrendRow>();

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await autifyApi.getDashboardStats();
      setStats(data);
      setLastUpdated(
        new Date().toLocaleTimeString("it-IT", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Impossibile caricare le statistiche della dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const missingScalesCount = useMemo(() => {
    if (!stats) return 0;
    const c = stats.copertura_scale;
    return (
      (c.pos_mancanti ?? 0) +
      (c.san_martin_mancanti ?? 0) +
      (c.sis_mancanti ?? 0)
    );
  }, [stats]);

  const trendSeries = useMemo<TrendRow[]>(() => {
    const raw = stats?.trend_somministrazioni ?? [];
    if (raw.length === 0) return [];
    return raw.map((item, idx) => {
      const label = String(item.mese ?? item.label ?? `M${idx + 1}`);
      const date =
        typeof item.anno === "number" && typeof item.num_mese === "number"
          ? new Date(item.anno, item.num_mese - 1, 1)
          : new Date(Date.now() - (raw.length - idx) * 30 * 86400 * 1000);
      const value = Number(item.count ?? item.valore ?? 0);
      return { date, label, valutazioni: value };
    });
  }, [stats]);

  const projectionPoints = useMemo(() => {
    const forecast = stats?.forecast_somministrazioni ?? [];
    if (trendSeries.length === 0 || forecast.length === 0) return [];
    const lastActual = trendSeries[trendSeries.length - 1];
    const future = forecast.map((item, idx) => {
      const date =
        typeof item.anno === "number" && typeof item.num_mese === "number"
          ? new Date(item.anno, item.num_mese - 1, 1)
          : new Date(lastActual.date.getTime() + (idx + 1) * 30 * 86400 * 1000);
      return { date, value: Number(item.count ?? item.valore ?? 0) };
    });
    return [{ date: lastActual.date, value: lastActual.valutazioni }, ...future];
  }, [stats, trendSeries]);

  const ageBarData = useMemo(() => {
    const fasce = stats?.demographics?.fasce_eta ?? {};
    return Object.entries(fasce).map(([name, value]) => ({
      name,
      utenti: Number(value ?? 0),
    }));
  }, [stats]);

  const coverageRings = useMemo(() => {
    if (!stats) return [];
    const total = Math.max(stats.totale_utenze_attive, 1);
    const c = stats.copertura_scale;
    return [
      {
        label: "Copertura complessiva",
        value: Math.round(c.coperti_percentuale ?? 0),
        maxValue: 100,
        color: "var(--chart-1)",
      },
      {
        label: "POS attivi",
        value: Math.round(((c.pos_attivi ?? 0) / total) * 100),
        maxValue: 100,
        color: "var(--chart-3)",
      },
      {
        label: "San Martín attivi",
        value: Math.round(((c.san_martin_attivi ?? 0) / total) * 100),
        maxValue: 100,
        color: "var(--chart-4)",
      },
    ];
  }, [stats]);

  const complianceItems: {
    label: string;
    count: number;
    filter: SemanticPatientFilter;
    tone: string;
  }[] = useMemo(() => {
    const a = stats?.alert_stats;
    return [
      {
        label: "Scaduti",
        count: a?.totale_scaduti ?? 0,
        filter: "scaduti",
        tone: "border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
      },
      {
        label: "In scadenza",
        count: a?.totale_in_scadenza ?? 0,
        filter: "in_scadenza",
        tone: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100",
      },
      {
        label: "Incompleti",
        count: a?.totale_incompleti ?? 0,
        filter: "incompleti",
        tone: "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100",
      },
      {
        label: "Mai valutati",
        count: a?.totale_mai_valutati ?? 0,
        filter: "mai_valutati",
        tone: "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100",
      },
    ];
  }, [stats]);

  if (error && !stats) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="autify-surface-card p-8 text-center space-y-4">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="text-lg font-extrabold text-foreground">
            Errore nel caricamento della Dashboard
          </h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button onClick={loadStats} className="rounded-xl font-bold">
            Riprova
          </Button>
        </div>
      </div>
    );
  }

  const activeSparkDatum = sparkHover.datum;

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="mx-auto max-w-[1440px] space-y-6 px-4 py-4 sm:px-6 lg:px-8"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
            Panoramica
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Centro di Controllo Documentale
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Aggiornato alle {lastUpdated}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={loadStats}
            disabled={loading}
            className="gap-1.5 rounded-xl bg-card font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Aggiorna
          </Button>
        </div>
      </div>

      {/* 3 KPI Cards con Bklit Sparkline Interattive + NumberFlow */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card autify-surface-card-hover p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Utenze Attive
              </p>
              <div className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">
                {stats ? (
                  <NumberFlow value={stats.totale_utenze_attive} />
                ) : (
                  "—"
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                su {stats?.totale_utenze ?? 0} totali in archivio
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          {trendSeries.length > 1 && (
            <AreaSparkline
              data={trendSeries}
              dataKey="valutazioni"
              height={40}
              color="var(--chart-1)"
              fill="gradient"
              {...sparkHover.sparklineProps}
            />
          )}
        </motion.div>

        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card autify-surface-card-hover p-5 flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {activeSparkDatum
                  ? `Valutazioni · ${activeSparkDatum.label}`
                  : "Valutazioni Attive"}
              </p>
              <div className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">
                {stats ? (
                  <NumberFlow
                    value={
                      activeSparkDatum
                        ? activeSparkDatum.valutazioni
                        : stats.totale_valutazioni_eseguite
                    }
                  />
                ) : (
                  "—"
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {activeSparkDatum
                  ? "Valore del mese puntato"
                  : `${stats?.utenze_coperte ?? 0} utenze coperte`}
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </div>
          {trendSeries.length > 1 && (
            <LineSparkline
              data={trendSeries}
              dataKey="valutazioni"
              height={40}
              color="var(--chart-3)"
              endDot
              {...sparkHover.sparklineProps}
            />
          )}
        </motion.div>

        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card autify-surface-card-hover p-5 flex flex-col justify-between gap-4 sm:col-span-2 lg:col-span-1"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Scale Mancanti
              </p>
              <div className="mt-2 text-3xl font-extrabold text-foreground tabular-nums">
                {stats ? <NumberFlow value={missingScalesCount} /> : "—"}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {stats?.utenze_da_completare ?? 0} utenze da completare
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border">
            <span>POS: {stats?.copertura_scale.pos_mancanti ?? 0}</span>
            <span>
              San Martín: {stats?.copertura_scale.san_martin_mancanti ?? 0}
            </span>
            <span>SIS: {stats?.copertura_scale.sis_mancanti ?? 0}</span>
          </div>
        </motion.div>
      </div>

      {/* Compliance Strip interattiva */}
      <motion.div variants={fadeSlideUpVariants} className="autify-surface-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Stato Conformità Documentale
          </span>
          <div className="flex flex-wrap gap-2">
            {complianceItems.map((item) => (
              <motion.button
                key={item.filter}
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateToUsers({ filter: item.filter })}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${item.tone}`}
              >
                <span>{item.label}</span>
                <span className="rounded-full bg-white/80 px-2 py-0.5 text-[11px]">
                  {item.count}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Copertura Documentale (RingChart + Linked Legend) + Centro Priorità Operative */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card p-6 xl:col-span-5 flex flex-col justify-between gap-4"
        >
          <div>
            <h2 className="text-base font-extrabold text-foreground">
              Copertura Documentale
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Hover sincronizzato tra anelli e legenda
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
            {coverageRings.length > 0 ? (
              <>
                <RingChart
                  data={coverageRings}
                  size={200}
                  strokeWidth={14}
                  hoveredIndex={hoveredRing}
                  onHoverChange={setHoveredRing}
                >
                  {coverageRings.map((_, index) => (
                    <Ring key={index} index={index} />
                  ))}
                  <RingCenter defaultLabel="Copertura" suffix="%" />
                </RingChart>

                <Legend
                  items={coverageRings}
                  hoveredIndex={hoveredRing}
                  onHoverChange={setHoveredRing}
                  className="flex-1 min-w-[160px]"
                >
                  <LegendItem className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <LegendMarker />
                        <LegendLabel />
                      </div>
                      <LegendValue formatValue={(v) => `${v}%`} />
                    </div>
                    <LegendProgress />
                  </LegendItem>
                </Legend>
              </>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-xs text-muted-foreground">
                Caricamento grafico...
              </div>
            )}
          </div>
        </motion.div>

        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card p-6 xl:col-span-7 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-extrabold text-foreground">
                Azioni Prioritarie
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Utenti con scale scadute, in scadenza o incomplete
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigateToUsers({ filter: "scaduti" })}
              className="gap-1 text-xs font-bold text-primary"
            >
              Vedi tutti
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="max-h-[270px] overflow-y-auto divide-y divide-border pr-1">
            {!stats?.ultimi_alert?.length ? (
              <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mb-2" />
                <p className="text-sm font-semibold text-foreground">
                  Nessuna priorità urgente
                </p>
                <p className="text-xs">
                  Tutte le valutazioni richieste risultano aggiornate.
                </p>
              </div>
            ) : (
              stats.ultimi_alert.slice(0, 8).map((alert, idx) => {
                const displayName =
                  alert.nome_completo ||
                  `${alert.nome ?? ""} ${alert.cognome ?? ""}`.trim() ||
                  alert.id_paziente;
                return (
                  <button
                    key={`${alert.id_paziente}-${idx}`}
                    type="button"
                    onClick={() => onNavigateToUsers({ search: displayName })}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-secondary/60 rounded-xl px-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">
                        {displayName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {alert.dettaglio ?? alert.scala ?? "Valutazione da aggiornare"}
                      </p>
                    </div>
                    <Badge
                      variant={
                        alert.stato === "scaduto" ? "destructive" : "secondary"
                      }
                      className="shrink-0"
                    >
                      {alert.stato ?? "Prioritario"}
                    </Badge>
                  </button>
                );
              })
            )}
          </div>
        </motion.div>
      </div>

      {/* Andamento Valutazioni (Recipe #1: Faded Diagonal Background + ProjectionLine) + Socio-Demografico (Recipe #3: Squircle Ring Bars) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card p-6 xl:col-span-7"
        >
          <h2 className="text-base font-extrabold text-foreground">
            Andamento Valutazioni
          </h2>
          <p className="text-xs text-muted-foreground mb-4">
            Volume mensile delle valutazioni educative con proiezione tratteggiata
          </p>
          <div className="h-[250px] w-full">
            <AreaChart
              data={trendSeries}
              status={loading && !stats ? "loading" : "ready"}
              aspectRatio="16 / 7"
            >
              <Background />
              <Area
                dataKey="valutazioni"
                stroke="var(--chart-1)"
                fillOpacity={0.28}
              />
              {projectionPoints.length > 1 && (
                <ProjectionLine
                  data={projectionPoints}
                  stroke="var(--chart-3)"
                  strokeDasharray="6,4"
                />
              )}
              <XAxis />
              <ChartTooltip />
            </AreaChart>
          </div>
        </motion.div>

        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card p-6 xl:col-span-5"
        >
          <h2 className="text-base font-extrabold text-foreground">
            Profilo Socio-Demografico
          </h2>
          <p className="text-xs text-muted-foreground mb-4">
            Distribuzione utenze attive per fascia d&apos;età
          </p>
          <div className="h-[250px] w-full">
            {ageBarData.length > 0 ? (
              <BarChart
                data={ageBarData}
                xDataKey="name"
                aspectRatio="4 / 3"
                squareSnap={{ squareGap: 3 }}
              >
                <PatternPreset
                  id="autify-age-track"
                  preset="diagonal-up"
                  color="var(--chart-grid)"
                />
                <BarColumnTrack
                  fill="url(#autify-age-track)"
                  opacity={0.55}
                  squareGap={3}
                  squareRadius={0.5}
                />
                <BarSquares
                  dataKey="utenti"
                  fill="var(--chart-4)"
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
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Nessun dato demografico disponibile
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
