"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Download,
  KeyRound,
  LogOut,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { LicenseServerInfo, LicenseStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AboutTermsDialog } from "@/components/shell/AboutTermsDialog";
import HoldButton from "@/components/kokonutui/hold-button";

interface LicenseViewProps {
  blocking?: boolean;
  isAdmin: boolean;
  initialConnectionError?: boolean;
  onActivated?: () => void;
  onLogout?: () => void;
}

export function LicenseView({
  blocking = false,
  isAdmin,
  initialConnectionError = false,
  onActivated,
  onLogout,
}: LicenseViewProps) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [serverInfo, setServerInfo] = useState<LicenseServerInfo | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [connectionError, setConnectionError] = useState(initialConnectionError);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (forceRemote = false) => {
      setLoading(true);
      setError(null);
      setConnectionError(false);
      try {
        const [st, info] = await Promise.all([
          autifyApi.getLicenseStatus(forceRemote && isAdmin),
          autifyApi.getLicenseServerInfo(),
        ]);
        setStatus(st);
        setServerInfo(info);
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
          setConnectionError(Boolean(err.networkError));
        } else {
          setError("Impossibile verificare lo stato della licenza.");
        }
      } finally {
        setLoading(false);
      }
    },
    [isAdmin]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const handleActivate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) return;
    setActivating(true);
    setError(null);
    try {
      const res = await autifyApi.activateLicense(trimmed);
      setStatus(res);
      setCode("");
      toast.success("Licenza attivata correttamente.");
      onActivated?.();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Attivazione licenza non riuscita."
      );
    } finally {
      setActivating(false);
    }
  };

  const handleRecoveryBackup = async () => {
    setExporting(true);
    try {
      await autifyApi.exportDatabase("autify-recovery.enc");
      toast.success("Backup di ripristino esportato correttamente.");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Esportazione backup non disponibile."
      );
    } finally {
      setExporting(false);
    }
  };

  const handleDeactivate = async () => {
    try {
      const res = await autifyApi.deactivateLicense();
      setStatus(res);
      toast.success("Licenza disattivata e rilasciata.");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Impossibile disattivare la licenza."
      );
    }
  };

  const content = (
    <div className="autify-surface-card w-full max-w-xl p-6 sm:p-8 space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
              status?.valid
                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
            }`}
          >
            {status?.valid ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <ShieldAlert className="h-6 w-6" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-foreground">
              Gestione Licenza Autify
            </h1>
            <p className="text-xs text-muted-foreground">
              {blocking
                ? "È necessaria una licenza valida per accedere alle funzionalità operative."
                : "Stato dell'installazione e verifica con il server licenze."}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => load(true)}
          className="gap-1.5 rounded-xl"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Verifica
        </Button>
      </div>

      {connectionError && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            Connessione al server licenze non disponibile. Verifica la rete o il
            periodo di grazia offline.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/15 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-border bg-secondary/40 p-4 text-xs">
        <div>
          <span className="text-muted-foreground block">Stato</span>
          <Badge
            variant={status?.valid ? "default" : "destructive"}
            className="mt-1"
          >
            {loading
              ? "Verifica..."
              : status?.valid
                ? status.trial
                  ? "Trial Attivo"
                  : "Licenza Attiva"
                : "Non valida / Scaduta"}
          </Badge>
        </div>
        <div>
          <span className="text-muted-foreground block">Scadenza</span>
          <span className="mt-1 block font-bold text-foreground">
            {status?.expires_at ?? "—"}
          </span>
        </div>
        {serverInfo?.instance_id && (
          <div className="sm:col-span-2">
            <span className="text-muted-foreground block">ID Istanza</span>
            <code className="mt-0.5 block font-mono text-[11px] text-foreground">
              {serverInfo.instance_id}
            </code>
          </div>
        )}
      </div>

      {isAdmin ? (
        <form onSubmit={handleActivate} className="space-y-3">
          <Label htmlFor="license-code" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Codice di Attivazione Licenza
          </Label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="license-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Inserisci il codice licenza (min. 20 caratteri)"
                className="pl-9 rounded-xl"
                minLength={20}
                required
              />
            </div>
            <Button
              type="submit"
              disabled={activating}
              className="rounded-xl font-bold"
            >
              {activating ? "Attivazione..." : "Attiva Licenza"}
            </Button>
          </div>
          {!blocking && status?.valid && !status.trial && (
            <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                Devi spostare Autify su un altro server? Rilascia prima questa licenza.
              </span>
              <HoldButton
                variant="orange"
                holdDuration={1400}
                holdingLabel="Tieni premuto per rilasciare..."
                completeLabel="Rilasciata"
                onHoldComplete={handleDeactivate}
                className="h-9 text-xs"
              >
                Rilascia Licenza
              </HoldButton>
            </div>
          )}
        </form>
      ) : (
        <p className="rounded-xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
          Contatta un amministratore della struttura educativa per attivare o
          rinnovare la licenza.
        </p>
      )}

      {/* Recovery Backup C8 garantito all'admin anche a licenza scaduta */}
      {blocking && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          {isAdmin && (
            <Button
              type="button"
              variant="outline"
              disabled={exporting}
              onClick={handleRecoveryBackup}
              className="gap-2 rounded-xl text-xs font-semibold"
            >
              <Download className="h-4 w-4" />
              {exporting
                ? "Esportazione..."
                : "Esporta Backup di Ripristino (.enc)"}
            </Button>
          )}
          {onLogout && (
            <Button
              type="button"
              variant="ghost"
              onClick={onLogout}
              className="gap-1.5 text-xs font-semibold text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/25 hover:text-red-700 dark:hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
              Esci
            </Button>
          )}
        </div>
      )}
    </div>
  );

  if (blocking) {
    return (
      <div className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-4">
        <img
          src="/images/logoAutify.png"
          alt="Autify"
          className="mb-6 h-12 w-auto object-contain"
        />
        {content}
        <Button type="button" variant="ghost" className="mt-3" onClick={() => setAboutOpen(true)}>
          About &amp; Termini
        </Button>
        <AboutTermsDialog open={aboutOpen} onOpenChange={setAboutOpen} />
      </div>
    );
  }

  return content;
}
