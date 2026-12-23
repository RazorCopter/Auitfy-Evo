"use client";

import { useState } from "react";
import { toast } from "sonner";
import HoldButton from "@/components/kokonutui/hold-button";
import { Button } from "@/components/ui/button";
import { autifyApi, ApiError } from "@/lib/api";
import type { SisCorrectionPreview } from "@/lib/api/endpoints";

const DIMENSIONS = { F: "frequenza", D: "durata", T: "tipo di sostegno" };

const message = (error: unknown) =>
  error instanceof ApiError ? error.message : "Operazione non riuscita";

/** Anteprima, correzione e annullamento dei voti SIS oltre il massimo del modulo. */
export function SisCorrectionPanel() {
  const [preview, setPreview] = useState<SisCorrectionPreview | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action?: () => Promise<string>) {
    setBusy(true);
    try {
      if (action) toast.success(await action());
    } catch (error) {
      toast.error(message(error));
    }
    try {
      setPreview(await autifyApi.getSisCorrections());
    } catch (error) {
      setPreview(null);
      toast.error(message(error));
    }
    setBusy(false);
  }

  return (
    <div className="autify-surface-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-extrabold">Voti SIS fuori scala</h2>
          <p className="text-xs text-muted-foreground">
            Cerca i voti più alti del massimo previsto dal modulo SIS. Nulla cambia senza conferma.
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run()} className="rounded-xl font-bold">
          {busy ? "Attendere..." : "Cerca"}
        </Button>
      </div>

      {preview && preview.valutazioni.length === 0 && (
        <p className="text-sm">Nessun voto fuori scala.</p>
      )}

      {preview && preview.valutazioni.length > 0 && (
        <>
          <ul className="max-h-72 space-y-3 overflow-y-auto text-sm">
            {preview.valutazioni.map((evaluation) => (
              <li key={evaluation.id_valutazione}>
                <p className="font-bold">
                  {evaluation.utente}
                  {evaluation.data ? ` · ${evaluation.data.split("-").reverse().join("/")}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {evaluation.voti
                    .map((v) => `${v.domanda} ${DIMENSIONS[v.dimensione]}: ${v.prima} → ${v.dopo}`)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Il nuovo valore è il massimo consentito: se il modulo compilato riporta un voto più basso, va corretto a
            mano. Le analisi IA già create vanno rifatte.
          </p>
          <HoldButton
            key={preview.conferma}
            variant="orange"
            holdDuration={1500}
            holdingLabel="Tieni premuto..."
            completeLabel="Fatto"
            disabled={busy}
            onHoldComplete={() =>
              run(async () => {
                const done = await autifyApi.applySisCorrections(preview.conferma);
                return `Corretti ${done.voti} voti in ${done.valutazioni} valutazioni`;
              })
            }
            className="h-9 text-xs"
          >
            {`Correggi ${preview.totale_voti} voti`}
          </HoldButton>
        </>
      )}

      {preview && preview.annullabili > 0 && (
        <HoldButton
          key={`annulla-${preview.annullabili}-${preview.conferma}`}
          variant="blue"
          holdDuration={1500}
          holdingLabel="Tieni premuto..."
          completeLabel="Annullato"
          disabled={busy}
          onHoldComplete={() =>
            run(async () => {
              const done = await autifyApi.undoSisCorrections();
              return `Ripristinati ${done.voti_ripristinati} voti`;
            })
          }
          className="h-9 text-xs"
        >
          Annulla le correzioni fatte
        </HoldButton>
      )}
    </div>
  );
}
