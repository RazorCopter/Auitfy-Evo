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
} from "lucide-react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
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
import HoldButton from "@/components/kokonutui/hold-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { TermsAdminPanel } from "@/components/terms/TermsAdminPanel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  const [newRole, setNewRole] = useState<UserRole>("viewer");
  const [newAiEnabled, setNewAiEnabled] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);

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
      const [aiRes, usersRes] = await Promise.all([
        autifyApi.getAiSettings(),
        autifyApi.getUsers(),
      ]);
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
      const res = await autifyApi.testAiConnection({ provider });
      if (res.success) {
        toast.success(`Connessione riuscita (${res.provider} · ${res.model})`);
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

  const handleToggleUserRole = async (u: UserResponse) => {
    const nextRole: UserRole = u.role === "admin" ? "viewer" : "admin";
    try {
      await autifyApi.updateUser(u.username, { role: nextRole });
      toast.success(`Ruolo di ${u.username} aggiornato a ${nextRole}.`);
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
    try {
      await autifyApi.createUser({
        username: newUsername.trim().toLowerCase(),
        password: newPassword,
        confirm_password: newConfirm,
        role: newRole,
        ai_enabled: newAiEnabled,
      });
      setNewUsername("");
      setNewPassword("");
      setNewConfirm("");
      toast.success("Operatore creato correttamente.");
      await loadAll();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Errore creazione operatore."
      );
    } finally {
      setCreatingUser(false);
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
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-amber-600">
            Configurazione
          </p>
          <h1 className="text-2xl font-extrabold text-foreground">
            Impostazioni di Sistema
          </h1>
        </div>
      </div>

      <Tabs defaultValue={initialTab ?? (isAdmin ? "ai" : "license")} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-card border border-border p-1 rounded-2xl">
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
                    className="gap-1.5 rounded-xl bg-white/80 hover:bg-white"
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
                          : "border-border/80 bg-white/70 hover:bg-white hover:border-primary/30"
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
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password (min. 12 caratteri)"
                    required
                    minLength={12}
                    className="rounded-xl"
                  />
                  <Input
                    type="password"
                    value={newConfirm}
                    onChange={(e) => setNewConfirm(e.target.value)}
                    placeholder="Conferma password"
                    required
                    minLength={12}
                    className="rounded-xl"
                  />
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as UserRole)}
                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                  >
                    <option value="viewer">Viewer (Sola lettura)</option>
                    <option value="admin">Amministratore</option>
                  </select>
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
                            {u.role}
                          </Badge>
                          {u.ai_enabled && <Badge variant="outline">IA</Badge>}
                        </div>
                      </div>
                      {!u.is_default && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleUserRole(u)}
                            className="h-8 rounded-lg text-xs"
                          >
                            {u.role === "admin" ? "Rendi Viewer" : "Rendi Admin"}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleToggleUserAi(u)}
                            className="h-8 rounded-lg text-xs"
                          >
                            {u.ai_enabled ? "Disabilita IA" : "Abilita IA"}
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
                  Esporta tutte le 10 collection del database o ripristina uno
                  snapshot cifrato (fino a 64 MiB).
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
    </div>
  );
}
