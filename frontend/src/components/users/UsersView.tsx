"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Search,
  UserPlus,
  LayoutGrid,
  List,
  Download,
  Pencil,
  Activity,
  FilePlus2,
  ChevronLeft,
  ChevronRight,
  X,
  Users as UsersIcon,
  CheckCircle2,
  Clock,
  AlertCircle,
  Camera,
  Trash2,
  UserCheck,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import type {
  OperatorSummary,
  Patient,
  PatientStatusFilter,
  PatientUpsertRequest,
  Scale,
  SemanticPatientFilter,
} from "@/lib/types";
import { AUTIFY_SPRING } from "@/lib/motion/presets";
import { resizeUserAvatarFile } from "@/lib/utils/image-resize";
import HoldButton from "@/components/kokonutui/hold-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface UsersViewProps {
  isAdmin: boolean;
  canCompile: boolean;
  initialSearch?: string | null;
  initialSemanticFilter?: SemanticPatientFilter | null;
  onOpenMultidimensional: (patient: Patient) => void;
  onStartEvaluation: (patient: Patient, scaleId?: string) => void;
}

const AVATAR_GRADIENTS = [
  "from-blue-500 to-indigo-600",
  "from-emerald-700 to-teal-800",
  "from-violet-500 to-purple-600",
  "from-orange-700 to-amber-800",
  "from-rose-600 to-pink-700",
  "from-sky-600 to-cyan-800",
];

function getScaleChipMeta(
  state?: string,
  hasCompiledDate?: boolean
): { className: string; status: "valid" | "expired" | "missing"; title: string } {
  const s = (state ?? "").toLowerCase();
  if (s === "valida" || (!s && hasCompiledDate)) {
    return {
      status: "valid",
      title: "Scala valida",
      className:
        "border-emerald-200/90 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    };
  }
  if (s === "scaduta" || s === "scaduto" || s === "in_scadenza") {
    return {
      status: "expired",
      title: s === "in_scadenza" ? "Scala in scadenza" : "Scala scaduta",
      className:
        "border-orange-300/90 dark:border-orange-500/35 bg-orange-50/90 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300",
    };
  }
  return {
    status: "missing",
    title: "Scala non compilata",
    className:
      "border-red-200/90 dark:border-red-500/35 bg-red-50/90 dark:bg-red-500/15 text-red-700 dark:text-red-300",
  };
}

const SEMANTIC_FILTERS: { id: SemanticPatientFilter; label: string; tone: string }[] = [
  { id: "scaduti", label: "Scaduti", tone: "border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/15 text-red-700 dark:text-red-300" },
  { id: "in_scadenza", label: "In scadenza", tone: "border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  { id: "incompleti", label: "Incompleti", tone: "border-blue-200 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  { id: "mai_valutati", label: "Mai valutati", tone: "border-violet-200 dark:border-violet-500/40 bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300" },
];

export function UsersView({
  isAdmin,
  canCompile,
  initialSearch = null,
  initialSemanticFilter = null,
  onOpenMultidimensional,
  onStartEvaluation,
}: UsersViewProps) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [searchInput, setSearchInput] = useState(initialSearch ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch ?? "");
  const [statusFilter, setStatusFilter] = useState<PatientStatusFilter>("active");
  const [operatorFilter, setOperatorFilter] = useState<string>("");
  const [semanticFilter, setSemanticFilter] =
    useState<SemanticPatientFilter | null>(initialSemanticFilter);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const [loading, setLoading] = useState(true);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [scales, setScales] = useState<Scale[]>([]);
  const [operators, setOperators] = useState<OperatorSummary[]>([]);

  // Dialog create/edit
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<PatientUpsertRequest>({
    nome: "",
    cognome: "",
    data_nascita: "",
    sesso: "",
    altezza: null,
    peso: null,
    note: "",
    operatore_referente: "",
    attivo: true,
  });

  useEffect(() => {
    if (initialSearch !== null) {
      setSearchInput(initialSearch);
      setDebouncedSearch(initialSearch);
      setPage(1);
    }
  }, [initialSearch]);

  useEffect(() => {
    setSemanticFilter(initialSemanticFilter ?? null);
    setPage(1);
  }, [initialSemanticFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await autifyApi.getPatients({
        page,
        page_size: pageSize,
        search: debouncedSearch || undefined,
        status: statusFilter,
        filter: semanticFilter,
        operator: operatorFilter || undefined,
      });
      setPatients(res.items);
      setTotal(res.total);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore nel caricamento dell'anagrafica."
      );
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, semanticFilter, operatorFilter]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    autifyApi.getScales().then(setScales).catch(() => {});
    autifyApi.getOperators().then(setOperators).catch(() => {});
  }, []);

  const openCreateDialog = () => {
    setEditingPatient(null);
    setForm({
      nome: "",
      cognome: "",
      data_nascita: "",
      sesso: "",
      altezza: null,
      peso: null,
      note: "",
      foto_url: null,
      operatore_referente: "",
      attivo: true,
    });
    setDialogOpen(true);
  };

  const openEditDialog = (p: Patient) => {
    setEditingPatient(p);
    setForm({
      id: p.id,
      nome: p.nome,
      cognome: p.cognome,
      data_nascita: p.data_nascita ?? "",
      sesso: p.sesso ?? "",
      altezza: p.altezza ?? null,
      peso: p.peso ?? null,
      note: p.note ?? "",
      foto_url: p.foto_url ?? null,
      operatore_referente: p.operatore_referente ?? "",
      attivo: p.attivo,
    });
    setDialogOpen(true);
  };

  const handleSavePatient = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.nome.trim() || !form.cognome.trim()) return;
    setSaving(true);
    try {
      const payload: PatientUpsertRequest = {
        ...form,
        nome: form.nome.trim(),
        cognome: form.cognome.trim(),
        data_nascita: form.data_nascita?.trim() || null,
        sesso: form.sesso?.trim() || null,
        note: form.note?.trim() || null,
        foto_url: form.foto_url ?? null,
        operatore_referente: form.operatore_referente?.trim() || null,
      };
      if (editingPatient) {
        await autifyApi.updatePatient(editingPatient.id, payload);
        toast.success("Anagrafica utente aggiornata.");
      } else {
        await autifyApi.createPatient(payload);
        toast.success("Nuovo utente registrato.");
      }
      setDialogOpen(false);
      await loadPatients();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore durante il salvataggio dell'utente."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePatient = async (id: string) => {
    try {
      await autifyApi.deletePatient(id);
      toast.success("Utente eliminato.");
      await loadPatients();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Impossibile eliminare l'utente."
      );
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      await autifyApi.exportPatientsCsv();
      toast.success("Esportazione CSV completata.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore esportazione CSV."
      );
    } finally {
      setExportingCsv(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mx-auto max-w-[1640px] space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25">
            <UsersIcon className="h-6 w-6" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">
              Anagrafica
            </p>
            <h1 className="text-2xl font-extrabold text-foreground">
              Gestione Utenza ({total})
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={exportingCsv}
              className="gap-1.5 rounded-xl bg-card font-semibold"
            >
              <Download className="h-4 w-4" />
              {exportingCsv ? "Esportazione..." : "Esporta CSV"}
            </Button>
          )}
          {isAdmin && (
            <Button
              size="sm"
              onClick={openCreateDialog}
              className="gap-1.5 rounded-xl font-bold"
            >
              <UserPlus className="h-4 w-4" />
              Nuovo Utente
            </Button>
          )}
        </div>
      </div>

      {/* Toolbar Ricerca & Filtri */}
      <div className="autify-surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cerca per nome, cognome o ID..."
              className="pl-9 pr-8 rounded-xl bg-secondary/40"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as PatientStatusFilter);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-semibold"
          >
            <option value="active">Solo Attivi</option>
            <option value="archived">Archiviati</option>
            <option value="all">Tutti</option>
          </select>

          <select
            aria-label="Filtra per operatore referente"
            value={operatorFilter}
            onChange={(e) => {
              setOperatorFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-input bg-card px-3 text-xs font-semibold"
          >
            <option value="">Tutti gli operatori</option>
            <option value="__unassigned__">Senza referente</option>
            {operators.map((op) => (
              <option key={op.username} value={op.username}>
                Ref: {op.username}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-xl border border-border bg-secondary/50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Vista griglia"
              className={`rounded-lg p-1.5 ${
                viewMode === "grid"
                  ? "bg-card text-primary shadow-xs"
                  : "text-muted-foreground"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Vista tabella"
              className={`rounded-lg p-1.5 ${
                viewMode === "table"
                  ? "bg-card text-primary shadow-xs"
                  : "text-muted-foreground"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Chip Filtri Semantici */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-muted-foreground mr-1">
            Stato documentale:
          </span>
          {SEMANTIC_FILTERS.map((f) => {
            const active = semanticFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setSemanticFilter(active ? null : f.id);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                  active
                    ? `${f.tone} ring-2 ring-primary/20`
                    : "border-border bg-card text-muted-foreground hover:bg-secondary"
                }`}
              >
                {f.label}
              </button>
            );
          })}
          {semanticFilter && (
            <button
              type="button"
              onClick={() => setSemanticFilter(null)}
              className="text-xs font-semibold text-primary hover:underline ml-1"
            >
              Azzera filtri
            </button>
          )}
        </div>
      </div>

      {/* Lista / Griglia */}
      {loading ? (
        <div className="autify-surface-card p-10 text-center text-sm text-muted-foreground">
          Caricamento anagrafiche...
        </div>
      ) : patients.length === 0 ? (
        <div className="autify-surface-card p-10 text-center space-y-3">
          <img
            src="/images/logo_bradipo.png"
            alt=""
            className="mx-auto h-16 w-auto opacity-80"
          />
          <p className="text-sm font-bold text-foreground">
            Nessun utente trovato con i criteri correnti
          </p>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {patients.map((p, idx) => {
            const initials = `${(p.cognome?.[0] ?? "").toUpperCase()}${
              (p.nome?.[0] ?? "").toUpperCase()
            }` || "UT";
            const avatarGradient =
              AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
            const scaleMap = p.stato_scale ?? {};
            const scaleChips = [
              {
                key: "pos",
                label: "POS",
                hasDate: Boolean(p.ultimo_pos_compilato),
                state: scaleMap.pos?.stato,
              },
              {
                key: "san_martin",
                label: "San Martín",
                hasDate: Boolean(p.ultimo_san_martin_compilato),
                state: scaleMap.san_martin?.stato,
              },
              {
                key: "sis",
                label: "SIS",
                hasDate: Boolean(p.ultimo_sis_compilato),
                state: scaleMap.sis?.stato,
              },
              {
                key: "ogva",
                label: "OGVA",
                hasDate: Boolean(p.ultimo_ogva_compilato),
                state: scaleMap.ogva?.stato,
              },
              {
                key: "sabs",
                label: "SABS",
                hasDate: Boolean(p.ultimo_sabs_compilato),
                state: scaleMap.sabs?.stato,
              },
              {
                key: "oso",
                label: "OSO",
                hasDate: Boolean(p.ultimo_oso_compilato),
                state: scaleMap.oso?.stato,
              },
            ];

            return (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...AUTIFY_SPRING, delay: Math.min(idx * 0.03, 0.24) }}
                className="autify-surface-card autify-surface-card-hover relative overflow-hidden p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {p.foto_url ? (
                      <img
                        src={p.foto_url}
                        alt={`${p.cognome} ${p.nome}`}
                        className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-white/80 dark:border-white/15 shadow-md"
                      />
                    ) : (
                      <div
                        className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${avatarGradient} text-base font-extrabold text-white shadow-md`}
                      >
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-extrabold text-foreground truncate">
                        {p.cognome} {p.nome}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate">
                        {p.data_nascita ? `Nato il ${p.data_nascita}` : `ID: ${p.id}`}
                      </p>
                      {p.operatore_referente && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/90 dark:border-indigo-500/35 bg-indigo-50/90 dark:bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          <UserCheck className="h-3 w-3 shrink-0" />
                          Referente: {p.operatore_referente}
                        </span>
                      )}
                    </div>
                  </div>
                  <Badge
                    variant={p.attivo ? "default" : "secondary"}
                    className={
                      p.attivo
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/40 hover:bg-emerald-500/15 shadow-none"
                        : ""
                    }
                  >
                    {p.attivo ? "Attivo" : "Archiviato"}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {scaleChips.map((chip) => {
                    const meta = getScaleChipMeta(chip.state, chip.hasDate);
                    return (
                      <span
                        key={chip.key}
                        title={`${chip.label}: ${meta.title}`}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold ${meta.className}`}
                      >
                        {meta.status === "valid" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : meta.status === "expired" ? (
                          <Clock className="h-3 w-3" />
                        ) : (
                          <AlertCircle className="h-3 w-3" />
                        )}
                        {chip.label}
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      onClick={() => onOpenMultidimensional(p)}
                      className="gap-1.5 rounded-xl text-xs font-bold shadow-xs"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      Profilo
                    </Button>
                    {canCompile && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onStartEvaluation(p, scales[0]?.id)
                        }
                        className="gap-1.5 rounded-xl bg-white/80 dark:bg-white/5 text-xs font-semibold hover:bg-white dark:hover:bg-white/10"
                      >
                        <FilePlus2 className="h-3.5 w-3.5" />
                        Valuta
                      </Button>
                    )}
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditDialog(p)}
                        aria-label="Modifica utente"
                        className="h-8 w-8 rounded-lg hover:bg-secondary"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <HoldButton
                        variant="red"
                        holdDuration={1100}
                        holdingLabel="Tieni premuto..."
                        completeLabel="Eliminato"
                        onHoldComplete={() => handleDeletePatient(p.id)}
                        className="h-8 min-w-0 px-2.5 text-xs"
                      >
                        Elimina
                      </HoldButton>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="autify-surface-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-secondary/40 text-xs font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Utente</th>
                <th className="px-4 py-3">Operatore Referente</th>
                <th className="px-4 py-3">Nascita</th>
                <th className="px-4 py-3">Stato</th>
                <th className="px-4 py-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {patients.map((p, idx) => (
                <tr key={p.id} className="hover:bg-secondary/30">
                  <td className="px-4 py-3 font-bold text-foreground">
                    <div className="flex items-center gap-3">
                      {p.foto_url ? (
                        <img
                          src={p.foto_url}
                          alt={`${p.cognome} ${p.nome}`}
                          className="h-14 w-14 shrink-0 rounded-2xl object-cover border border-white/80 dark:border-white/15 shadow-sm"
                        />
                      ) : (
                        <div
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${
                            AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length]
                          } text-sm font-extrabold text-white shadow-sm`}
                        >
                          {`${(p.cognome?.[0] ?? "").toUpperCase()}${(p.nome?.[0] ?? "").toUpperCase()}` || "UT"}
                        </div>
                      )}
                      <div>
                        {p.cognome} {p.nome}
                        <span className="block text-[11px] font-normal text-muted-foreground">
                          {p.id}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {p.operatore_referente ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/90 dark:border-indigo-500/35 bg-indigo-50/90 dark:bg-indigo-500/15 px-2.5 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                        <UserCheck className="h-3 w-3" />
                        {p.operatore_referente}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {p.data_nascita ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={p.attivo ? "default" : "secondary"}>
                      {p.attivo ? "Attivo" : "Archiviato"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Button
                      size="sm"
                      onClick={() => onOpenMultidimensional(p)}
                      className="rounded-xl text-xs font-bold"
                    >
                      Profilo
                    </Button>
                    {isAdmin && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditDialog(p)}
                        className="rounded-xl text-xs"
                      >
                        Modifica
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Paginazione */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-xl"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-xs font-bold text-muted-foreground">
            Pagina {page} di {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-xl"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Dialog Crea / Modifica Utente */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold">
              {editingPatient ? "Modifica Utente" : "Nuovo Utente"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePatient} className="space-y-4">
            {/* Foto Profilo Utente */}
            <div className="flex items-center gap-4 rounded-2xl border border-border/80 bg-secondary/30 p-3.5">
              {form.foto_url ? (
                <img
                  src={form.foto_url}
                  alt="Anteprima foto utente"
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-white shadow-sm"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-lg font-extrabold text-white shadow-sm">
                  {`${(form.cognome?.[0] ?? "").toUpperCase()}${(form.nome?.[0] ?? "").toUpperCase()}` || "UT"}
                </div>
              )}
              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-xs font-extrabold text-foreground">
                  Foto Profilo Utente
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Consigliata immagine quadrata (ottimizzata automaticamente a 256×256 px)
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-primary/30 bg-white dark:bg-white/5 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/5">
                    <Camera className="h-3.5 w-3.5" />
                    <span>{form.foto_url ? "Cambia foto" : "Carica foto"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        try {
                          const dataUrl = await resizeUserAvatarFile(file);
                          setForm((prev) => ({ ...prev, foto_url: dataUrl }));
                        } catch (err) {
                          toast.error(
                            err instanceof Error
                              ? err.message
                              : "Errore caricamento foto."
                          );
                        }
                      }}
                    />
                  </label>
                  {form.foto_url && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, foto_url: null }))
                      }
                      className="h-8 gap-1 rounded-xl text-xs text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/25 hover:text-red-700 dark:hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Rimuovi
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nome *</Label>
                <Input
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Cognome *</Label>
                <Input
                  value={form.cognome}
                  onChange={(e) => setForm({ ...form, cognome: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Data di nascita</Label>
                <Input
                  type="date"
                  value={form.data_nascita ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, data_nascita: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Sesso</Label>
                <select
                  value={form.sesso ?? ""}
                  onChange={(e) => setForm({ ...form, sesso: e.target.value })}
                  className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                >
                  <option value="">Non specificato</option>
                  <option value="M">Maschio</option>
                  <option value="F">Femmina</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-operatore-referente" className="flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-primary" />
                Operatore Referente
              </Label>
              <select
                id="user-operatore-referente"
                value={form.operatore_referente ?? ""}
                onChange={(e) =>
                  setForm({ ...form, operatore_referente: e.target.value })
                }
                className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="">Nessun operatore assegnato</option>
                {form.operatore_referente &&
                  !operators.some((op) => op.username === form.operatore_referente) && (
                    <option value={form.operatore_referente}>
                      {form.operatore_referente}
                    </option>
                  )}
                {operators.map((op) => (
                  <option key={op.username} value={op.username}>
                    {op.username} ({op.role})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground">
                L&apos;operatore referente viene preselezionato automaticamente durante
                la redazione delle scale di valutazione.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Note educative</Label>
              <Textarea
                value={form.note ?? ""}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                rows={3}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Annulla
              </Button>
              <Button type="submit" disabled={saving} className="font-bold">
                {saving ? "Salvataggio..." : "Salva Utente"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
