"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import type { AIJobDetail } from "@/lib/types";
import { ParticleSphere, type ParticleSphereState } from "@/components/shared/ParticleSphere";
import { cn } from "@/lib/utils";

/** "review" è l'attesa della conferma sul testo anonimizzato; nelle altre fasi lavora il server. */
export type AiAnalysisPhase = "anonymizing" | "review" | "running";

interface AiAnalysisProgressProps {
  phase: AiAnalysisPhase;
  /** Vero se il testo anonimizzato va controllato prima dell'invio. */
  needsReview: boolean;
  /** Durata misurata dell'anonimizzazione, quando è finita. */
  anonymizedSeconds: number | null;
  /** Stato letto dal server; null finché la richiesta non è stata accettata. */
  job: AIJobDetail | null;
  /** Fonti inviate, per esempio "6 valutazioni, 1 allegato". */
  sources: string;
}

const secondsBetween = (start?: string | null, end?: string | null) =>
  start && end ? Math.max(0, (Date.parse(end) - Date.parse(start)) / 1000) : null;

const formatSeconds = (value: number) => {
  if (value < 1) return "meno di 1 s";
  const total = Math.round(value);
  return total < 60 ? `${total} s` : `${Math.floor(total / 60)} min ${total % 60} s`;
};

const formatClock = (value: number) =>
  `${Math.floor(value / 60)}:${String(Math.floor(value) % 60).padStart(2, "0")}`;

/** Ogni passaggio e ogni tempo sono reali: qui non si simula nulla. */
export function AiAnalysisProgress({
  phase,
  needsReview,
  anonymizedSeconds,
  job,
  sources,
}: AiAnalysisProgressProps) {
  const [elapsed, setElapsed] = useState(0);

  // Il cronometro si ferma mentre si legge il testo anonimizzato.
  useEffect(() => {
    if (phase === "review") return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const passed = (now - last) / 1000;
      last = now;
      setElapsed((value) => value + passed);
    }, 500);
    return () => clearInterval(timer);
  }, [phase]);

  const active =
    phase === "anonymizing"
      ? "anonymize"
      : phase === "review"
        ? "review"
        : !job?.sent_at
          ? "queue"
          : !job.received_at
            ? "write"
            : "save";
  const sphere = (
    {
      anonymize: "scanning",
      review: "paused",
      queue: "waiting",
      write: "writing",
      save: "saving",
    } satisfies Record<typeof active, ParticleSphereState>
  )[active];

  const expected = job?.expected_seconds;
  const writingFor = secondsBetween(job?.sent_at, job?.server_time) ?? 0;
  const estimate = !expected
    ? "Il tempo dipende dal modello e dalla quantità di testo."
    : writingFor > expected * 1.5
      ? `Sta impiegando più del solito: in genere bastano ${formatSeconds(expected)}.`
      : `Di solito questo modello impiega circa ${formatSeconds(expected)}.`;

  const steps = [
    { id: "anonymize", label: "Anonimizzazione dei dati", note: sources, time: anonymizedSeconds },
    ...(needsReview
      ? [
          {
            id: "review",
            label: "Il tuo controllo del testo",
            note: "Nulla parte finché non confermi.",
            time: null,
          },
        ]
      : []),
    {
      id: "queue",
      label: "Richiesta presa in carico",
      note: "In coda: parte appena il server è libero.",
      time: secondsBetween(job?.created_at, job?.sent_at),
    },
    {
      id: "write",
      label: "Il modello scrive la relazione",
      note: estimate,
      time: secondsBetween(job?.sent_at, job?.received_at),
    },
    { id: "save", label: "Nomi rimessi al loro posto e bozza salvata", note: "", time: null },
  ];
  const current = steps.findIndex((step) => step.id === active);

  return (
    <div className="flex flex-col items-center gap-5 py-2">
      <div className="flex flex-col items-center">
        <ParticleSphere state={sphere} />
        <span className="text-2xl font-bold tabular-nums text-foreground">{formatClock(elapsed)}</span>
      </div>

      <p className="sr-only" role="status">
        {steps[current].label}
      </p>
      <ol className="w-full max-w-sm space-y-3">
        {steps.map((step, index) => {
          const done = index < current;
          const running = index === current;
          return (
            <li key={step.id} className="flex gap-3 text-sm">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                {done ? (
                  <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-300" />
                ) : running ? (
                  <Loader2 className="h-4 w-4 text-primary motion-safe:animate-spin" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn(running ? "font-bold text-foreground" : "text-muted-foreground")}>
                  {step.label}
                </p>
                {step.note && (running || index === 0) && (
                  <p className="text-xs text-muted-foreground">{step.note}</p>
                )}
              </div>
              {done && step.time !== null && (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {formatSeconds(step.time)}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {job && (
        <p className="text-center text-xs text-muted-foreground">
          Puoi cambiare pagina: l&apos;analisi continua e una notifica ti avvisa quando è pronta.
        </p>
      )}
    </div>
  );
}
