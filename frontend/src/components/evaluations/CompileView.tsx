"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { Patient, Scale } from "@/lib/types";
import { StandardWizardView } from "@/components/evaluations/StandardWizardView";
import { SisWizardView } from "@/components/evaluations/SisWizardView";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface CompileViewProps {
  defaultOperator?: string;
  initialPatient?: Patient | null;
  initialScaleId?: string | null;
  onCompleted?: () => void;
}

function isSisScale(scale: Scale | undefined): boolean {
  if (!scale) return false;
  const id = scale.id.toLowerCase();
  const nome = scale.nome.toLowerCase();
  return (
    id.includes("sis") ||
    nome.includes("sis") ||
    nome.includes("supports intensity")
  );
}

export function CompileView({
  defaultOperator = "",
  initialPatient = null,
  initialScaleId = null,
  onCompleted,
}: CompileViewProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [scales, setScales] = useState<Scale[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedPatient, setSelectedPatient] = useState(initialPatient);
  const pageSize = 50;
  const [selectedScaleId, setSelectedScaleId] = useState(initialScaleId ?? "");
  const [activeWizard, setActiveWizard] = useState<"none" | "standard" | "sis">(
    "none"
  );
  const [slothSettled, setSlothSettled] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlothSettled(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const result = await autifyApi.getScales();
        if (active) setScales(result);
      } catch (err) {
        toast.error(
          err instanceof ApiError
            ? err.message
            : "Impossibile caricare utenti e scale."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const result = await autifyApi.getPatients({
          page, page_size: pageSize, status: "active", search: search.trim(),
        });
        if (active) {
          setPatients(result.items);
          setTotal(result.total);
        }
      } catch {
        if (active) {
          setPatients([]);
          setTotal(0);
          toast.error("Impossibile caricare gli utenti.");
        }
      } finally {
        if (active) setLoadingPatients(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, search]);
  const selectedScale = scales.find((s) => s.id === selectedScaleId);

  if (activeWizard === "standard" && selectedPatient && selectedScaleId) {
    return (
      <StandardWizardView
        patient={selectedPatient}
        scaleId={selectedScaleId}
        defaultOperator={selectedPatient.operatore_referente || defaultOperator}
        loggedOperator={defaultOperator}
        onCancel={() => setActiveWizard("none")}
        onCompleted={() => {
          setActiveWizard("none");
          onCompleted?.();
        }}
      />
    );
  }

  if (activeWizard === "sis" && selectedPatient && selectedScaleId) {
    return (
      <SisWizardView
        patient={selectedPatient}
        scaleId={selectedScaleId}
        defaultOperator={selectedPatient.operatore_referente || defaultOperator}
        loggedOperator={defaultOperator}
        onCancel={() => setActiveWizard("none")}
        onCompleted={() => {
          setActiveWizard("none");
          onCompleted?.();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
      <div className="autify-surface-card p-6 sm:p-10 space-y-6 text-center">
        <div className="relative mx-auto h-32 w-32 flex items-center justify-center">
          <img
            src="/images/bradipo-particelle.webp"
            alt="Autify Mascotte"
            className={`absolute inset-0 h-full w-full object-contain transition-all duration-1000 ease-out ${
              slothSettled
                ? "opacity-0 scale-75 rotate-12"
                : "opacity-100 scale-105 rotate-0 animate-pulse"
            }`}
          />
          <img
            src="/images/bradipo-statico.webp"
            alt="Autify Mascotte"
            className={`absolute inset-0 h-full w-full object-contain transition-all duration-700 ease-out ${
              slothSettled ? "opacity-100 scale-100" : "opacity-0 scale-90"
            }`}
          />
        </div>

        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            Nuova Valutazione
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Seleziona l&apos;utente e la scala di valutazione da compilare
          </p>
        </div>

        {loading ? (
          <p className="py-6 text-sm text-muted-foreground">
            Caricamento elenchi...
          </p>
        ) : (
          <div className="space-y-4 text-left">
            <div className="space-y-1.5">
              <Label htmlFor="compile-patient" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <UserCheck className="h-3.5 w-3.5 text-primary" />
                Utente
              </Label>
              <Input aria-label="Cerca utenti per nome o cognome" placeholder="Cerca per nome o cognome"
                value={search} onChange={(event) => {
                  setLoadingPatients(true);
                  setSearch(event.target.value);
                  setPage(1);
                }} />
              <select id="compile-patient"
                disabled={loadingPatients}
                value={selectedPatient?.id ?? ""}
                onChange={(e) => setSelectedPatient(patients.find((p) => p.id === e.target.value) ?? null)}
                className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-medium"
              >
                <option value="">Seleziona un utente attivo...</option>
                {selectedPatient && !patients.some((p) => p.id === selectedPatient.id) && (
                  <option value={selectedPatient.id}>{selectedPatient.cognome} {selectedPatient.nome}</option>
                )}
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.cognome} {p.nome} ({p.id})
                    {p.operatore_referente ? ` · Ref: ${p.operatore_referente}` : ""}
                  </option>
                ))}
              </select>
              <div className="flex items-center justify-between gap-2 text-sm" aria-busy={loadingPatients}>
                <Button type="button" variant="outline" disabled={loadingPatients || page === 1}
                  onClick={() => { setLoadingPatients(true); setPage(page - 1); }}>Indietro</Button>
                <span aria-live="polite">{loadingPatients ? "Caricamento" : `Pagina ${page} di ${Math.max(1, Math.ceil(total / pageSize))}`}</span>
                <Button type="button" variant="outline" disabled={loadingPatients || page * pageSize >= total}
                  onClick={() => { setLoadingPatients(true); setPage(page + 1); }}>Avanti</Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                Scala di Valutazione
              </Label>
              <select
                value={selectedScaleId}
                onChange={(e) => setSelectedScaleId(e.target.value)}
                className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-medium"
              >
                <option value="">Seleziona una scala...</option>
                {scales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </div>

            <Button
              disabled={!selectedPatient || !selectedScaleId}
              onClick={() =>
                setActiveWizard(isSisScale(selectedScale) ? "sis" : "standard")
              }
              className="mt-2 h-11 w-full gap-2 rounded-xl font-bold"
            >
              Inizia Compilazione
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
