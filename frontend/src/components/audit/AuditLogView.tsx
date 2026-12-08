"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { History, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { AuditLogResponse } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function AuditLogView() {
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await autifyApi.getAuditLogs();
      setLogs(data);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore nel caricamento del registro."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (item) =>
        item.azione.toLowerCase().includes(q) ||
        item.operatore.toLowerCase().includes(q) ||
        (item.dettagli ?? "").toLowerCase().includes(q) ||
        (item.correlation_id ?? "").toLowerCase().includes(q)
    );
  }, [logs, query]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <History className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
              Tracciabilità
            </p>
            <h1 className="text-2xl font-extrabold text-foreground">
              Registro Eventi di Sistema
            </h1>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={load}
          disabled={loading}
          className="gap-1.5 rounded-xl bg-card font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Aggiorna
        </Button>
      </div>

      <div className="autify-surface-card p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtra per azione, operatore, dettagli o correlation ID..."
            className="pl-9 rounded-xl bg-secondary/40"
          />
        </div>
      </div>

      <div className="autify-surface-card overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            Caricamento registro...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            Nessun evento trovato.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-secondary/40 font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Data / Ora</th>
                <th className="px-4 py-3">Azione</th>
                <th className="px-4 py-3">Operatore</th>
                <th className="px-4 py-3">Dettagli</th>
                <th className="px-4 py-3">Correlation ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((row, idx) => (
                <tr key={row.event_id ?? row.id ?? idx} className="hover:bg-secondary/30">
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-muted-foreground">
                    {row.timestamp.replace("T", " ").slice(0, 19)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary" className="font-bold">
                      {row.azione}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 font-bold text-foreground">
                    {row.operatore}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground max-w-md truncate">
                    {row.dettagli ?? "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                    {row.correlation_id ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
