"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BookOpen, Clock, Play, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { EvaluationDraft, Patient, Scale } from "@/lib/types";
import { StandardWizardView } from "@/components/evaluations/StandardWizardView";
import { SisWizardView } from "@/components/evaluations/SisWizardView";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  const [drafts, setDrafts] = useState<EvaluationDraft[]>([]);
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
  const [resumeFromDraftCard, setResumeFromDraftCard] = useState(false);
  const [slothSettled, setSlothSettled] = useState(false);

  const loadDrafts = useCallback(async () => {
    try {
      const list = await autifyApi.getEvaluationDrafts();
      setDrafts(list);
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    if (activeWizard === "none") {
      loadDrafts();
    }
  }, [activeWizard, loadDrafts]);

  const handleResumeDraft = (draft: EvaluationDraft) => {
    const matchedPatient = patients.find((p) => p.id === draft.id_paziente);
    const fullName = (draft.patient_name ?? "").trim();
    const spaceIdx = fullName.indexOf(" ");
    const fallbackPatient: Patient = matchedPatient ?? {
      id: draft.id_paziente,
      cognome: spaceIdx > 0 ? fullName.slice(0, spaceIdx) : fullName || draft.id_paziente,
      nome: spaceIdx > 0 ? fullName.slice(spaceIdx + 1) : "",
      attivo: true,
      operatore_referente: draft.nome_operatore || null,
    };
    setSelectedPatient(fallbackPatient);
    setSelectedScaleId(draft.id_scala);
    const sc = scales.find((s) => s.id === draft.id_scala);
    setResumeFromDraftCard(true);
    setActiveWizard(
      draft.scale_kind === "sis" || isSisScale(sc) ? "sis" : "standard"
    );
  };

  const handleDeleteDraft = async (draft: EvaluationDraft) => {
    try {
      await autifyApi.deleteEvaluationDraft(draft.id);
      try {
        window.localStorage.removeItem(
          `autify_std_draft_${draft.id_paziente}_${draft.id_scala}`
        );
        window.localStorage.removeItem(
          `autify_sis_draft_${draft.id_paziente}_${draft.id_scala}`
        );
      } catch {
        // ignore
      }
      setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      toast.success("Bozza eliminata.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Impossibile eliminare la bozza."
      );
    }
  };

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
        autoResumeDraft={resumeFromDraftCard}
        onCancel={() => {
          setResumeFromDraftCard(false);
          setActiveWizard("none");
        }}
        onCompleted={() => {
          setResumeFromDraftCard(false);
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
        autoResumeDraft={resumeFromDraftCard}
        onCancel={() => {
          setResumeFromDraftCard(false);
          setActiveWizard("none");
        }}
        onCompleted={() => {
          setResumeFromDraftCard(false);
          setActiveWizard("none");
          onCompleted?.();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 space-y-5">
      {drafts.length > 0 && (
        <div className="autify-surface-card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-700 dark:text-amber-400" />
              <h2 className="text-sm font-extrabold text-foreground">
                Bozze in corso ({drafts.length})
              </h2>
            </div>
            <span className="text-[11px] font-medium text-muted-foreground">
              Riprendi da dove hai interrotto
            </span>
          </div>
          <div className="space-y-2.5">
            {drafts.map((d) => {
              const pct =
                d.total_count > 0
                  ? Math.min(100, Math.round((d.answered_count / d.total_count) * 100))
                  : 0;
              return (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-secondary/35 px-4 py-3 text-left"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold text-foreground truncate">
                        {d.patient_name || d.id_paziente}
                      </p>
                      <Badge variant="secondary" className="text-[10px] font-bold">
                        {d.answered_count}/{d.total_count} ({pct}%)
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {d.scale_name || d.id_scala} · Aggiornata:{" "}
                      {new Date(d.updated_at).toLocaleString("it-IT", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleResumeDraft(d)}
                      className="h-8 gap-1.5 rounded-xl text-xs font-bold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Riprendi
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDeleteDraft(d)}
                      aria-label="Elimina bozza"
                      title="Elimina bozza"
                      className="h-8 w-8 rounded-xl text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
              onClick={() => {
                setResumeFromDraftCard(false);
                setActiveWizard(isSisScale(selectedScale) ? "sis" : "standard");
              }}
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
