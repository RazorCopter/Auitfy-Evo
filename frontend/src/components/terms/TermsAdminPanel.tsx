"use client";

import { ROLE_LABELS } from "@/lib/auth/session";
import type { UserRole } from "@/lib/types";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TermsReader } from "./TermsReader";
import { termsApi, termsDate, type TermsDocument } from "./terms-api";

export function TermsAdminPanel() {
  const [registry, setRegistry] = useState<Awaited<ReturnType<typeof termsApi.registry>>>();
  const [history, setHistory] = useState<Awaited<ReturnType<typeof termsApi.history>>>([]);
  const [selected, setSelected] = useState<TermsDocument>();
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([termsApi.registry(), termsApi.history()]).then(
      ([data, versions]) => { if (active) { setRegistry(data); setHistory(versions); } },
      (failure: Error) => { if (active) setError(failure.message); },
    );
    return () => { active = false; };
  }, [attempt]);

  async function perform(action: () => Promise<void>) {
    setError(undefined);
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Operazione non disponibile.");
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>Termini e Condizioni</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={() => { setError(undefined); setAttempt(attempt + 1); }}>Riprova</Button>
          </div>
        )}
        {!registry && !error && <p role="status">Caricamento del registro…</p>}
        {registry && (
          <>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Versione applicabile", registry.version],
                ["Operatori attivi", registry.active_operators],
                ["Prese visioni correnti", registry.acknowledged],
                ["Da confermare", registry.pending],
                ["Copertura", registry.coverage.toLocaleString("it-IT") + "%"],
                ["Ultimo aggiornamento", termsDate(registry.published_at)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border bg-muted/30 p-3">
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">Registro delle prese visioni</h3>
              <Button variant="outline" size="sm" onClick={() => void perform(termsApi.downloadRegistry)}>Esporta CSV</Button>
            </div>
            <div role="region" aria-label="Registro operatori" tabIndex={0} className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40">
                  <tr>{["Operatore", "Ruolo", "Versione", "Data e ora", "Stato"].map((label) =>
                    <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {registry.operators.map((row) => (
                    <tr key={row.username} className="border-t">
                      <td className="px-3 py-2 font-medium">{row.username}</td>
                      <td className="px-3 py-2">{ROLE_LABELS[row.role as UserRole] ?? row.role}</td>
                      <td className="px-3 py-2">{row.terms_version ?? "—"}</td>
                      <td className="px-3 py-2">{row.acknowledged_at ? termsDate(row.acknowledged_at, true) : "—"}</td>
                      <td className="px-3 py-2">{row.current_confirmed ? "Confermata" : "Da confermare"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <section className="space-y-3">
              <h3 className="font-semibold">Versioni pubblicate</h3>
              <ul className="space-y-2">
                {history.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
                    <span>{item.effective_at
                      ? "Versione " + item.version + " · In vigore dal " + termsDate(item.effective_at)
                      : "Testo precedente · Aggiornato il " + termsDate(item.published_at)}</span>
                    <Button size="sm" variant="outline" onClick={() =>
                      void perform(async () => setSelected(await termsApi.document(item.version)))
                    }>Consulta<span className="sr-only"> versione {item.version}</span></Button>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
        <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(undefined); }}>
          <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto bg-card sm:max-w-5xl">
            <DialogHeader>
              <DialogTitle>Termini e Condizioni</DialogTitle>
              <DialogDescription>{selected?.effective_at ? "Versione " + selected.version : "Testo precedente"}</DialogDescription>
            </DialogHeader>
            {selected && <TermsReader document={selected} />}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
