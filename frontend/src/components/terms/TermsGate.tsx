"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { TermsReader } from "./TermsReader";
import { termsApi, type TermsStatus } from "./terms-api";

export function TermsGate({ status, isAdmin, onContinue, onRetry, onLogout, onRecovery }: {
  status: TermsStatus | null;
  isAdmin: boolean;
  onContinue: (status: TermsStatus) => void;
  onRetry: () => void;
  onLogout: () => void;
  onRecovery: () => Promise<void>;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => { heading.current?.focus(); }, []);

  async function submit() {
    if (!status || !checked || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      onContinue(await termsApi.confirm(status.document));
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setChecked(false);
        onRetry();
      }
      setError(error instanceof Error ? error.message : "Conferma non disponibile.");
    } finally {
      setBusy(false);
    }
  }

  async function recover() {
    setBusy(true);
    setError(undefined);
    try {
      await onRecovery();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Esportazione non disponibile.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main aria-labelledby="terms-title" className="mx-auto min-h-dvh max-w-6xl space-y-6 p-4 sm:p-8">
      <header className="space-y-3 border-b pb-5">
        <img src="/images/logo_autify_int.png" alt="Autify" className="h-14 w-auto object-contain dark:hidden" />
        <img src="/images/logoAutifyDark.png" alt="Autify" className="hidden h-14 w-auto object-contain dark:block" />
        <h1 id="terms-title" ref={heading} tabIndex={-1} className="w-fit rounded text-2xl font-bold sm:text-3xl">
          Termini e Condizioni di Utilizzo
        </h1>
        <p className="text-sm text-muted-foreground">
          {status ? "È richiesta la presa visione per proseguire." : "I Termini e Condizioni non sono al momento disponibili."}
        </p>
      </header>
      <div className="space-y-4 rounded-xl border bg-card p-4">
        {status && (
          <label className="flex items-start gap-3 text-sm font-medium">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
              checked={checked} onChange={(event) => setChecked(event.target.checked)} />
            Dichiaro di aver preso visione dei Termini e Condizioni di Utilizzo di Autify.
          </label>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2">
          {status ? (
            <Button disabled={!checked || busy} onClick={submit}>Conferma e continua</Button>
          ) : <Button onClick={onRetry}>Riprova</Button>}
          <Button variant="outline" onClick={onLogout}>Esci</Button>
          {isAdmin && <Button variant="outline" disabled={busy} onClick={recover}>Scarica backup</Button>}
        </div>
      </div>
      {status && <TermsReader document={status.document} />}
    </main>
  );
}
