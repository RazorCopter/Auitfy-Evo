"use client";

import { useState } from "react";
import { EyeOff, Info, Loader2, ShieldCheck, Undo2 } from "lucide-react";
import type { AIPreviewResponse } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const CODE_PATTERN = /(\[(?:UTENTE|PERSONA|LUOGO|ENTE|DATA|CONTATTO|INDIRIZZO|CODICE|ALTRO)_\d+\])/g;

interface AnonymizationPreviewProps {
  preview: AIPreviewResponse;
  maskTerms: string[];
  keepTerms: string[];
  busy: boolean;
  onTermsChange: (maskTerms: string[], keepTerms: string[]) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Il testo mostrato è esattamente quello inviato all'IA: il server lo verifica prima di accettarlo. */
export function AnonymizationPreview({
  preview,
  maskTerms,
  keepTerms,
  busy,
  onTermsChange,
  onCancel,
  onConfirm,
}: AnonymizationPreviewProps) {
  const [term, setTerm] = useState("");
  // La conferma vale solo per il testo che si è letto.
  const [confirmedHash, setConfirmedHash] = useState<string | null>(null);
  const confirmed = confirmedHash === preview.preview_hash;
  const values = new Map(preview.items.map((item) => [item.codice, item.valore]));

  const addTerm = () => {
    const value = term.trim();
    if (value.length < 2) return;
    onTermsChange(
      [...maskTerms.filter((t) => t !== value), value],
      keepTerms.filter((t) => t.toLowerCase() !== value.toLowerCase())
    );
    setTerm("");
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] overflow-y-auto sm:max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" />
            Controlla il testo prima dell&apos;invio
          </DialogTitle>
          <DialogDescription>
            All&apos;IA arriva solo il testo qui sotto. I nomi veri restano in
            Autify e tornano al loro posto nella relazione. Il controllo
            automatico può sbagliare: rileggi e oscura ciò che manca, anche i
            dettagli che farebbero riconoscere la persona.
          </DialogDescription>
        </DialogHeader>

        {preview.warnings.map((warning) => (
          <p
            key={warning}
            className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 p-3 text-xs font-semibold text-amber-900 dark:text-amber-300"
          >
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {warning}
          </p>
        ))}

        <div className="max-h-[38vh] space-y-4 overflow-y-auto rounded-xl border border-border bg-white dark:bg-white/5 p-4">
          {preview.sections.map((section) => (
            <section key={section.titolo} className="space-y-1">
              <h3 className="text-xs font-extrabold text-muted-foreground">
                {section.titolo}
              </h3>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                {section.testo.split(CODE_PATTERN).map((part, index) =>
                  index % 2 === 1 ? (
                    <mark
                      key={index}
                      title={values.get(part)}
                      className="rounded bg-emerald-100 dark:bg-emerald-500/25 px-1 text-xs font-bold text-emerald-900 dark:text-emerald-300"
                    >
                      {part}
                    </mark>
                  ) : (
                    part
                  )
                )}
              </p>
            </section>
          ))}
        </div>

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            addTerm();
          }}
        >
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            maxLength={200}
            aria-label="Parola o frase da oscurare"
            placeholder="Scrivi una parola o una frase da oscurare"
            className="rounded-xl"
          />
          <Button
            type="submit"
            variant="outline"
            disabled={busy || term.trim().length < 2}
            className="gap-1.5 rounded-xl"
          >
            <EyeOff className="h-4 w-4" />
            Oscura
          </Button>
        </form>

        {(preview.items.length > 0 || keepTerms.length > 0) && (
          <details className="rounded-xl border border-border p-3 text-xs">
            <summary className="cursor-pointer font-bold">
              Dati oscurati ({preview.items.length})
            </summary>
            <ul className="mt-2 max-h-44 space-y-1.5 overflow-y-auto">
              {preview.items.map((item) => (
                <li key={item.codice} className="flex items-center gap-2">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300">{item.codice}</span>
                  <span className="min-w-0 flex-1 truncate">{item.valore}</span>
                  {item.ripristinabile && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onTermsChange(maskTerms, [...keepTerms, item.valore])
                      }
                      className="font-semibold text-muted-foreground underline"
                    >
                      Non oscurare
                    </button>
                  )}
                  {maskTerms.some(
                    (t) => t.toLowerCase() === item.valore.toLowerCase()
                  ) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onTermsChange(
                          maskTerms.filter(
                            (t) => t.toLowerCase() !== item.valore.toLowerCase()
                          ),
                          keepTerms
                        )
                      }
                      className="font-semibold text-muted-foreground underline"
                    >
                      Togli
                    </button>
                  )}
                </li>
              ))}
              {keepTerms.map((value) => (
                <li key={`keep-${value}`} className="flex items-center gap-2">
                  <span className="font-bold text-amber-800 dark:text-amber-300">In chiaro</span>
                  <span className="min-w-0 flex-1 truncate">{value}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onTermsChange(
                        maskTerms,
                        keepTerms.filter((t) => t !== value)
                      )
                    }
                    className="inline-flex items-center gap-1 font-semibold text-muted-foreground underline"
                  >
                    <Undo2 className="h-3 w-3" />
                    Oscura di nuovo
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}

        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 p-3 text-xs font-semibold text-amber-900 dark:text-amber-300">
          <Checkbox
            checked={confirmed}
            disabled={busy}
            onCheckedChange={(v) =>
              setConfirmedHash(v ? preview.preview_hash : null)
            }
          />
          <span>
            Ho riletto il testo: non contiene dati che fanno riconoscere
            l&apos;utente.
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl"
          >
            Annulla
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={busy || !confirmed}
            className="gap-2 rounded-xl font-bold"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Invia all&apos;IA
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
