"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, User, Download, KeyRound } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { autifyApi, ApiError } from "@/lib/api";
import { clearAuthSession, saveAuthSession } from "@/lib/auth/session";
import type { AuthSession } from "@/lib/types";
import { AUTIFY_SPRING } from "@/lib/motion/presets";
import { APP_VERSION } from "@/lib/version";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface LoginViewProps {
  onAuthenticated: (session: AuthSession) => void;
}

export function LoginView({ onAuthenticated }: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [obscurePassword, setObscurePassword] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  // Cambio password obbligatorio (C2)
  const [mustChangeOpen, setMustChangeOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [changingPwd, setChangingPwd] = useState(false);
  const [changePwdError, setChangePwdError] = useState<string | null>(null);

  // Banner PWA
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const deviceId =
        typeof navigator !== "undefined" ? navigator.userAgent : "Web";
      const res = await autifyApi.login({
        username: trimmedUser,
        password,
        device_id: deviceId,
      });

      const session: AuthSession = {
        token: res.token,
        username: res.username,
        role: res.role,
        ai_enabled: res.ai_enabled,
        must_change_password: Boolean(res.must_change_password),
      };

      saveAuthSession(session);

      if (session.must_change_password) {
        setCurrentPwd(password);
        setMustChangeOpen(true);
        setIsLoading(false);
        return;
      }

      onAuthenticated(session);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Credenziali non valide o accesso disabilitato.";
      setErrorMessage(msg);
      setShakeKey((k) => k + 1);
      setIsLoading(false);
    }
  };

  const handleForceChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setChangePwdError(null);

    if (newPwd.length < 12) {
      setChangePwdError("La nuova password deve contenere almeno 12 caratteri.");
      return;
    }
    if (newPwd !== confirmPwd) {
      setChangePwdError("La conferma password non coincide.");
      return;
    }

    setChangingPwd(true);
    try {
      await autifyApi.changeOwnPassword({
        current_password: currentPwd,
        new_password: newPwd,
        confirm_password: confirmPwd,
      });
      clearAuthSession();
      setMustChangeOpen(false);
      setPassword("");
      setNewPwd("");
      setConfirmPwd("");
      toast.success(
        "Password aggiornata. Effettua nuovamente l'accesso con la nuova password."
      );
    } catch (err) {
      setChangePwdError(
        err instanceof ApiError
          ? err.message
          : "Impossibile aggiornare la password."
      );
    } finally {
      setChangingPwd(false);
    }
  };

  return (
    <div className="relative isolate flex min-h-screen w-full items-center justify-center overflow-hidden bg-slate-950 p-4">
      {/* Video di sfondo originale Autify */}
      <video
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className="fixed inset-0 z-0 h-full w-full object-cover pointer-events-none"
      >
        <source src="/videos/background.mp4" type="video/mp4" />
      </video>

      {/* Overlay semitrasparente scuro al 45% per contrasto ottimale */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-10 bg-black/45 backdrop-blur-[2px] pointer-events-none"
      />

      <motion.div
        key={shakeKey}
        initial={prefersReduced ? false : { opacity: 0, y: 14 }}
        animate={
          shakeKey > 0 && !prefersReduced
            ? { opacity: 1, y: 0, x: [0, -8, 8, -5, 5, 0] }
            : { opacity: 1, y: 0, x: 0 }
        }
        transition={
          shakeKey > 0 ? { duration: 0.36, ease: "easeInOut" } : AUTIFY_SPRING
        }
        className="relative z-20 w-full max-w-[420px] rounded-[28px] border border-white/20 bg-slate-950/35 p-8 sm:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <img
            src="/images/logoAutifyDark.png"
            alt="Autify"
            className="h-28 w-auto object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.4)]"
          />
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="relative">
            <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
            <Input
              id="login-username"
              type="text"
              autoComplete="username"
              aria-label="Nome Utente"
              placeholder="Nome Utente"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-12 rounded-2xl border-white/25 bg-white/[0.04] pl-11 text-sm text-white placeholder:text-white/60 focus-visible:border-white/60 focus-visible:ring-blue-500/30"
              required
            />
          </div>

          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/65" />
            <Input
              id="login-password"
              type={obscurePassword ? "password" : "text"}
              autoComplete="current-password"
              aria-label="Chiave di Accesso"
              placeholder="Chiave di Accesso"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 rounded-2xl border-white/25 bg-white/[0.04] pl-11 pr-11 text-sm text-white placeholder:text-white/60 focus-visible:border-white/60 focus-visible:ring-blue-500/30"
              required
            />
            <button
              type="button"
              onClick={() => setObscurePassword((v) => !v)}
              aria-label={
                obscurePassword ? "Mostra password" : "Nascondi password"
              }
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/65 hover:text-white transition-colors"
            >
              {obscurePassword ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-2xl border border-red-400/40 bg-red-500/20 px-4 py-2.5 text-xs font-semibold text-red-100 backdrop-blur-sm"
            >
              {errorMessage}
            </div>
          )}

          <Button
            type="submit"
            disabled={isLoading}
            className="mt-2 h-12 w-full gap-2 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-bold text-white shadow-[0_10px_30px_rgba(37,99,235,0.45)] transition-all"
          >
            <span>{isLoading ? "Accesso in corso..." : "Accedi"}</span>
            {!isLoading && <ArrowRight className="h-4 w-4" />}
          </Button>
        </form>

        {installPrompt && (
          <div className="mt-4 pt-4 border-t border-white/15">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleInstallPwa}
              className="w-full gap-2 rounded-xl text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Installa Autify come App
            </Button>
          </div>
        )}

        <p className="mt-5 text-center text-[11px] font-medium text-white/40">
          Autify Evo v{APP_VERSION}
        </p>
      </motion.div>

      {/* Modale Cambio Password Obbligatorio (C2) */}
      <Dialog
        open={mustChangeOpen}
        onOpenChange={(open) => {
          if (!open) {
            clearAuthSession();
            setMustChangeOpen(false);
          }
        }}
      >
        <DialogContent className="max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
              <KeyRound className="h-5 w-5 text-primary" />
              Cambio Password Obbligatorio
            </DialogTitle>
            <DialogDescription>
              Per sicurezza è richiesto impostare una nuova password personale
              di almeno 12 caratteri prima di accedere.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleForceChangePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-pwd">Nuova password (min. 12 caratteri)</Label>
              <Input
                id="new-pwd"
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                required
                minLength={12}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-pwd">Conferma nuova password</Label>
              <Input
                id="confirm-pwd"
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                required
                minLength={12}
              />
            </div>

            {changePwdError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {changePwdError}
              </div>
            )}

            <Button
              type="submit"
              disabled={changingPwd}
              className="w-full rounded-xl font-bold"
            >
              {changingPwd ? "Aggiornamento..." : "Aggiorna Password"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
