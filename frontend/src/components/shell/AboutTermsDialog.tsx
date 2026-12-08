"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { APP_VERSION } from "@/lib/version";

interface AboutTermsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AboutTermsDialog({
  open,
  onOpenChange,
}: AboutTermsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-xl font-extrabold text-foreground">
            <img
              src="/images/logoAutify.png"
              alt="Autify"
              className="h-8 w-auto object-contain"
            />
            <span>About Autify v{APP_VERSION}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm leading-relaxed text-foreground/90">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Termini e Condizioni di Utilizzo di Autify
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Ultimo aggiornamento: 28/5/2026
            </p>
          </div>

          <p>
            Benvenuto in Autify. I presenti Termini e Condizioni disciplinano
            l&apos;accesso e l&apos;utilizzo della piattaforma Autify. Accedendo o
            utilizzando l&apos;applicazione, l&apos;utente accetta di essere
            vincolato dai presenti Termini.
          </p>

          <section className="space-y-1.5">
            <h4 className="font-bold text-foreground">
              1. Natura del Servizio e Ambito Educativo
            </h4>
            <p>
              Autify è una piattaforma progettata per facilitare
              l&apos;organizzazione, la compilazione delle scale di valutazione e
              la gestione documentale all&apos;interno di strutture educative e
              di supporto per utenti con autismo.
            </p>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              <li>
                L&apos;applicazione è uno strumento organizzativo ed educativo a
                supporto degli operatori e non sostituisce in alcun modo il
                parere di professionisti qualificati.
              </li>
              <li>
                L&apos;operatore si assume la piena responsabilità per le
                decisioni educative assunte sulla base dei documenti gestiti.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h4 className="font-bold text-foreground">
              2. Sicurezza dell&apos;Account e Tracciabilità
            </h4>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              <li>
                Mantenere la massima riservatezza delle proprie credenziali di
                accesso.
              </li>
              <li>
                Le operazioni principali e le analisi IA sono tracciate nel
                registro di sistema per garantire integrità e trasparenza.
              </li>
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
