"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Sparkles,
  CalendarClock,
  Users,
  Database,
  ShieldCheck,
  Save,
  PlugZap,
  Download,
  Upload,
  KeyRound,
  UserPlus,
  Settings as SettingsIcon,
  Bot,
  Globe,
  ImageIcon,
  Wand2,
  Copy,
  Check,
  RotateCcw,
  History,
  AlertTriangle,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/auth/session";
import type {
  AIProtocol,
  AIProvider,
  AISettingsResponse,
  ExpiryPolicy,
  UserResponse,
  UserRole,
} from "@/lib/types";
import { LicenseView } from "@/components/license/LicenseView";
import { BackgroundSettingsPanel } from "@/components/settings/BackgroundSettingsPanel";
import { SisCorrectionPanel } from "@/components/settings/SisCorrectionPanel";
import HoldButton from "@/components/kokonutui/hold-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { TermsAdminPanel } from "@/components/terms/TermsAdminPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function generateStrongPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*+-=?";
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return pool[arr[0] % pool.length];
  };
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = chars.length; i < length; i++) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const j = arr[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

interface SettingsViewProps {
  isAdmin: boolean;
  initialTab?: string;
}

const SCALE_KINDS = ["pos", "san_martin", "sis", "ogva", "sabs", "oso"] as const;

export function SettingsView({ isAdmin, initialTab }: SettingsViewProps) {
  // AI Settings
  const [ai, setAi] = useState<AISettingsResponse | null>(null);
  const [provider, setProvider] = useState<AIProvider>("gemini");
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-pro");
  const [geminiKey, setGeminiKey] = useState("");
  const [openaiModel, setOpenaiModel] = useState("gpt-4o");
  const [openaiKey, setOpenaiKey] = useState("");
  const [compatBaseUrl, setCompatBaseUrl] = useState("");
  const [compatModel, setCompatModel] = useState("");
  const [compatKey, setCompatKey] = useState("");
  const [compatProtocol, setCompatProtocol] = useState<AIProtocol>("chat_completions");
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [temperature, setTemperature] = useState<string>("");
  const [maxOutputTokens, setMaxOutputTokens] = useState<number>(4096);
  const [timeoutSeconds, setTimeoutSeconds] = useState<number>(300);
  const [maxRetries, setMaxRetries] = useState<number>(2);
  const [viewerAiEnabled, setViewerAiEnabled] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState("");
  const [savingAi, setSavingAi] = useState(false);
  const [testingAi, setTestingAi] = useState(false);

  // Cambio password personale
  const [ownCurrentPwd, setOwnCurrentPwd] = useState("");
  const [ownNewPwd, setOwnNewPwd] = useState("");
  const [ownConfirmPwd, setOwnConfirmPwd] = useState("");
  const [changingOwnPwd, setChangingOwnPwd] = useState(false);

  // Expiry Policy C6
  const [policy, setPolicy] = useState<ExpiryPolicy>({
    scale_validity_months: { pos: 12, san_martin: 12, sis: 36, ogva: 12, sabs: 12, oso: 12 },
    required_scale_types: ["pos", "san_martin", "sis"],
    expiry_warning_days: 30,
  });
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Users RBAC
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newConfirm, setNewConfirm] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newMustChangePwd, setNewMustChangePwd] = useState(true);
  const [newRole, setNewRole] = useState<UserRole>("viewer");
  const [newAiEnabled, setNewAiEnabled] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);

  // Reset Password & Temporary Credentials Dialog
  const [resetTargetUser, setResetTargetUser] = useState<string | null>(null);
  const [resettingPwd, setResettingPwd] = useState(false);
  const [tempCreds, setTempCreds] = useState<{
    username: string;
    password: string;
    reason: "created" | "reset";
  } | null>(null);
  const [copiedTempPwd, setCopiedTempPwd] = useState(false);

  // Audit Log Retention & Clear
  const [auditRetentionDays, setAuditRetentionDays] = useState<number>(365);
  const [auditTotalEvents, setAuditTotalEvents] = useState<number | null>(null);
  const [savingAuditRetention, setSavingAuditRetention] = useState(false);
  const [exportingAudit, setExportingAudit] = useState(false);
  const [clearingAudit, setClearingAudit] = useState(false);

  // Backup C1
  const [exportingDb, setExportingDb] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importingDb, setImportingDb] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const ep = await autifyApi.getExpiryPolicy();
      setPolicy(ep);
    } catch {
      // ignore if restricted
    }

    if (!isAdmin) return;

    try {
      const [aiRes, usersRes, auditRet] = await Promise.all([
        autifyApi.getAiSettings(),
        autifyApi.getUsers(),
        autifyApi.getAuditRetention().catch(() => null),
      ]);
      if (auditRet) {
        setAuditRetentionDays(auditRet.audit_retention_days ?? 365);
        setAuditTotalEvents(auditRet.total_events ?? null);
      }
      setAi(aiRes);
      setProvider(aiRes.active_provider);
      setGeminiModel(aiRes.gemini.model);
      setOpenaiModel(aiRes.openai.model);
      setCompatBaseUrl(aiRes.openai_compatible.base_url);
      setCompatModel(aiRes.openai_compatible.model);
      setCompatProtocol(aiRes.openai_compatible.protocol);
      setTemperature(
        aiRes.generation.temperature != null
          ? String(aiRes.generation.temperature)
          : ""
      );
      setMaxOutputTokens(aiRes.generation.max_output_tokens ?? 4096);
      setTimeoutSeconds(aiRes.network.timeout_seconds ?? 300);
      setMaxRetries(aiRes.network.max_retries ?? 2);
      setViewerAiEnabled(aiRes.viewer_ai_enabled);
      setSystemPrompt(aiRes.system_prompt ?? "");
      setUsers(usersRes);
    } catch (err) {
      if (err instanceof ApiError && err.isKeyringUnavailable) {
        toast.error(
          "Keyring IA non disponibile: verifica le variabili d'ambiente senza sovrascrivere le chiavi."
        );
      }
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveAi = async () => {
    setSavingAi(true);
    try {
      await autifyApi.patchAiSettings({
        active_provider: provider,
        viewer_ai_enabled: viewerAiEnabled,
        system_prompt: systemPrompt,
        generation: {
          temperature: temperature.trim() ? Number(temperature) : null,
          max_output_tokens: maxOutputTokens,
        },
        network: {
          timeout_seconds: timeoutSeconds,
          max_retries: maxRetries,
        },
        gemini: {
          model: geminiModel,
          ...(geminiKey.trim() ? { api_key: geminiKey.trim() } : {}),
        },
        openai: {
          model: openaiModel,
          ...(openaiKey.trim() ? { api_key: openaiKey.trim() } : {}),
        },
        openai_compatible: {
          base_url: compatBaseUrl.trim() || undefined,
          model: compatModel.trim() || undefined,
          protocol: compatProtocol,
          ...(compatKey.trim() ? { api_key: compatKey.trim() } : {}),
        },
      });
      setGeminiKey("");
      setOpenaiKey("");
      setCompatKey("");
      toast.success("Configurazione IA salvata.");
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore salvataggio IA."
      );
    } finally {
      setSavingAi(false);
    }
  };

  const handleTestAi = async () => {
    setTestingAi(true);
    try {
      // Prova i valori sullo schermo, anche se non ancora salvati.
      const onScreen = {
        gemini: { model: geminiModel, api_key: geminiKey },
        openai: { model: openaiModel, api_key: openaiKey },
        openai_compatible: {
          model: compatModel,
          api_key: compatKey,
          base_url: compatBaseUrl.trim() || undefined,
          protocol: compatProtocol,
        },
      }[provider];
      const res = await autifyApi.testAiConnection({
        provider,
        ...onScreen,
        model: onScreen.model.trim() || undefined,
        api_key: onScreen.api_key.trim() || undefined,
      });
      if (res.success) {
        toast.success(
          `Connessione riuscita (${res.provider} · ${res.model}). Se hai cambiato qualcosa, salva la configurazione.`
        );
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Test connessione fallito."
      );
    } finally {
      setTestingAi(false);
    }
  };

  const handleDiscoverModels = async () => {
    setDiscovering(true);
    try {
      const res = await autifyApi.discoverOpenAICompatibleModels({
        base_url: compatBaseUrl.trim() || undefined,
        api_key: compatKey.trim() || undefined,
      });
      setDiscoveredModels(res.models);
      toast.success(`Trovati ${res.count} modelli disponibili.`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore discovery modelli."
      );
    } finally {
      setDiscovering(false);
    }
  };

  const handleToggleUserAi = async (u: UserResponse) => {
    try {
      await autifyApi.updateUser(u.username, { ai_enabled: !u.ai_enabled });
      toast.success(`Permesso IA aggiornato per ${u.username}.`);
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore aggiornamento operatore."
      );
    }
  };

  const handleUserRole = async (u: UserResponse, nextRole: UserRole) => {
    if (nextRole === u.role) return;
    try {
      await autifyApi.updateUser(u.username, { role: nextRole });
      toast.success(`Ruolo di ${u.username} aggiornato a ${ROLE_LABELS[nextRole]}.`);
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore aggiornamento ruolo."
      );
    }
  };

  const handleChangeOwnPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (ownNewPwd.length < 12) {
      toast.error("La nuova password deve avere almeno 12 caratteri.");
      return;
    }
    if (ownNewPwd !== ownConfirmPwd) {
      toast.error("La conferma password non coincide.");
      return;
    }
    setChangingOwnPwd(true);
    try {
      await autifyApi.changeOwnPassword({
        current_password: ownCurrentPwd,
        new_password: ownNewPwd,
        confirm_password: ownConfirmPwd,
      });
      setOwnCurrentPwd("");
      setOwnNewPwd("");
      setOwnConfirmPwd("");
      toast.success("Password personale aggiornata. Effettua il login se richiesto.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore cambio password."
      );
    } finally {
      setChangingOwnPwd(false);
    }
  };

  const handleSavePolicy = async () => {
    setSavingPolicy(true);
    try {
      await autifyApi.saveExpiryPolicy(policy);
      toast.success("Policy scadenze aggiornata.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore salvataggio policy."
      );
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleGenerateNewUserPassword = () => {
    const pwd = generateStrongPassword(16);
    setNewPassword(pwd);
    setNewConfirm(pwd);
    setShowNewPassword(true);
    setNewMustChangePwd(true);
    toast.success(
      "Password automatica generata. Verrà richiesto il cambio al primo accesso."
    );
  };

  const handleCopyText = async (text: string, isTempModal = false) => {
    try {
      await navigator.clipboard.writeText(text);
      if (isTempModal) {
        setCopiedTempPwd(true);
        setTimeout(() => setCopiedTempPwd(false), 2000);
      }
      toast.success("Password copiata negli appunti.");
    } catch {
      toast.error("Impossibile copiare negli appunti.");
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 12) {
      toast.error("La password deve avere almeno 12 caratteri.");
      return;
    }
    if (newPassword !== newConfirm) {
      toast.error("Le password non coincidono.");
      return;
    }
    setCreatingUser(true);
    const createdUsername = newUsername.trim().toLowerCase();
    const createdPassword = newPassword;
    try {
      await autifyApi.createUser({
        username: createdUsername,
        password: createdPassword,
        confirm_password: newConfirm,
        role: newRole,
        ai_enabled: newAiEnabled,
        must_change_password: newMustChangePwd,
      });
      setNewUsername("");
      setNewPassword("");
      setNewConfirm("");
      setShowNewPassword(false);
      setNewMustChangePwd(true);
      toast.success("Operatore creato correttamente.");
      if (newMustChangePwd) {
        setTempCreds({
          username: createdUsername,
          password: createdPassword,
          reason: "created",
        });
      }
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore creazione operatore."
      );
    } finally {
      setCreatingUser(false);
    }
  };

  const handleConfirmResetPassword = async () => {
    if (!resetTargetUser) return;
    setResettingPwd(true);
    try {
      const res = await autifyApi.resetUserPassword(resetTargetUser);
      setResetTargetUser(null);
      setTempCreds({
        username: res.username,
        password: res.temporary_password,
        reason: "reset",
      });
      toast.success(`Password temporanea generata per ${res.username}.`);
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore nel ripristino password."
      );
    } finally {
      setResettingPwd(false);
    }
  };

  const handleSaveAuditRetention = async () => {
    const days = Math.max(7, Math.min(3650, Math.round(auditRetentionDays || 365)));
    setSavingAuditRetention(true);
    try {
      const res = await autifyApi.saveAuditRetention(days);
      setAuditRetentionDays(res.audit_retention_days);
      setAuditTotalEvents(res.total_events ?? null);
      toast.success(
        res.purged_count && res.purged_count > 0
          ? `Profondità impostata a ${res.audit_retention_days} giorni (${res.purged_count} eventi obsoleti rimossi).`
          : `Profondità registro salvata a ${res.audit_retention_days} giorni.`
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore nel salvataggio profondità registro."
      );
    } finally {
      setSavingAuditRetention(false);
    }
  };

  const handleExportAuditFromSettings = async () => {
    setExportingAudit(true);
    try {
      await autifyApi.exportAuditLogsExcel();
      toast.success("Export Excel completo del registro scaricato.");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore esportazione Excel del registro."
      );
    } finally {
      setExportingAudit(false);
    }
  };

  const handleClearAuditLogs = async () => {
    setClearingAudit(true);
    try {
      const res = await autifyApi.clearAuditLogs();
      toast.success(res.message);
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Errore durante lo svuotamento del registro."
      );
    } finally {
      setClearingAudit(false);
    }
  };

  const handleDeleteUser = async (username: string) => {
    try {
      await autifyApi.deleteUser(username);
      toast.success(`Operatore "${username}" eliminato.`);
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Impossibile eliminare operatore."
      );
    }
  };

  const handleExportDb = async () => {
    setExportingDb(true);
    try {
      await autifyApi.exportDatabase();
      toast.success("Backup cifrato esportato.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore esportazione backup."
      );
    } finally {
      setExportingDb(false);
    }
  };

  const handleImportDb = async () => {
    if (!importFile) return;
    setImportingDb(true);
    try {
      await autifyApi.importDatabase(importFile);
      toast.success("Ripristino database completato.");
      setImportFile(null);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore ripristino database."
      );
    } finally {
      setImportingDb(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1640px] space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25">
          <SettingsIcon className="h-6 w-6" />
        </div>
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">
            Configurazione
          </p>
          <h1 className="text-2xl font-extrabold text-foreground">
            Impostazioni di Sistema
          </h1>
        </div>
      </div>

      <Tabs defaultValue={initialTab ?? (isAdmin ? "ai" : "license")} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto group-data-[orientation=horizontal]/tabs:h-auto gap-1 bg-card border border-border p-1 rounded-2xl">
          {isAdmin && (
            <TabsTrigger value="ai" className="gap-1.5 rounded-xl text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5" />
              Intelligenza Artificiale
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="expiry" className="gap-1.5 rounded-xl text-xs font-bold">
              <CalendarClock className="h-3.5 w-3.5" />
              Policy Scadenze
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="users" className="gap-1.5 rounded-xl text-xs font-bold">
              <Users className="h-3.5 w-3.5" />
              Operatori
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="backup" className="gap-1.5 rounded-xl text-xs font-bold">
              <Database className="h-3.5 w-3.5" />
              Backup &amp; Ripristino
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="audit" className="gap-1.5 rounded-xl text-xs font-bold">
              <History className="h-3.5 w-3.5" />
              Registro &amp; Log
            </TabsTrigger>
          )}
          {isAdmin && <TabsTrigger value="terms" className="rounded-xl text-xs font-bold">
            Termini e Condizioni
          </TabsTrigger>}
          <TabsTrigger value="license" className="gap-1.5 rounded-xl text-xs font-bold">
            <ShieldCheck className="h-3.5 w-3.5" />
            Licenza
          </TabsTrigger>
          <TabsTrigger value="account" className="gap-1.5 rounded-xl text-xs font-bold">
            <KeyRound className="h-3.5 w-3.5" />
            Account &amp; Password
          </TabsTrigger>
          <TabsTrigger value="appearance" className="gap-1.5 rounded-xl text-xs font-bold">
            <ImageIcon className="h-3.5 w-3.5" />
            Aspetto &amp; Sfondo
          </TabsTrigger>
        </TabsList>

        {/* TAB IA */}
        {isAdmin && (
          <TabsContent value="ai">
            <div className="autify-surface-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-sm shadow-violet-500/25">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold">
                      Provider IA Multi-Gateway
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Scegli il motore di generazione per le relazioni educative
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleTestAi}
                    disabled={testingAi}
                    className="gap-1.5 rounded-xl bg-white/80 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10"
                  >
                    <PlugZap className="h-4 w-4" />
                    {testingAi ? "Test..." : "Test Connessione"}
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSaveAi}
                    disabled={savingAi}
                    className="gap-1.5 rounded-xl font-bold shadow-xs"
                  >
                    <Save className="h-4 w-4" />
                    {savingAi ? "Salvataggio..." : "Salva Configurazione"}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "gemini",
                      title: "Google Gemini",
                      desc: "Modelli Google AI nativi",
                      icon: Sparkles,
                      tone: "from-blue-500 to-indigo-600",
                    },
                    {
                      id: "openai",
                      title: "OpenAI",
                      desc: "GPT-4o / Responses API",
                      icon: Bot,
                      tone: "from-emerald-500 to-teal-600",
                    },
                    {
                      id: "openai_compatible",
                      title: "OpenAI-Compatible",
                      desc: "Gateway custom / vLLM / proxy",
                      icon: Globe,
                      tone: "from-violet-500 to-purple-600",
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = provider === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setProvider(item.id)}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        active
                          ? "border-primary bg-primary/5 ring-2 ring-primary/20 shadow-xs"
                          : "border-border/80 bg-white/70 dark:bg-white/5 hover:bg-white dark:hover:bg-white/10 hover:border-primary/30"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.tone} text-white shadow-xs`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-foreground truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {item.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

                {provider === "gemini" && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Modello Gemini</Label>
                      <Input
                        value={geminiModel}
                        onChange={(e) => setGeminiModel(e.target.value)}
                        className="rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>
                        API Key Gemini{" "}
                        {ai?.gemini.api_key.configured && (
                          <Badge variant="secondary" className="ml-1 text-[10px]">
                            Configurata ({ai.gemini.api_key.hint})
                          </Badge>
                        )}
                      </Label>
                      <Input
                        type="password"
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder="Lascia vuoto per mantenere l'attuale"
                        className="rounded-xl"
                      />
                    </div>
                  </>
                )}

                {provider === "openai" && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Modello OpenAI</Label>
                      <Input
                        value={openaiModel}
                        onChange={(e) => setOpenaiModel(e.target.value)}
                        className="rounded-xl"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>
                        API Key OpenAI{" "}
                        {ai?.openai.api_key.configured && (
                          <Badge variant="secondary" className="ml-1 text-[10px]">
                            Configurata
                          </Badge>
                        )}
                      </Label>
                      <Input
                        type="password"
                        value={openaiKey}
                        onChange={(e) => setOpenaiKey(e.target.value)}
                        placeholder="Lascia vuoto per mantenere l'attuale"
                        className="rounded-xl"
                      />
                    </div>
                  </>
                )}

                {provider === "openai_compatible" && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Base URL &amp; Protocollo</Label>
                      <div className="flex gap-2">
                        <Input
                          value={compatBaseUrl}
                          onChange={(e) => setCompatBaseUrl(e.target.value)}
                          placeholder="https://..."
                          className="rounded-xl flex-1"
                        />
                        <select
                          value={compatProtocol}
                          onChange={(e) =>
                            setCompatProtocol(e.target.value as AIProtocol)
                          }
                          className="h-10 rounded-xl border border-input bg-card px-2 text-xs font-semibold"
                        >
                          <option value="chat_completions">Chat</option>
                          <option value="responses">Responses</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label>Modello &amp; API Key</Label>
                        <button
                          type="button"
                          onClick={handleDiscoverModels}
                          disabled={discovering}
                          className="text-[11px] font-bold text-primary hover:underline"
                        >
                          {discovering ? "Ricerca..." : "Scopri modelli"}
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <Input
                          value={compatModel}
                          onChange={(e) => setCompatModel(e.target.value)}
                          placeholder="Modello"
                          list="compat-models-list"
                          className="rounded-xl"
                        />
                        <datalist id="compat-models-list">
                          {discoveredModels.map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                        <Input
                          type="password"
                          value={compatKey}
                          onChange={(e) => setCompatKey(e.target.value)}
                          placeholder="Key"
                          className="rounded-xl"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label className="text-xs">Temperature</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min={0}
                    max={2}
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    placeholder="Auto"
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Max Output Tokens</Label>
                  <Input
                    type="number"
                    min={128}
                    max={65536}
                    value={maxOutputTokens}
                    onChange={(e) =>
                      setMaxOutputTokens(Number(e.target.value || 4096))
                    }
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Timeout (s)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={600}
                    value={timeoutSeconds}
                    onChange={(e) =>
                      setTimeoutSeconds(Number(e.target.value || 300))
                    }
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Max Retries</Label>
                  <Input
                    type="number"
                    min={0}
                    max={5}
                    value={maxRetries}
                    onChange={(e) => setMaxRetries(Number(e.target.value || 2))}
                    className="rounded-xl"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <Checkbox
                  checked={viewerAiEnabled}
                  onCheckedChange={(v) => setViewerAiEnabled(Boolean(v))}
                />
                <span>
                  Consenti agli operatori viewer abilitati di avviare l&apos;analisi IA
                </span>
              </label>

              <div className="space-y-1.5">
                <Label>System Prompt Educativo</Label>
                <Textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={5}
                  className="rounded-xl font-mono text-xs"
                />
              </div>

              <div className="pt-2 border-t border-border">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      await autifyApi.rewrapAiSecrets();
                      toast.success("Rotazione cifratura chiavi IA completata.");
                    } catch (err) {
                      toast.error(
                        err instanceof ApiError ? err.message : "Errore rewrap."
                      );
                    }
                  }}
                  className="gap-1.5 rounded-xl text-xs"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Ri-cifra Chiavi IA (Keyring Rotation)
                </Button>
              </div>
            </div>
          </TabsContent>
        )}

        {/* TAB EXPIRY POLICY C6 */}
        {isAdmin && (
          <TabsContent value="expiry">
            <div className="autify-surface-card p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">
                  Policy Scadenze Valutazioni (Europe/Rome)
                </h2>
                <Button
                  size="sm"
                  onClick={handleSavePolicy}
                  disabled={savingPolicy}
                  className="gap-1.5 rounded-xl font-bold"
                >
                  <Save className="h-4 w-4" />
                  {savingPolicy ? "Salvataggio..." : "Salva Policy"}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {SCALE_KINDS.map((kind) => (
                  <div key={kind} className="space-y-1.5">
                    <Label className="uppercase text-xs font-bold">{kind} (mesi)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={120}
                      value={policy.scale_validity_months[kind] ?? 12}
                      onChange={(e) =>
                        setPolicy({
                          ...policy,
                          scale_validity_months: {
                            ...policy.scale_validity_months,
                            [kind]: Number(e.target.value || 12),
                          },
                        })
                      }
                      className="rounded-xl"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-muted-foreground">
                  Scale obbligatorie per la copertura documentale
                </Label>
                <div className="flex flex-wrap gap-2">
                  {SCALE_KINDS.map((kind) => {
                    const checked = policy.required_scale_types.includes(kind);
                    return (
                      <label
                        key={kind}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-secondary/40 px-3 py-1.5 text-xs font-bold uppercase"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => {
                            const next = v
                              ? [...policy.required_scale_types, kind]
                              : policy.required_scale_types.filter((k) => k !== kind);
                            if (next.length === 0) return;
                            setPolicy({ ...policy, required_scale_types: next });
                          }}
                        />
                        <span>{kind}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="max-w-xs space-y-1.5">
                <Label>Giorni di preavviso &quot;In scadenza&quot;</Label>
                <Input
                  type="number"
                  min={0}
                  max={365}
                  value={policy.expiry_warning_days}
                  onChange={(e) =>
                    setPolicy({
                      ...policy,
                      expiry_warning_days: Number(e.target.value || 30),
                    })
                  }
                  className="rounded-xl"
                />
              </div>
            </div>
          </TabsContent>
        )}

        {/* TAB USERS RBAC */}
        {isAdmin && (
          <TabsContent value="users">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="autify-surface-card p-6 lg:col-span-5 space-y-4">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary" />
                  Nuovo Operatore
                </h2>
                <form onSubmit={handleCreateUser} className="space-y-3">
                  <Input
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Username (senza spazi)"
                    required
                    minLength={3}
                    className="rounded-xl"
                  />
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-muted-foreground">
                        Password temporanea
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={handleGenerateNewUserPassword}
                          className="h-7 gap-1 rounded-lg px-2.5 text-[11px] font-bold"
                        >
                          <Wand2 className="h-3 w-3" />
                          Genera automatica
                        </Button>
                        {newPassword && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCopyText(newPassword)}
                            className="h-7 gap-1 rounded-lg px-2 text-[11px]"
                            title="Copia password"
                          >
                            <Copy className="h-3 w-3" />
                            Copia
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="relative">
                      <Input
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Password (min. 12 caratteri)"
                        required
                        minLength={12}
                        className="rounded-xl pr-10 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label={showNewPassword ? "Nascondi password" : "Mostra password"}
                      >
                        {showNewPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <Input
                    type={showNewPassword ? "text" : "password"}
                    value={newConfirm}
                    onChange={(e) => setNewConfirm(e.target.value)}
                    placeholder="Conferma password"
                    required
                    minLength={12}
                    className="rounded-xl font-mono text-xs"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                  >
                    <option value="viewer">Viewer (sola lettura)</option>
                    <option value="educatore">Educatore (compila le valutazioni)</option>
                    <option value="admin">Amministratore</option>
                  </select>
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <Checkbox
                      checked={newMustChangePwd}
                      onCheckedChange={(v) => setNewMustChangePwd(Boolean(v))}
                    />
                    <span>Richiedi cambio password obbligatorio al primo accesso</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                    <Checkbox
                      checked={newAiEnabled}
                      onCheckedChange={(v) => setNewAiEnabled(Boolean(v))}
                    />
                    <span>Abilita generazione IA per questo operatore</span>
                  </label>
                  <Button
                    type="submit"
                    disabled={creatingUser}
                    className="w-full rounded-xl font-bold"
                  >
                    {creatingUser ? "Creazione..." : "Crea Operatore"}
                  </Button>
                </form>
              </div>

              <div className="autify-surface-card p-6 lg:col-span-7 space-y-3">
                <h2 className="text-base font-extrabold">
                  Operatori Registrati ({users.length})
                </h2>
                <div className="divide-y divide-border">
                  {users.map((u) => (
                    <div
                      key={u.username}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          {u.username}
                        </p>
                        <div className="flex gap-1.5 mt-1">
                          <Badge variant={u.role === "admin" ? "default" : "secondary"}>
                            {ROLE_LABELS[u.role] ?? u.role}
                          </Badge>
                          {u.ai_enabled && <Badge variant="outline">IA</Badge>}
                        </div>
                      </div>
                      {!u.is_default && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label={`Ruolo di ${u.username}`}
                            value={u.role}
                            onChange={(e) => handleUserRole(u, e.target.value as UserRole)}
                            className="h-8 rounded-lg border border-input bg-card px-2 text-xs font-semibold"
                          >
                            {Object.entries(ROLE_LABELS).map(([role, label]) => (
                              <option key={role} value={role}>
                                {label}
                              </option>
                            ))}
                          </select>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleUserAi(u)}
                            className="h-8 rounded-lg text-xs"
                          >
                            {u.ai_enabled ? "Disabilita IA" : "Abilita IA"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setResetTargetUser(u.username)}
                            className="h-8 gap-1 rounded-lg text-xs text-amber-700 border-amber-200 hover:bg-amber-50 dark:text-amber-300 dark:border-amber-500/40 dark:hover:bg-amber-950/40"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset Password
                          </Button>
                          <HoldButton
                            variant="red"
                            holdDuration={1100}
                            holdingLabel="Tieni premuto..."
                            completeLabel="Eliminato"
                            onHoldComplete={() => handleDeleteUser(u.username)}
                            className="h-8 min-w-0 px-2.5 text-xs"
                          >
                            Elimina
                          </HoldButton>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        )}

        {/* TAB BACKUP C1 */}
        {isAdmin && (
          <TabsContent value="backup">
            <div className="autify-surface-card p-6 space-y-6 max-w-2xl">
              <div>
                <h2 className="text-base font-extrabold">
                  Backup &amp; Ripristino Transazionale (BSON Cifrato)
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Esporta tutti i dati in un file cifrato e compresso, oppure
                  ripristina un backup precedente.
                </p>
              </div>

              <Button
                onClick={handleExportDb}
                disabled={exportingDb}
                className="gap-2 rounded-xl font-bold"
              >
                <Download className="h-4 w-4" />
                {exportingDb ? "Esportazione..." : "Esporta Backup Cifrato (.enc)"}
              </Button>

              <div className="space-y-3 border-t border-border pt-5">
                <Label className="text-xs font-bold uppercase text-muted-foreground">
                  Ripristina da File Backup
                </Label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-secondary/40 px-4 py-2 text-xs font-semibold hover:bg-secondary">
                    <Upload className="h-4 w-4" />
                    <span>{importFile?.name ?? "Seleziona file .enc"}</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {importFile && (
                    <HoldButton
                      variant="red"
                      holdDuration={1500}
                      holdingLabel="Tieni premuto per ripristinare..."
                      completeLabel="Avviato"
                      disabled={importingDb}
                      onHoldComplete={handleImportDb}
                      className="h-9 text-xs"
                    >
                      {importingDb ? "Ripristino..." : "Ripristina Database"}
                    </HoldButton>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-4 max-w-2xl">
              <SisCorrectionPanel />
            </div>
          </TabsContent>
        )}

        {/* TAB REGISTRO & LOG */}
        {isAdmin && (
          <TabsContent value="audit">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="autify-surface-card p-6 lg:col-span-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold flex items-center gap-2">
                      <History className="h-4 w-4 text-primary" />
                      Profondità del Registro Eventi
                    </h2>
                    <p className="text-xs text-muted-foreground mt-1">
                      Imposta il numero massimo di giorni di conservazione del registro
                      eventi di sistema. Gli eventi più vecchi vengono rimossi
                      automaticamente.
                    </p>
                  </div>
                  {auditTotalEvents !== null && (
                    <Badge variant="secondary" className="shrink-0 font-bold">
                      {auditTotalEvents} eventi in archivio
                    </Badge>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="audit-retention-days" className="text-xs font-bold uppercase text-muted-foreground">
                    Giorni massimi di conservazione (7 – 3650)
                  </Label>
                  <div className="flex flex-wrap items-center gap-3">
                    <Input
                      id="audit-retention-days"
                      type="number"
                      min={7}
                      max={3650}
                      value={auditRetentionDays}
                      onChange={(e) =>
                        setAuditRetentionDays(Number(e.target.value || 365))
                      }
                      className="w-36 rounded-xl font-bold"
                    />
                    <Button
                      size="sm"
                      onClick={handleSaveAuditRetention}
                      disabled={savingAuditRetention}
                      className="gap-1.5 rounded-xl font-bold"
                    >
                      <Save className="h-4 w-4" />
                      {savingAuditRetention ? "Salvataggio..." : "Salva Profondità"}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[30, 90, 180, 365, 730].map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant={auditRetentionDays === preset ? "default" : "outline"}
                        onClick={() => setAuditRetentionDays(preset)}
                        className="h-7 rounded-lg px-2.5 text-[11px] font-bold"
                      >
                        {preset} giorni
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="autify-surface-card p-6 lg:col-span-6 space-y-5 border-red-200/80 dark:border-red-900/60">
                <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                  <div className="space-y-1 text-xs">
                    <p className="font-extrabold uppercase tracking-wide">
                      Attenzione — Svuotamento Irreversibile
                    </p>
                    <p className="leading-relaxed">
                      Lo svuotamento elimina definitivamente tutti gli eventi
                      registrati nello storico di sistema. Prima di procedere è
                      fortemente consigliato scaricare una copia completa in Excel per
                      archiviazione.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleExportAuditFromSettings}
                    disabled={exportingAudit}
                    className="gap-1.5 rounded-xl font-bold"
                  >
                    <Download className="h-4 w-4" />
                    {exportingAudit
                      ? "Esportazione..."
                      : "Esporta Excel Completo prima di svuotare"}
                  </Button>

                  <HoldButton
                    variant="red"
                    holdDuration={1800}
                    holdingLabel="Tieni premuto per svuotare..."
                    completeLabel="Registro svuotato"
                    disabled={clearingAudit}
                    onHoldComplete={handleClearAuditLogs}
                    className="h-9 text-xs font-bold"
                  >
                    {clearingAudit ? "Svuotamento..." : "Svuota Registro Eventi"}
                  </HoldButton>
                </div>
              </div>
            </div>
          </TabsContent>
        )}

        {/* TAB LICENZA */}
        {isAdmin && <TabsContent value="terms"><TermsAdminPanel /></TabsContent>}
        <TabsContent value="license">
          <LicenseView isAdmin={isAdmin} />
        </TabsContent>

        {/* TAB ACCOUNT & PASSWORD */}
        <TabsContent value="account">
          <div className="autify-surface-card p-6 max-w-md space-y-4">
            <h2 className="text-base font-extrabold">
              Cambio Password Personale
            </h2>
            <p className="text-xs text-muted-foreground">
              L&apos;aggiornamento della password revoca le sessioni attive
              precedenti (minimo 12 caratteri).
            </p>
            <form onSubmit={handleChangeOwnPassword} className="space-y-3">
              <Input
                type="password"
                value={ownCurrentPwd}
                onChange={(e) => setOwnCurrentPwd(e.target.value)}
                placeholder="Password attuale"
                required
                className="rounded-xl"
              />
              <Input
                type="password"
                value={ownNewPwd}
                onChange={(e) => setOwnNewPwd(e.target.value)}
                placeholder="Nuova password (min. 12 caratteri)"
                required
                minLength={12}
                className="rounded-xl"
              />
              <Input
                type="password"
                value={ownConfirmPwd}
                onChange={(e) => setOwnConfirmPwd(e.target.value)}
                placeholder="Conferma nuova password"
                required
                minLength={12}
                className="rounded-xl"
              />
              <Button
                type="submit"
                disabled={changingOwnPwd}
                className="w-full rounded-xl font-bold"
              >
                {changingOwnPwd ? "Aggiornamento..." : "Aggiorna Password"}
              </Button>
            </form>
          </div>
        </TabsContent>
        {/* TAB ASPETTO & SFONDO */}
        <TabsContent value="appearance">
          <BackgroundSettingsPanel />
        </TabsContent>
      </Tabs>

      {/* DIALOG CONFERMA RESET PASSWORD */}
      <Dialog
        open={Boolean(resetTargetUser)}
        onOpenChange={(open) => {
          if (!open) setResetTargetUser(null);
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-amber-500" />
              Ripristina Password Operatore
            </DialogTitle>
            <DialogDescription>
              Verrà generata una nuova password casuale per{" "}
              <strong className="text-foreground">{resetTargetUser}</strong>. Tutte le
              sessioni attive dell&apos;operatore saranno revocate e gli verrà
              richiesto di impostare una nuova password personale al primo accesso.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setResetTargetUser(null)}
              disabled={resettingPwd}
              className="rounded-xl"
            >
              Annulla
            </Button>
            <Button
              type="button"
              onClick={handleConfirmResetPassword}
              disabled={resettingPwd}
              className="gap-1.5 rounded-xl font-bold"
            >
              <Wand2 className="h-4 w-4" />
              {resettingPwd ? "Generazione..." : "Genera Password Casuale"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG CREDENZIALI TEMPORANEE */}
      <Dialog
        open={Boolean(tempCreds)}
        onOpenChange={(open) => {
          if (!open) {
            setTempCreds(null);
            setCopiedTempPwd(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              {tempCreds?.reason === "reset"
                ? "Password Temporanea Generata"
                : "Credenziali Nuovo Operatore"}
            </DialogTitle>
            <DialogDescription>
              Consegna questa password temporanea all&apos;operatore{" "}
              <strong className="text-foreground">{tempCreds?.username}</strong>. Al
              primo accesso dovrà obbligatoriamente sostituirla con una password
              personale.
            </DialogDescription>
          </DialogHeader>
          {tempCreds && (
            <div className="space-y-3 py-2">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3.5 py-3">
                <code className="select-all font-mono text-sm font-bold tracking-wide text-foreground break-all">
                  {tempCreds.password}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopyText(tempCreds.password, true)}
                  className="shrink-0 gap-1.5 rounded-lg text-xs font-bold"
                >
                  {copiedTempPwd ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
                      Copiata
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copia
                    </>
                  )}
                </Button>
              </div>
              <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                Questa password non verrà mostrata nuovamente dopo la chiusura della
                finestra.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                setTempCreds(null);
                setCopiedTempPwd(false);
              }}
              className="rounded-xl font-bold"
            >
              Ho copiato la password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
