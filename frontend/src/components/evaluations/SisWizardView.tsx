"use client";

import { todayInRome } from "@/lib/evaluation-date";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Save,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { Answer, OperatorSummary, Patient, Scale, ScaleSection, SISItemResponse } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface SisWizardViewProps {
  patient: Patient;
  scaleId: string;
  defaultOperator?: string;
  loggedOperator?: string;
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
  legend: string[];
}[] = [
  {
    key: "F",
    label: "Frequenza",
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
  onCancel,
  onCompleted,
}: SisWizardViewProps) {
  const [scale, setScale] = useState<Scale | null>(null);
  const [operators, setOperators] = useState<OperatorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [macroStep, setMacroStep] = useState(0);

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

  const isComplete = (section: ScaleSection) => section.domande.every((q) => {
    const answer = fdtAnswers[q.codice || q.id_domanda];
    return answer?.F !== undefined && answer.D !== undefined && answer.T !== undefined;
  });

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
      toast.warning("Seleziona frequenza, durata e tipo di sostegno per ogni item.");
      setMacroStep(sec1Subscales.every(isComplete) ? 2 : 1);
      return;
    }
    if (sec3Sections.some((section) => section.domande.some(
      (q) => sez3Answers[q.codice || q.id_domanda] === undefined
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
          const key = q.codice || q.id_domanda;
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
    <div className="space-y-4">
      {sections.map((sec) => (
        <div key={sec.titolo_sezione} className="space-y-3">
          <h3 className="text-sm font-extrabold text-primary">
            {sec.titolo_sezione}
          </h3>
          {sec.domande.map((q) => {
            const key = q.codice || q.id_domanda;
            const current = fdtAnswers[key] ?? {};
            return (
              <div
                key={key}
                className="rounded-2xl border border-border bg-secondary/30 p-4 space-y-3"
              >
                <p className="text-sm font-bold text-foreground">
                  <span className="mr-2 text-primary">{key}.</span>
                  {q.testo_domanda}
                </p>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {FDT_LABELS.map((dim) => {
                    const maxAllowed = key === "A3" && dim.key === "F" ? 3 : 4;
                    return (
                      <div key={dim.key} className="space-y-1.5">
                        <span className="text-[11px] font-bold text-muted-foreground">
                          {dim.label} (0–{maxAllowed})
                        </span>
                        <div className="flex gap-1.5">
                          {[0, 1, 2, 3, 4].map((val) => {
                            const disabled = val > maxAllowed;
                            const active = current[dim.key] === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                disabled={disabled}
                                title={dim.legend[val]}
                                onClick={() => updateFdt(key, dim.key, val)}
                                className={`h-8 flex-1 rounded-lg border text-xs font-extrabold transition-colors ${
                                  disabled
                                    ? "border-border/50 bg-muted/40 text-muted-foreground/40 cursor-not-allowed line-through"
                                    : active
                                      ? "border-primary bg-primary text-white"
                                      : "border-border bg-card text-foreground hover:bg-secondary"
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {dim.legend[current[dim.key] ?? -1] ?? ""}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ))}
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
          <Badge variant="secondary" className="font-bold">
            Step {macroStep + 1} di {MACRO_STEPS.length}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {MACRO_STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setMacroStep(idx)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                macroStep === idx
                  ? "bg-primary text-white"
                  : idx < macroStep
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              {idx + 1}. {label}
            </button>
          ))}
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
                  <UserCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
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
            <h2 className="text-lg font-extrabold text-foreground">
              Sezione 1 — Scala dei Bisogni di Sostegno (A–F)
            </h2>
            {sec1Subscales.length > 1 ? (
              <Tabs defaultValue={sec1Subscales[0]?.titolo_sezione}>
                <TabsList className="flex flex-wrap h-auto gap-1">
                  {sec1Subscales.map((sub) => (
                    <TabsTrigger
                      key={sub.titolo_sezione}
                      value={sub.titolo_sezione}
                      className="text-xs font-bold"
                    >
                      {sub.codice_sezione ?? sub.titolo_sezione}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {sec1Subscales.map((sub) => (
                  <TabsContent
                    key={sub.titolo_sezione}
                    value={sub.titolo_sezione}
                    className="mt-4"
                  >
                    {renderFdtSections([sub])}
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              renderFdtSections(sec1Subscales)
            )}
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
                  const key = q.codice || q.id_domanda;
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

            <label className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-900 cursor-pointer">
              <Checkbox
                checked={sez3Confirmed}
                onCheckedChange={(v) => setSez3Confirmed(Boolean(v))}
              />
              <span className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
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
                Ranking Top-4 (Sezione 2) &amp; Riepilogo
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Trascina le aree di protezione e tutela in ordine di priorità (le
                prime 4 verranno evidenziate nell&apos;analisi).
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-secondary/40 p-4 text-xs space-y-1">
              <p className="font-bold text-foreground flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Pronto per il salvataggio della valutazione SIS
              </p>
              <p className="text-muted-foreground">
                Item Sez. 1–2 compilati: {Object.keys(fdtAnswers).length} · Conferma
                Sez. 3: {sez3Confirmed ? "Sì" : "No"}
              </p>
            </div>
          </div>
        )}

        {/* Footer Navigazione Macro-Step */}
        <div className="flex items-center justify-between border-t border-border pt-4">
          <Button
            variant="outline"
            disabled={macroStep === 0}
            onClick={() => setMacroStep((s) => Math.max(0, s - 1))}
            className="gap-1.5 rounded-xl"
          >
            <ArrowLeft className="h-4 w-4" />
            Step Precedente
          </Button>

          {macroStep < MACRO_STEPS.length - 1 ? (
            <Button
              onClick={() =>
                setMacroStep((s) => Math.min(MACRO_STEPS.length - 1, s + 1))
              }
              className="gap-1.5 rounded-xl font-bold"
            >
              Step Successivo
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
    </div>
  );
}
