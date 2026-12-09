"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { APP_VERSION } from "@/lib/version";
import { TermsReader } from "@/components/terms/TermsReader";
import { termsApi, termsDate, type TermsStatus } from "@/components/terms/terms-api";

interface AboutTermsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AboutTermsDialog({ open, onOpenChange }: AboutTermsDialogProps) {
  const [status, setStatus] = useState<TermsStatus>();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    termsApi.current().then(
      (result) => { if (active) setStatus(result); },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, [open, attempt]);

  async function confirm() {
    if (!status || !checked || saving) return;
    setSaving(true);
    try {
      setStatus(await termsApi.confirm(status.document));
      setChecked(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Conferma non disponibile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(value) => {
      if (!value) {
        setStatus(undefined);
        setError(undefined);
        setChecked(false);
      }
      onOpenChange(value);
    }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto bg-card sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-xl font-bold">
            <img src="/images/logo_autify_int.png" alt="Autify" className="h-10 w-auto object-contain dark:hidden" />
            <img src="/images/logoAutifyDark.png" alt="Autify" className="hidden h-10 w-auto object-contain dark:block" />
            About &amp; Termini
          </DialogTitle>
          <DialogDescription>Autify v{APP_VERSION} · © Gianvito Bleve</DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => { setError(undefined); setAttempt(attempt + 1); }}>Riprova</Button>
          </div>
        ) : status ? (
          <>
            <p className="text-sm">
              {status.acknowledged_at
                ? "Presa visione confermata il " + termsDate(status.acknowledged_at, true)
                : status.required ? "Presa visione richiesta" : "Versione corrente senza presa visione obbligatoria"}
            </p>
            {!status.acknowledged_at && (
              <div className="space-y-2">
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1 accent-primary" checked={checked}
                    onChange={(event) => setChecked(event.target.checked)} />
                  Dichiaro di aver preso visione dei Termini e Condizioni di Utilizzo di Autify.
                </label>
                <Button size="sm" disabled={!checked || saving} onClick={confirm}>Conferma presa visione</Button>
              </div>
            )}
            <TermsReader document={status.document} />
          </>
        ) : <p role="status" className="text-sm">Caricamento dei termini…</p>}
      </DialogContent>
    </Dialog>
  );
}
