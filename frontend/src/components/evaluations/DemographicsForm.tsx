"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export interface DemographicsData {
  livello_assistenza?: string;
  livello_dipendenza?: string;
  percentuale_disabilita?: string;
  anno_certificato?: string;
  altro_condizioni?: string;
  informatore_nome?: string;
  informatore_relazione?: string;
  informatore_frequenza?: string;
  [key: string]: unknown;
}

interface DemographicsFormProps {
  value: DemographicsData;
  onChange: (next: DemographicsData) => void;
}

const CONDITIONS: { key: string; label: string }[] = [
  { key: "spettro_autistico", label: "Spettro Autistico" },
  { key: "dis_fisica", label: "Disabilità fisica" },
  { key: "dis_sensoriale", label: "Disabilità sensoriale" },
  { key: "epilessia", label: "Epilessia" },
  { key: "salute_mentale", label: "Salute mentale" },
  { key: "disturbi_condotta", label: "Disturbi della condotta" },
];

export function DemographicsForm({ value, onChange }: DemographicsFormProps) {
  const update = (patch: Partial<DemographicsData>) =>
    onChange({ ...value, ...patch });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-muted-foreground">
            Livello di supporto abituale
          </Label>
          <select
            value={String(value.livello_assistenza ?? "")}
            onChange={(e) => update({ livello_assistenza: e.target.value })}
            className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
          >
            <option value="">Seleziona...</option>
            <option value="Intermittente">Intermittente</option>
            <option value="Limitato">Limitato</option>
            <option value="Esteso">Esteso</option>
            <option value="Generalizzato">Generalizzato</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-muted-foreground">
            Grado di autonomia / dipendenza
          </Label>
          <select
            value={String(value.livello_dipendenza ?? "")}
            onChange={(e) => update({ livello_dipendenza: e.target.value })}
            className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
          >
            <option value="">Seleziona...</option>
            <option value="Grado I">Grado I</option>
            <option value="Grado II">Grado II</option>
            <option value="Grado III">Grado III</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-muted-foreground">
            Percentuale riconosciuta (%)
          </Label>
          <Input
            value={String(value.percentuale_disabilita ?? "")}
            onChange={(e) => update({ percentuale_disabilita: e.target.value })}
            placeholder="Es. 100"
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-muted-foreground">
            Anno certificazione
          </Label>
          <Input
            value={String(value.anno_certificato ?? "")}
            onChange={(e) => update({ anno_certificato: e.target.value })}
            placeholder="Es. 2024"
            className="rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-bold text-muted-foreground">
          Caratteristiche associate
        </Label>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {CONDITIONS.map((c) => {
            const checked = Boolean(value[c.key]);
            return (
              <label
                key={c.key}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-secondary/40 px-3 py-2 text-xs font-medium hover:bg-secondary/70"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(v) => update({ [c.key]: Boolean(v) })}
                />
                <span>{c.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-muted-foreground">
            Informatore principale
          </Label>
          <Input
            value={String(value.informatore_nome ?? "")}
            onChange={(e) => update({ informatore_nome: e.target.value })}
            placeholder="Nome e cognome"
            className="rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-muted-foreground">
            Relazione con l&apos;utente
          </Label>
          <Input
            value={String(value.informatore_relazione ?? "")}
            onChange={(e) => update({ informatore_relazione: e.target.value })}
            placeholder="Es. Genitore, Educatore"
            className="rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-bold text-muted-foreground">
            Frequenza contatto
          </Label>
          <Input
            value={String(value.informatore_frequenza ?? "")}
            onChange={(e) => update({ informatore_frequenza: e.target.value })}
            placeholder="Es. Quotidiana"
            className="rounded-xl"
          />
        </div>
      </div>
    </div>
  );
}
