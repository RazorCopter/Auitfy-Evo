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
  ShieldAlert,
  TrendingUp,
  BarChart3,
  PieChart,
  Sparkles,
  CalendarClock,
  FileWarning,
  UserX,
  ChevronRight,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { autifyApi, ApiError } from "@/lib/api";
import type {
  DashboardAlertItem,
  DashboardStats,
  SemanticPatientFilter,
} from "@/lib/types";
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
import { Grid } from "@/components/charts/grid";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { ChartTooltip } from "@/components/charts/tooltip";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Button } from "@/components/ui/button";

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

const AVATAR_GRADIENTS = [
  "from-blue-500 to-indigo-600",
  "from-violet-500 to-purple-600",
  "from-emerald-700 to-teal-800",
  "from-orange-700 to-amber-800",
  "from-rose-600 to-pink-700",
  "from-sky-600 to-cyan-800",
];

const AGE_BAR_COLORS = [
  "#3B63F6",
  "#8B5CF6",
  "#10B981",
  "#F59E0B",
  "#94A3B8",
];

function formatAlertMeta(alert: DashboardAlertItem): {
  displayName: string;
  initials: string;
  detailText: string;
  badgeLabel: string;
  badgeClass: string;
} {
  const fullName =
    alert.nome_completo ||
    `${alert.paziente_cognome ?? alert.cognome ?? ""} ${
      alert.paziente_nome ?? alert.nome ?? ""
    }`.trim() ||
    alert.paziente_id ||
    alert.id_paziente ||
    "Utente";

  const parts = fullName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : fullName.slice(0, 2).toUpperCase();

  const scaleLabel = alert.scala_nome || alert.scala || "";
  const days =
    typeof alert.giorni_da_ultima_valutazione === "number"
      ? alert.giorni_da_ultima_valutazione
      : null;

  let detailText = alert.dettaglio ?? "";
  if (!detailText) {
    if (alert.stato === "mai_valutato" || alert.stato_scala === "mai_valutato") {
      detailText = scaleLabel
        ? `${scaleLabel} · Prima compilazione richiesta`
        : "Prima valutazione educativa richiesta";
    } else if (alert.stato === "scaduto" || alert.stato_scala === "scaduta") {
      detailText = scaleLabel
        ? `${scaleLabel}${days ? ` · Ultima ${days} gg fa` : " · Rinnovo scaduto"}`
        : "Valutazione scaduta da rinnovare";
    } else if (alert.stato === "in_scadenza" || alert.stato_scala === "in_scadenza") {
      detailText = scaleLabel
        ? `${scaleLabel} · Rinnovo in scadenza`
        : "Valutazione in scadenza";
    } else {
      detailText = scaleLabel
        ? `${scaleLabel} · Scala mancante o incompleta`
        : "Profilo valutativo da completare";
    }
  }

  const rawState = (alert.stato ?? "").toLowerCase();
  if (rawState === "scaduto" || rawState === "scaduti") {
    return {
      displayName: fullName,
      initials,
      detailText,
      badgeLabel: "Scaduto",
      badgeClass: "bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300 border-red-200/80 dark:border-red-500/40",
    };
  }
  if (rawState === "in_scadenza") {
    return {
      displayName: fullName,
      initials,
      detailText,
      badgeLabel: "In scadenza",
      badgeClass: "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/40",
    };
  }
  if (rawState === "mai_valutato" || rawState === "mai_valutati") {
    return {
      displayName: fullName,
      initials,
      detailText,
      badgeLabel: "Mai valutato",
      badgeClass: "bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200/80 dark:border-violet-500/40",
    };
  }
  return {
    displayName: fullName,
    initials,
    detailText,
    badgeLabel: "Incompleto",
    badgeClass: "bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-500/40",
  };
}

export function DashboardView({ onNavigateToUsers }: DashboardViewProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [hoveredRing, setHoveredRing] = useState<number | null>(null);
  const [kpiRevealed, setKpiRevealed] = useState(false);
  const prefersReduced = useReducedMotion();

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

  useEffect(() => {
    if (!stats) return;
    if (prefersReduced) {
      setKpiRevealed(true);
      return;
    }
    const id = requestAnimationFrame(() => setKpiRevealed(true));
    return () => cancelAnimationFrame(id);
  }, [stats, prefersReduced]);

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

  const ageBarData = useMemo(() => {
    const fasce = stats?.demographics?.fasce_eta ?? {};
    return Object.entries(fasce).map(([name, value], idx) => ({
      name: name === "Non specificata" ? "N/D" : name,
      fullName: name,
      utenti: Number(value ?? 0),
      color: AGE_BAR_COLORS[idx % AGE_BAR_COLORS.length],
    }));
  }, [stats]);

  const genderBreakdown = useMemo(() => {
    const s = stats?.demographics?.sesso ?? {};
    return [
      { label: "Maschi", count: Number(s.M ?? 0), dot: "bg-blue-500" },
      { label: "Femmine", count: Number(s.F ?? 0), dot: "bg-violet-500" },
      {
        label: "Non spec.",
        count: Number(s["Altro/Non specificato"] ?? 0),
        dot: "bg-slate-400",
      },
    ];
  }, [stats]);

  const coverageRings = useMemo(() => {
    if (!stats) return [];
    const total = Math.max(stats.totale_utenze_attive, 1);
    const c = stats.copertura_scale;
    return [
      {
        label: "Copertura complessiva",
        shortLabel: "Copertura",
        value: Math.round(c.coperti_percentuale ?? 0),
        maxValue: 100,
        color: "var(--chart-1)",
      },
      {
        label: "POS attivi",
        shortLabel: "POS",
        value: Math.round(((c.pos_attivi ?? 0) / total) * 100),
        maxValue: 100,
        color: "var(--chart-3)",
      },
      {
        label: "San Martín attivi",
        shortLabel: "San Martín",
        value: Math.round(((c.san_martin_attivi ?? 0) / total) * 100),
        maxValue: 100,
        color: "var(--chart-4)",
      },
    ];
  }, [stats]);

  const maxTrendY = useMemo(
    () => Math.max(0, ...trendSeries.map((r) => r.valutazioni)),
    [trendSeries]
  );

  const maxAgeY = useMemo(
    () => Math.max(0, ...ageBarData.map((r) => r.utenti)),
    [ageBarData]
  );

  const trendShortLabels = useMemo(
    () => trendSeries.map((r) => r.label.split(" ")[0] ?? r.label),
    [trendSeries]
  );

  const activeRingCenter = useMemo(() => {
    if (coverageRings.length === 0) return { value: 0, label: "Copertura" };
    if (hoveredRing !== null && coverageRings[hoveredRing]) {
      return {
        value: coverageRings[hoveredRing].value,
        label: coverageRings[hoveredRing].shortLabel,
      };
    }
    return {
      value: coverageRings[0].value,
      label: "Copertura",
    };
  }, [coverageRings, hoveredRing]);

  const complianceItems: {
    label: string;
    count: number;
    filter: SemanticPatientFilter;
    tone: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = useMemo(() => {
    const a = stats?.alert_stats;
    return [
      {
        label: "Scaduti",
        count: a?.totale_scaduti ?? 0,
        filter: "scaduti",
        tone: "border-red-200/80 dark:border-red-500/40 bg-red-50/90 dark:bg-red-500/15 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/25",
        icon: ShieldAlert,
      },
      {
        label: "In scadenza",
        count: a?.totale_in_scadenza ?? 0,
        filter: "in_scadenza",
        tone: "border-amber-200/80 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/25",
        icon: CalendarClock,
      },
      {
        label: "Incompleti",
        count: a?.totale_incompleti ?? 0,
        filter: "incompleti",
        tone: "border-blue-200/80 dark:border-blue-500/40 bg-blue-50/90 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25",
        icon: FileWarning,
      },
      {
        label: "Mai valutati",
        count: a?.totale_mai_valutati ?? 0,
        filter: "mai_valutati",
        tone: "border-violet-200/80 dark:border-violet-500/40 bg-violet-50/90 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-500/25",
        icon: UserX,
      },
    ];
  }, [stats]);

  if (loading && !stats) {
    return (
      <div className="mx-auto max-w-[1640px] space-y-6 px-4 py-4 sm:px-6 lg:px-8 animate-pulse">
        <div className="h-14 w-72 rounded-2xl bg-white/70 dark:bg-white/5" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="autify-surface-card h-36 p-5" />
          ))}
        </div>
        <div className="autify-surface-card h-16 p-4" />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="autify-surface-card h-80 xl:col-span-5" />
          <div className="autify-surface-card h-80 xl:col-span-7" />
        </div>
      </div>
    );
  }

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
      variants={prefersReduced ? undefined : staggerContainerVariants}
      initial={prefersReduced ? false : "hidden"}
      animate="visible"
      className="mx-auto max-w-[1640px] space-y-6 px-4 py-4 sm:px-6 lg:px-8"
    >
      {/* Hero Command Banner */}
      <motion.div
        variants={fadeSlideUpVariants}
        className="autify-surface-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
                Panoramica Operativa
              </p>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                {stats ? `${stats.copertura_scale.coperti_percentuale}% copertura` : "Live"}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Centro di Controllo Documentale
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {lastUpdated && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/80 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <Clock className="h-3.5 w-3.5" />
              Aggiornato alle {lastUpdated}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={loadStats}
            disabled={loading}
            className="cursor-pointer gap-1.5 rounded-xl bg-card/80 font-semibold shadow-xs hover:bg-card"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Aggiorna
          </Button>
        </div>
      </motion.div>

      {/* 4 Bento KPI Cards (Hero Contrast Card + 3 Liquid Glass KPI Cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12">
        {/* KPI 1: Contrast Hero Card — Copertura Globale */}
        <motion.button
          type="button"
          variants={fadeSlideUpVariants}
          onClick={() => onNavigateToUsers({ filter: "incompleti" })}
          className="cursor-pointer autify-hero-kpi xl:col-span-4 p-5 flex items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <div className="relative z-10">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-white">
              Copertura Globale
            </p>
            <div className="mt-1.5 text-4xl font-extrabold text-white tabular-nums leading-none">
              {stats ? (
                <NumberFlow
                  value={
                    kpiRevealed
                      ? Math.round(stats.copertura_scale.coperti_percentuale ?? 0)
                      : 0
                  }
                  suffix="%"
                />
              ) : (
                "—"
              )}
            </div>
            <p className="mt-2 text-xs font-medium text-white">
              {stats?.utenze_coperte ?? 0} su {stats?.totale_utenze_attive ?? 0}{" "}
              utenze con ciclo completo
            </p>
          </div>
          <svg
            width="76"
            height="76"
            viewBox="0 0 80 80"
            className="relative z-10 shrink-0 drop-shadow-[0_2px_10px_rgba(255,255,255,0.28)]"
            aria-hidden="true"
          >
            <circle
              cx="40"
              cy="40"
              r="32"
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="8"
            />
            <circle
              cx="40"
              cy="40"
              r="32"
              fill="none"
              stroke="#ffffff"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="201"
              strokeDashoffset={
                201 -
                (201 *
                  (kpiRevealed
                    ? Math.min(
                        100,
                        Math.max(
                          0,
                          Math.round(stats?.copertura_scale.coperti_percentuale ?? 0)
                        )
                      )
                    : 0)) /
                  100
              }
              transform="rotate(-90 40 40)"
              className="transition-all duration-1000 ease-out"
            />
          </svg>
        </motion.button>

        {/* KPI 2: Utenze Attive */}
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card autify-surface-card-hover xl:col-span-2 relative overflow-hidden p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Utenze Attive
              </p>
              <div className="mt-1.5 text-3xl font-extrabold text-foreground tabular-nums">
                {stats ? (
                  <NumberFlow value={kpiRevealed ? stats.totale_utenze_attive : 0} />
                ) : (
                  "—"
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                su {stats?.totale_utenze ?? 0} in archivio
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <Users className="h-5 w-5" />
            </div>
          </div>
          {trendSeries.length > 1 && (
            <AreaSparkline
              data={trendSeries}
              dataKey="valutazioni"
              height={34}
              color="var(--chart-1)"
              fill="gradient"
              {...sparkHover.sparklineProps}
            />
          )}
        </motion.div>

        {/* KPI 3: Valutazioni Attive */}
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card autify-surface-card-hover xl:col-span-3 relative overflow-hidden p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {activeSparkDatum
                  ? `Valutazioni · ${activeSparkDatum.label}`
                  : "Valutazioni Attive"}
              </p>
              <div className="mt-1.5 text-3xl font-extrabold text-foreground tabular-nums">
                {stats ? (
                  <NumberFlow
                    value={
                      !kpiRevealed
                        ? 0
                        : activeSparkDatum
                          ? activeSparkDatum.valutazioni
                          : stats.totale_valutazioni_eseguite
                    }
                  />
                ) : (
                  "—"
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                {activeSparkDatum
                  ? "Valore del mese puntato"
                  : `${stats?.utenze_coperte ?? 0} utenze coperte`}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              <ClipboardCheck className="h-5 w-5" />
            </div>
          </div>
          {trendSeries.length > 1 && (
            <LineSparkline
              data={trendSeries}
              dataKey="valutazioni"
              height={34}
              color="var(--chart-3)"
              endDot
              {...sparkHover.sparklineProps}
            />
          )}
        </motion.div>

        {/* KPI 4: Scale Mancanti */}
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card autify-surface-card-hover xl:col-span-3 relative overflow-hidden p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Scale Mancanti
              </p>
              <div className="mt-1.5 text-3xl font-extrabold text-foreground tabular-nums">
                {stats ? <NumberFlow value={kpiRevealed ? missingScalesCount : 0} /> : "—"}
              </div>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                {stats?.utenze_da_completare ?? 0} utenze da completare
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-border/70">
            <div className="rounded-xl bg-blue-500/10 px-2 py-1 text-center">
              <p className="text-[10px] font-bold uppercase text-blue-700 dark:text-blue-300">
                POS
              </p>
              <p className="text-xs font-extrabold text-blue-800 dark:text-blue-200 tabular-nums">
                {stats?.copertura_scale.pos_mancanti ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-violet-500/10 px-2 py-1 text-center">
              <p className="text-[10px] font-bold uppercase text-violet-700 dark:text-violet-300">
                San Martín
              </p>
              <p className="text-xs font-extrabold text-violet-800 dark:text-violet-200 tabular-nums">
                {stats?.copertura_scale.san_martin_mancanti ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-amber-500/10 px-2 py-1 text-center">
              <p className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                SIS
              </p>
              <p className="text-xs font-extrabold text-amber-800 dark:text-amber-200 tabular-nums">
                {stats?.copertura_scale.sis_mancanti ?? 0}
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Compliance Strip interattiva */}
      <motion.div
        variants={fadeSlideUpVariants}
        className="autify-surface-card p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-foreground">
              Stato Conformità Documentale
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {complianceItems.map((item) => {
              const Icon = item.icon;
              return (
                <motion.button
                  key={item.filter}
                  type="button"
                  whileHover={prefersReduced ? undefined : { y: -2, scale: 1.02 }}
                  whileTap={prefersReduced ? undefined : { scale: 0.97 }}
                  onClick={() => onNavigateToUsers({ filter: item.filter })}
                  className={`cursor-pointer inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${item.tone}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  <span className="rounded-full bg-white/90 dark:bg-white/5 px-2 py-0.5 text-[11px] font-extrabold tabular-nums">
                    {item.count}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Copertura Documentale + Azioni Prioritarie */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card p-6 xl:col-span-5 flex flex-col justify-between gap-5"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <PieChart className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-foreground">
                Copertura Documentale
              </h2>
              <p className="text-xs text-muted-foreground">
                Passa sugli anelli o sulla legenda per esplorare
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
            {coverageRings.length > 0 ? (
              <>
                <div className="relative flex items-center justify-center">
                  <RingChart
                    data={coverageRings}
                    size={206}
                    strokeWidth={14}
                    hoveredIndex={hoveredRing}
                    onHoverChange={setHoveredRing}
                  >
                    {coverageRings.map((_, index) => (
                      <Ring key={index} index={index} />
                    ))}
                  </RingChart>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-extrabold text-foreground tabular-nums leading-none">
                      <NumberFlow
                        value={activeRingCenter.value}
                        suffix="%"
                      />
                    </span>
                    <span className="mt-1 text-[11px] font-bold text-muted-foreground">
                      {activeRingCenter.label}
                    </span>
                  </div>
                </div>

                <Legend
                  items={coverageRings}
                  hoveredIndex={hoveredRing}
                  onHoverChange={setHoveredRing}
                  className="flex-1 min-w-[170px] space-y-3"
                >
                  <LegendItem className="flex flex-col gap-1.5 rounded-xl p-2 transition-colors hover:bg-secondary/60">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 font-semibold">
                        <LegendMarker />
                        <LegendLabel />
                      </div>
                      <LegendValue
                        className="font-extrabold tabular-nums"
                        formatValue={(v) => `${v}%`}
                      />
                    </div>
                    <LegendProgress />
                  </LegendItem>
                </Legend>
              </>
            ) : (
              <div className="h-[206px] flex items-center justify-center text-xs text-muted-foreground">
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
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-foreground">
                  Azioni Prioritarie
                </h2>
                <p className="text-xs text-muted-foreground">
                  Utenti con scale scadute, in scadenza o incomplete
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigateToUsers({ filter: "incompleti" })}
              className="gap-1 rounded-xl text-xs font-bold text-primary hover:bg-primary/10"
            >
              Vedi tutti
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="max-h-[268px] overflow-y-auto space-y-2 pr-1">
            {!stats?.ultimi_alert?.length ? (
              <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-foreground">
                  Nessuna priorità urgente
                </p>
                <p className="text-xs mt-0.5">
                  Tutte le valutazioni richieste risultano aggiornate.
                </p>
              </div>
            ) : (
              stats.ultimi_alert.slice(0, 8).map((alert, idx) => {
                const meta = formatAlertMeta(alert);
                const gradient =
                  AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
                return (
                  <motion.button
                    key={`${alert.paziente_id ?? alert.id_paziente ?? idx}-${idx}`}
                    type="button"
                    whileHover={prefersReduced ? undefined : { x: 3 }}
                    transition={{ duration: 0.15 }}
                    onClick={() =>
                      onNavigateToUsers({ search: meta.displayName })
                    }
                    className="cursor-pointer group flex w-full items-center justify-between gap-3 rounded-2xl border border-transparent bg-secondary/45 px-3 py-2.5 text-left transition-all hover:border-primary/25 hover:bg-card/90 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-xs font-extrabold text-white shadow-xs`}
                      >
                        {meta.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">
                          {meta.displayName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {meta.detailText}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        {meta.badgeLabel}
                      </span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                    </div>
                  </motion.button>
                );
              })
            )}
          </div>
        </motion.div>
      </div>

      {/* Andamento Valutazioni + Profilo Socio-Demografico */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card p-6 xl:col-span-7 flex flex-col"
        >
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-foreground">
                  Andamento Valutazioni
                </h2>
                <p className="text-xs text-muted-foreground">
                  Volume mensile delle valutazioni educative negli ultimi 6 mesi
                </p>
              </div>
            </div>
            <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
              Ultimi 6 mesi
            </span>
          </div>

          <div className="w-full pt-2">
            {trendSeries.length > 0 ? (
              <AreaChart
                data={trendSeries}
                status={loading && !stats ? "loading" : "ready"}
                aspectRatio="auto"
                className="h-[250px] w-full"
                margin={{ top: 16, right: 16, bottom: 36, left: 36 }}
              >
                <Grid
                  horizontal
                  numTicksRows={Math.min(4, Math.max(1, maxTrendY))}
                  strokeDasharray="3,4"
                  strokeOpacity={0.65}
                />
                <YAxis
                  numTicks={Math.min(4, Math.max(1, maxTrendY))}
                  formatValue={(v) =>
                    Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : ""
                  }
                />
                <Area
                  dataKey="valutazioni"
                  stroke="var(--chart-1)"
                  fillOpacity={0.26}
                />
                <XAxis
                  labels={trendShortLabels}
                  numTicks={trendShortLabels.length}
                />
                <ChartTooltip />
              </AreaChart>
            ) : (
              <div className="flex h-[250px] items-center justify-center text-xs text-muted-foreground">
                Nessun dato di andamento disponibile
              </div>
            )}
          </div>
        </motion.div>

        <motion.div
          variants={fadeSlideUpVariants}
          className="autify-surface-card p-6 xl:col-span-5 flex flex-col justify-between"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-foreground">
                Profilo Socio-Demografico
              </h2>
              <p className="text-xs text-muted-foreground">
                Distribuzione utenze attive per fascia d&apos;età e genere
              </p>
            </div>
          </div>

          <div className="w-full">
            {ageBarData.length > 0 ? (
              <BarChart
                data={ageBarData}
                xDataKey="name"
                aspectRatio="auto"
                className="h-[215px] w-full"
                margin={{ top: 14, right: 12, bottom: 34, left: 32 }}
              >
                <Grid
                  horizontal
                  numTicksRows={Math.min(4, Math.max(1, maxAgeY))}
                  strokeDasharray="3,4"
                  strokeOpacity={0.65}
                />
                <YAxis
                  numTicks={Math.min(4, Math.max(1, maxAgeY))}
                  formatValue={(v) =>
                    Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : ""
                  }
                />
                <Bar
                  dataKey="utenti"
                  colorKey="color"
                  fill="var(--chart-4)"
                  lineCap={10}
                />
                <BarXAxis />
                <ChartTooltip showCrosshair={false} />
              </BarChart>
            ) : (
              <div className="flex h-[215px] items-center justify-center text-xs text-muted-foreground">
                Nessun dato demografico disponibile
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
            {genderBreakdown.map((g) => (
              <div
                key={g.label}
                className="inline-flex items-center gap-2 rounded-full bg-secondary/70 px-3 py-1 text-xs font-semibold text-foreground"
              >
                <span className={`h-2 w-2 rounded-full ${g.dot}`} />
                <span className="text-muted-foreground">{g.label}</span>
                <span className="font-extrabold tabular-nums">{g.count}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
