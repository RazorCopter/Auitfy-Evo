"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Download, Pencil, Upload } from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type { Scale } from "@/lib/types";
import HoldButton from "@/components/kokonutui/hold-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ProtocolsViewProps {
  isAdmin: boolean;
}

export function ProtocolsView({ isAdmin }: ProtocolsViewProps) {
  const [scales, setScales] = useState<Scale[]>([]);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<Scale | null>(null);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await autifyApi.getScales();
      setScales(list);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Impossibile caricare i protocolli."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleImport = async (file: File | null) => {
    if (!file || !isAdmin) return;
    setImporting(true);
    try {
      const res = await autifyApi.importScale(file);
      const verLabel = res.version ? ` (v${res.version})` : "";
      toast.success(
        `Protocollo "${res.nome || file.name}"${verLabel} importato correttamente.`
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore importazione scala."
      );
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async (sc: Scale) => {
    if (!isAdmin) return;
    setExportingId(sc.id);
    try {
      const ver = sc.version ?? 1;
      await autifyApi.exportScale(sc.id, `${sc.nome}_v${ver}.json`);
      toast.success(`Protocollo "${sc.nome}" (v${ver}) esportato in JSON.`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore esportazione protocollo."
      );
    } finally {
      setExportingId(null);
    }
  };

  const handleRename = async () => {
    if (!isAdmin || !renameTarget || !newName.trim()) return;
    setSaving(true);
    try {
      await autifyApi.updateScale({ ...renameTarget, nome: newName.trim() });
      toast.success("Protocollo rinominato.");
      setRenameTarget(null);
      await load();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore rinomina protocollo."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    try {
      await autifyApi.deleteScale(id);
      toast.success(
        "Protocollo eliminato. Le valutazioni già compilate sugli utenti restano conservate nella loro versione originale."
      );
      await load();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Impossibile eliminare."
      );
    }
  };

  return (
    <div className="mx-auto max-w-[1640px] space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg shadow-violet-500/25">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
              Scale di Valutazione
            </p>
            <h1 className="text-2xl font-extrabold text-foreground">
              Protocolli Attivi ({scales.length})
            </h1>
          </div>
        </div>
        {isAdmin && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-primary/90">
            <Upload className="h-4 w-4" />
            <span>
              {importing ? "Importazione..." : "Importa Protocollo JSON"}
            </span>
            <input
              type="file"
              accept=".json"
              disabled={importing}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                e.target.value = "";
                handleImport(f);
              }}
            />
          </label>
        )}
      </div>

      {loading ? (
        <div className="autify-surface-card p-10 text-center text-sm text-muted-foreground">
          Caricamento protocolli...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {scales.map((sc) => {
            const totalQuestions = sc.sezioni.reduce(
              (acc, sec) => acc + sec.domande.length,
              0
            );
            const version = sc.version ?? 1;
            return (
              <div
                key={sc.id}
                className="autify-surface-card autify-surface-card-hover p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-foreground leading-snug">
                          {sc.nome}
                        </h3>
                        <p className="text-[11px] text-muted-foreground truncate">
                          ID: {sc.id}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="default"
                      className="shrink-0 font-mono text-[11px] font-extrabold"
                    >
                      v{version}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {sc.descrizione || "Protocollo di valutazione educativa."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">
                      {sc.sezioni.length} sezioni
                    </Badge>
                    <Badge variant="outline">{totalQuestions} item</Badge>
                  </div>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRenameTarget(sc);
                          setNewName(sc.nome);
                        }}
                        className="cursor-pointer gap-1.5 rounded-xl bg-card/80 text-xs font-semibold hover:bg-card"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Rinomina
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={exportingId === sc.id}
                        onClick={() => handleExport(sc)}
                        className="cursor-pointer gap-1.5 rounded-xl bg-card/80 text-xs font-semibold hover:bg-card"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {exportingId === sc.id ? "Export..." : "Esporta JSON"}
                      </Button>
                    </div>
                    <HoldButton
                      variant="red"
                      holdDuration={1100}
                      holdingLabel="Tieni premuto..."
                      completeLabel="Eliminato"
                      onHoldComplete={() => handleDelete(sc.id)}
                      className="h-8 min-w-0 px-2.5 text-xs"
                    >
                      Elimina
                    </HoldButton>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => !open && setRenameTarget(null)}
      >
        <DialogContent className="max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold">
              Rinomina Protocollo
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nuovo nome protocollo"
              className="rounded-xl"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRenameTarget(null)}>
                Annulla
              </Button>
              <Button
                onClick={handleRename}
                disabled={saving}
                className="font-bold"
              >
                {saving ? "Salvataggio..." : "Salva"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
