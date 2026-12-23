"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { autifyApi, onTermsRequired, onUnauthorized } from "@/lib/api";
import { canCompile, clearAuthSession, getAuthSession } from "@/lib/auth/session";
import { applyThemeModeToDom, loadThemeMode } from "@/lib/theme/background";
import type {
  AINotification,
  AuthSession,
  LicenseStatus,
  Patient,
  SemanticPatientFilter,
} from "@/lib/types";
import { AppShell, type AppTabId } from "@/components/shell/AppShell";
import { TermsGate } from "@/components/terms/TermsGate";
import { termsApi, type TermsStatus } from "@/components/terms/terms-api";
import { LoginView } from "@/components/auth/LoginView";
import { LicenseView } from "@/components/license/LicenseView";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { CompileView } from "@/components/evaluations/CompileView";
import { UsersView } from "@/components/users/UsersView";
import { MultidimensionalView } from "@/components/multidimensional/MultidimensionalView";
import { ProtocolsView } from "@/components/protocols/ProtocolsView";
import { AuditLogView } from "@/components/audit/AuditLogView";
import { SettingsView } from "@/components/settings/SettingsView";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AUTIFY_FAST_EASE } from "@/lib/motion/presets";
import { Loader2 } from "lucide-react";

export default function HomePage() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(
    null
  );
  const [licenseUnavailable, setLicenseUnavailable] = useState(false);
  const [terms, setTerms] = useState<TermsStatus | null>(null);
  const termsRequest = useRef(0);
  const [activeTab, setActiveTab] = useState<AppTabId>("dashboard");

  // Cross-tab context
  const [patientSearchFilter, setPatientSearchFilter] = useState<string | null>(
    null
  );
  const [patientSemanticFilter, setPatientSemanticFilter] =
    useState<SemanticPatientFilter | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState<string | undefined>(
    undefined
  );
  const [compileInitialPatient, setCompileInitialPatient] =
    useState<Patient | null>(null);
  const [compileInitialScaleId, setCompileInitialScaleId] = useState<
    string | null
  >(null);

  const [notifications, setNotifications] = useState<AINotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const prefersReduced = useReducedMotion();

  const checkLicense = useCallback(async () => {
    try {
      const status = await autifyApi.getLicenseStatus();
      setLicenseStatus(status);
      setLicenseUnavailable(false);
    } catch {
      setLicenseStatus({ valid: false });
      setLicenseUnavailable(true);
    }
  }, []);

  const invalidateTermsRequest = useCallback(() => { termsRequest.current++; }, []);

  const checkTerms = useCallback(async () => {
    const request = ++termsRequest.current;
    try {
      const current = await termsApi.current();
      if (request === termsRequest.current) setTerms(current);
    } catch {
      // Un errore di rete non deve chiudere la pagina aperta: resta valido l'ultimo
      // stato noto. Se i termini sono davvero richiesti, il server blocca le API e
      // onTermsRequired azzera lo stato.
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const [list, countRes] = await Promise.all([
        autifyApi.getNotifications(),
        autifyApi.getUnreadNotificationCount(),
      ]);
      setNotifications(list);
      setUnreadNotifications(countRes.unread_count ?? 0);
    } catch {
      // silent polling
    }
  }, []);

  useEffect(() => {
    applyThemeModeToDom(loadThemeMode());
    const stopTermsEvents = onTermsRequired(() => {
      setTerms(null);
      void checkTerms();
    });
    const unsub = onUnauthorized(() => {
      invalidateTermsRequest();
      setTerms(null);
      setSession(null);
      setLicenseStatus(null);
      setActiveTab("dashboard");
    });

    const init = async () => {
      const current = getAuthSession();
      if (!current || current.must_change_password) {
        setSession(null);
        setBooting(false);
        return;
      }
      setSession(current);
      await Promise.all([checkLicense(), checkTerms()]);
      setBooting(false);
    };

    init();
    return () => {
      unsub();
      stopTermsEvents();
      invalidateTermsRequest();
    };
  }, [checkLicense, checkTerms, invalidateTermsRequest]);

  useEffect(() => {
    if (booting || !session) return;
    const timer = setInterval(checkTerms, 15_000);
    return () => clearInterval(timer);
  }, [booting, session, checkTerms]);

  const termsCleared = terms !== null && !terms.required;
  useEffect(() => {
    if (booting || !session || !licenseStatus?.valid || !termsCleared) return;
    void refreshNotifications();
    const timer = setInterval(refreshNotifications, 15_000);
    return () => clearInterval(timer);
  }, [booting, session, licenseStatus?.valid, refreshNotifications, termsCleared]);

  const handleAuthenticated = async (newSession: AuthSession) => {
    setSession(newSession);
    setBooting(true);
    await Promise.all([checkLicense(), checkTerms()]);
    setBooting(false);
  };

  const handleLogout = () => {
    setActiveTab("dashboard");
    invalidateTermsRequest();
    setTerms(null);
    clearAuthSession();
    setSession(null);
    setLicenseStatus(null);
    setSelectedPatient(null);
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) {
    return <LoginView onAuthenticated={handleAuthenticated} />;
  }

  if (!licenseStatus?.valid) {
    return (
      <LicenseView
        blocking
        isAdmin={session.role === "admin"}
        initialConnectionError={licenseUnavailable}
        onActivated={checkLicense}
        onLogout={handleLogout}
      />
    );
  }

  const isAdmin = session.role === "admin";
  const mayCompile = canCompile(session.role);

  if (!termsCleared) {
    return <TermsGate
      key={terms?.document.id}
      status={terms}
      isAdmin={isAdmin}
      onContinue={(confirmed) => {
        if (getAuthSession()?.token !== session.token) return;
        invalidateTermsRequest();
        setTerms(confirmed);
        void checkTerms();
      }}
      onRetry={() => void checkTerms()}
      onLogout={handleLogout}
      onRecovery={() => autifyApi.exportDatabase("autify-recovery.enc").then(() => undefined)}
    />;
  }

  return (
    <AppShell
      session={session}
      activeTab={activeTab}
      onTabChange={(tab) => {
        setSelectedPatient(null);
        setSettingsInitialTab(undefined);
        if (tab !== "compile") {
          setCompileInitialPatient(null);
          setCompileInitialScaleId(null);
        }
        setActiveTab(tab);
      }}
      onQuickCompile={
        mayCompile
          ? () => {
              setCompileInitialPatient(selectedPatient);
              setCompileInitialScaleId(null);
              setActiveTab("compile");
            }
          : undefined
      }
      onOpenBackgroundSettings={() => {
        setSelectedPatient(null);
        setSettingsInitialTab("appearance");
        setActiveTab("settings");
      }}
      onLogout={handleLogout}
      notifications={notifications}
      unreadNotifications={unreadNotifications}
      onRefreshNotifications={refreshNotifications}
      onSelectNotificationPatient={(name) => {
        setSelectedPatient(null);
        setPatientSearchFilter(name);
        setPatientSemanticFilter(null);
        setActiveTab("users");
      }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${activeTab}-${selectedPatient?.id ?? "root"}`}
          initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={AUTIFY_FAST_EASE}
        >
          {activeTab === "dashboard" && (
            <DashboardView
              onNavigateToUsers={(opts) => {
                setSelectedPatient(null);
                setPatientSearchFilter(opts?.search ?? null);
                setPatientSemanticFilter(opts?.filter ?? null);
                setActiveTab("users");
              }}
            />
          )}

          {activeTab === "compile" && mayCompile && (
            <CompileView
              defaultOperator={session.username}
              initialPatient={compileInitialPatient}
              initialScaleId={compileInitialScaleId}
              onCompleted={() => {
                setCompileInitialPatient(null);
                setCompileInitialScaleId(null);
                setActiveTab("users");
              }}
            />
          )}

          {activeTab === "users" &&
            (selectedPatient ? (
              <MultidimensionalView
                patient={selectedPatient}
                isAdmin={isAdmin}
                onBack={() => setSelectedPatient(null)}
                onStartEvaluation={
                  mayCompile
                    ? (scaleId) => {
                        setCompileInitialPatient(selectedPatient);
                        setCompileInitialScaleId(scaleId ?? null);
                        setActiveTab("compile");
                      }
                    : undefined
                }
              />
            ) : (
              <UsersView
                isAdmin={isAdmin}
                canCompile={mayCompile}
                initialSearch={patientSearchFilter}
                initialSemanticFilter={patientSemanticFilter}
                onOpenMultidimensional={(pat) => setSelectedPatient(pat)}
                onStartEvaluation={(pat, scaleId) => {
                  setCompileInitialPatient(pat);
                  setCompileInitialScaleId(scaleId ?? null);
                  setActiveTab("compile");
                }}
              />
            ))}

          {activeTab === "protocols" && <ProtocolsView isAdmin={isAdmin} />}
          {activeTab === "audit" && <AuditLogView isAdmin={isAdmin} />}
          {activeTab === "settings" && (
            <SettingsView isAdmin={isAdmin} initialTab={settingsInitialTab} />
          )}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}
