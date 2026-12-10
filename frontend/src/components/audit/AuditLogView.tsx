"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, History, RefreshCw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { AuditLogResponse } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface AuditLogViewProps {
  isAdmin?: boolean;
}

export function AuditLogView({ isAdmin = false }: AuditLogViewProps) {
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [query, setQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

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

  const hasFilters = Boolean(query.trim() || dateFrom || dateTo);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((item) => {
      const datePart = item.timestamp.slice(0, 10);
      if (dateFrom && datePart < dateFrom) return false;
      if (dateTo && datePart > dateTo) return false;
      if (!q) return true;
      return (
        item.azione.toLowerCase().includes(q) ||
        item.operatore.toLowerCase().includes(q) ||
        (item.dettagli ?? "").toLowerCase().includes(q) ||
        (item.correlation_id ?? "").toLowerCase().includes(q)
      );
    });
  }, [logs, query, dateFrom, dateTo]);

  const handleExportExcel = async (onlyFiltered: boolean) => {
    setExporting(true);
    try {
      await autifyApi.exportAuditLogsExcel(
        onlyFiltered
          ? {
              search: query.trim() || undefined,
              date_from: dateFrom || undefined,
              date_to: dateTo || undefined,
            }
          : undefined
      );
      toast.success(
        onlyFiltered
          ? "Export Excel filtrato completato."
          : "Export Excel completo del registro completato."
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore durante l'esportazione Excel."
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1640px] space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25">
            <History className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
              Tracciabilità{!isAdmin ? " · Le tue azioni" : ""}
            </p>
            <h1 className="text-2xl font-extrabold text-foreground">
              {isAdmin
                ? `Registro Eventi di Sistema (${filtered.length})`
                : `Registro Personale (${filtered.length})`}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              {hasFilters && (
                <Button
                  size="sm"
                  onClick={() => handleExportExcel(true)}
                  disabled={exporting}
                  className="cursor-pointer gap-1.5 rounded-xl font-bold"
                >
                  <Download className="h-3.5 w-3.5" />
                  Esporta Excel Filtrato ({filtered.length})
                </Button>
              )}
              <Button
                variant={hasFilters ? "outline" : "default"}
                size="sm"
                onClick={() => handleExportExcel(false)}
                disabled={exporting}
                className="cursor-pointer gap-1.5 rounded-xl font-bold"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? "Esportazione..." : "Esporta Excel Completo"}
              </Button>
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={load}
            disabled={loading}
            className="cursor-pointer gap-1.5 rounded-xl bg-card/80 font-semibold"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Aggiorna
          </Button>
        </div>
      </div>

      <div className="autify-surface-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtra per azione, operatore, dettagli o correlation ID..."
              className="pl-9 rounded-xl bg-card/70"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-muted-foreground">Dal</span>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 w-40 rounded-xl bg-card/70 text-xs"
            />
            <span className="font-bold text-muted-foreground">Al</span>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 w-40 rounded-xl bg-card/70 text-xs"
            />
          </div>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setDateFrom("");
                setDateTo("");
              }}
              className="cursor-pointer gap-1 rounded-xl text-xs font-bold text-primary"
            >
              <X className="h-3.5 w-3.5" />
              Azzera
            </Button>
          )}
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
            <tbody className="divide-y divide-border/70">
              {filtered.map((row, idx) => (
                <tr
                  key={row.event_id ?? row.id ?? idx}
                  className="hover:bg-secondary/30"
                >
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
