"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  FileEdit,
  Users,
  BookOpen,
  History,
  Settings,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  ShieldCheck,
  Eye,
  PlusCircle,
  ImageIcon,
  Sun,
  Moon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { AINotification, AuthSession } from "@/lib/types";
import { autifyApi } from "@/lib/api";
import { canCompile, ROLE_LABELS, saveAuthSession } from "@/lib/auth/session";
import { APP_VERSION } from "@/lib/version";
import { AUTIFY_SPRING } from "@/lib/motion/presets";
import {
  applyThemeModeToDom,
  DEFAULT_BACKGROUND_SETTINGS,
  loadBackgroundSettings,
  loadThemeMode,
  resolveBackgroundImageUrl,
  saveThemeMode,
  subscribeBackgroundSettings,
  subscribeThemeMode,
  type BackgroundSettings,
  type ThemeMode,
} from "@/lib/theme/background";
import { ConnectionStatusIndicator } from "@/components/shell/ConnectionStatusIndicator";
import { NotificationBell } from "@/components/shell/NotificationBell";
import { AboutTermsDialog } from "@/components/shell/AboutTermsDialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AppTabId =
  | "dashboard"
  | "compile"
  | "users"
  | "protocols"
  | "audit"
  | "settings";

interface NavItemConfig {
  id: AppTabId;
  label: string;
  icon: typeof LayoutDashboard;
  accentHex: string;
  softBgClass: string;
  textClass: string;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    accentHex: "#3B63F6",
    softBgClass: "bg-blue-500/10",
    textClass: "text-blue-600 dark:text-blue-300",
  },
  {
    id: "compile",
    label: "Compila",
    icon: FileEdit,
    accentHex: "#F59E0B",
    softBgClass: "bg-amber-500/10",
    textClass: "text-amber-700 dark:text-amber-300",
  },
  {
    id: "users",
    label: "Utenza",
    icon: Users,
    accentHex: "#10B981",
    softBgClass: "bg-emerald-500/10",
    textClass: "text-emerald-700 dark:text-emerald-300",
  },
  {
    id: "protocols",
    label: "Protocolli",
    icon: BookOpen,
    accentHex: "#8B5CF6",
    softBgClass: "bg-violet-500/10",
    textClass: "text-violet-600 dark:text-violet-300",
  },
  {
    id: "audit",
    label: "Registro",
    icon: History,
    accentHex: "#3B63F6",
    softBgClass: "bg-blue-500/10",
    textClass: "text-blue-600 dark:text-blue-300",
  },
  {
    id: "settings",
    label: "Impostazioni",
    icon: Settings,
    accentHex: "#F59E0B",
    softBgClass: "bg-amber-500/10",
    textClass: "text-amber-700 dark:text-amber-300",
  },
];

interface AppShellProps {
  session: AuthSession;
  activeTab: AppTabId;
  onTabChange: (tab: AppTabId) => void;
  onQuickCompile?: () => void;
  onOpenBackgroundSettings?: () => void;
  onLogout: () => void;
  notifications: AINotification[];
  unreadNotifications: number;
  onRefreshNotifications: () => Promise<void>;
  onSelectNotificationPatient: (patientName: string) => void;
  children: ReactNode;
}

export function AppShell({
  session,
  activeTab,
  onTabChange,
  onQuickCompile,
  onOpenBackgroundSettings,
  onLogout,
  notifications,
  unreadNotifications,
  onRefreshNotifications,
  onSelectNotificationPatient,
  children,
}: AppShellProps) {
  const [expanded, setExpanded] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [bgSettings, setBgSettings] = useState<BackgroundSettings>(
    DEFAULT_BACKGROUND_SETTINGS
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    setBgSettings(loadBackgroundSettings());
    const initialMode = loadThemeMode();
    setThemeMode(initialMode);
    applyThemeModeToDom(initialMode);
    const unsubBg = subscribeBackgroundSettings(setBgSettings);
    const unsubTheme = subscribeThemeMode(setThemeMode);
    return () => {
      unsubBg();
      unsubTheme();
    };
  }, []);

  // Rinnovo automatico silenzioso della sessione (sliding refresh) ogni 12 minuti
  useEffect(() => {
    const REFRESH_INTERVAL_MS = 12 * 60 * 1000;
    const renew = async () => {
      try {
        const res = await autifyApi.refreshSession();
        saveAuthSession({
          token: res.token,
          username: res.username,
          role: res.role,
          ai_enabled: res.ai_enabled,
          must_change_password: Boolean(res.must_change_password),
        });
      } catch {
        // Se la sessione è già scaduta o revocata, il listener 401 gestirà il logout
      }
    };
    const timer = window.setInterval(renew, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const toggleThemeMode = () => {
    const next: ThemeMode = themeMode === "dark" ? "light" : "dark";
    setThemeMode(next);
    saveThemeMode(next);
  };

  const bgImageUrl = resolveBackgroundImageUrl(bgSettings, themeMode);

  const currentNav =
    NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const isAdmin = session.role === "admin";
  // La sola lettura non può salvare valutazioni: il server le rifiuterebbe a fine compilazione.
  const navItems = canCompile(session.role)
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id !== "compile");

  const roleBadge = (compact: boolean) => (
    <div
      className={cn(
        "flex items-center justify-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold",
        isAdmin
          ? "border-blue-200 dark:border-blue-500/40 bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300"
          : "border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
      )}
    >
      {isAdmin ? (
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
      ) : canCompile(session.role) ? (
        <FileEdit className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Eye className="h-3.5 w-3.5 shrink-0" />
      )}
      {!compact && (
        <span className="truncate">
          {session.username} · {ROLE_LABELS[session.role]}
        </span>
      )}
    </div>
  );

  return (
    <div className="relative flex min-h-screen w-full autify-aurora-canvas text-foreground">
      {/* Configurable Executive Background Layer */}
      {bgImageUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div
            className="h-full w-full bg-cover bg-center transition-all duration-300"
            style={{
              backgroundImage: `url("${bgImageUrl}")`,
              opacity: bgSettings.opacity,
              filter: bgSettings.blur > 0 ? `blur(${bgSettings.blur}px)` : undefined,
              transform: bgSettings.blur > 0 ? "scale(1.03)" : undefined,
            }}
          />
          <div
            className={cn(
              "absolute inset-0 transition-colors duration-300",
              themeMode === "dark" ? "bg-slate-950/20" : "bg-white/10"
            )}
          />
        </div>
      )}

      {/* Desktop Floating Glass Sidebar */}
      <motion.aside
        animate={{ width: expanded ? 228 : 78 }}
        transition={prefersReduced ? { duration: 0.1 } : AUTIFY_SPRING}
        className="relative hidden md:flex md:my-3 md:ml-3 md:h-[calc(100vh-1.5rem)] md:sticky md:top-3 shrink-0 flex-col rounded-[24px] border border-white/75 dark:border-slate-700/40 bg-white/62 dark:bg-slate-900/72 backdrop-blur-2xl shadow-[0_14px_38px_-12px_rgba(15,23,42,0.16)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.65)] z-20 overflow-hidden"
      >
        <div className="flex items-center justify-center px-3 pt-5 pb-4">
          <img
            src={
              themeMode === "dark"
                ? "/images/logoAutifyDark.png"
                : "/images/logo_autify_int.png"
            }
            alt="Autify"
            className={cn(
              "w-auto object-contain transition-all duration-200",
              expanded ? "h-20" : "h-10"
            )}
          />
        </div>

        <div className="mx-3 h-px bg-border" />

        <nav className="flex-1 space-y-1 px-2.5 py-3 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const button = (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  expanded ? "justify-start" : "justify-center",
                  active
                    ? cn("font-bold", item.textClass)
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={
                      prefersReduced ? { duration: 0.1 } : AUTIFY_SPRING
                    }
                    className={cn(
                      "absolute inset-0 rounded-xl",
                      item.softBgClass
                    )}
                  />
                )}
                <Icon className="relative z-10 h-5 w-5 shrink-0" />
                {expanded && (
                  <span className="relative z-10 truncate">{item.label}</span>
                )}
              </button>
            );

            if (!expanded) {
              return (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>{button}</TooltipTrigger>
                  <TooltipContent side="right">{item.label}</TooltipContent>
                </Tooltip>
              );
            }
            return button;
          })}
        </nav>

        <div className="px-3 pb-2 flex justify-end">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Riduci menu" : "Espandi menu"}
            title={expanded ? "Riduci menu" : "Espandi menu"}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          >
            {expanded ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="mx-3 h-px bg-border" />

        <div className="space-y-2.5 p-3">
          {roleBadge(!expanded)}
          <ConnectionStatusIndicator compact={!expanded} />
          <div className="flex flex-col items-center gap-1">
            <span className="text-[10px] font-medium text-muted-foreground">
              v{APP_VERSION}
            </span>
            {expanded && (
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="text-xs font-semibold text-primary/90 hover:underline"
              >
                About &amp; Termini
              </button>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onLogout}
            className={cn(
              "w-full border-red-200 dark:border-red-500/40 text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/25 hover:text-red-700 dark:hover:text-red-300",
              !expanded && "px-0"
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {expanded && <span className="ml-2 font-semibold">Esci</span>}
          </Button>
        </div>
      </motion.aside>

      {/* Main Column */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="flex md:hidden items-center justify-between border-b border-border bg-card px-4 py-2.5 z-20">
          <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Apri menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-card p-0">
              <SheetHeader className="border-b border-border p-5">
                <SheetTitle className="flex justify-center">
                  <img
                    src="/images/logo_autify_int.png"
                    alt="Autify"
                    className="h-16 w-auto object-contain"
                  />
                </SheetTitle>
              </SheetHeader>
              <div className="flex flex-col gap-1 p-3">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onTabChange(item.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                        active
                          ? cn("font-bold", item.softBgClass, item.textClass)
                          : "text-muted-foreground hover:bg-secondary"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-auto space-y-3 border-t border-border p-4">
                {roleBadge(false)}
                <ConnectionStatusIndicator />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>v{APP_VERSION}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDrawerOpen(false);
                      setAboutOpen(true);
                    }}
                    className="font-semibold text-primary hover:underline"
                  >
                    About &amp; Termini
                  </button>
                </div>
                <Button
                  variant="outline"
                  onClick={onLogout}
                  className="w-full border-red-200 dark:border-red-500/40 text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/25"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Esci
                </Button>
              </div>
            </SheetContent>
          </Sheet>

          <span className="text-base font-extrabold text-foreground">
            {currentNav.label}
          </span>

          <NotificationBell
            notifications={notifications}
            unreadCount={unreadNotifications}
            onRefresh={onRefreshNotifications}
            onSelectPatient={onSelectNotificationPatient}
          />
        </header>

        {/* Desktop Unified Glass Topbar */}
        <div className="hidden md:block px-4 sm:px-6 lg:px-8 pt-3 z-20">
          <div className="mx-auto max-w-[1640px] flex items-center justify-between gap-4 rounded-2xl border border-white/75 dark:border-slate-700/40 bg-white/60 dark:bg-slate-900/72 backdrop-blur-2xl px-4 py-2 shadow-[0_8px_28px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_32px_-10px_rgba(0,0,0,0.55)]">
            <div className="flex items-center gap-2.5 text-xs font-bold text-muted-foreground">
              <span className="inline-block h-2 w-2 rounded-full bg-primary" />
              <span className="uppercase tracking-wider">Autify-Evo</span>
              <span>/</span>
              <span className="text-foreground">{currentNav.label}</span>
            </div>
            <div className="flex items-center gap-2">
              {onQuickCompile && activeTab !== "compile" && (
                <Button
                  size="sm"
                  onClick={onQuickCompile}
                  className="ms-btn-shine cursor-pointer h-8 gap-1.5 rounded-xl text-xs font-bold shadow-xs"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  Nuova Valutazione
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleThemeMode}
                title={
                  themeMode === "dark"
                    ? "Passa al tema chiaro (Liquid Glass)"
                    : "Passa al tema scuro (Obsidian Dark)"
                }
                aria-label="Cambia tema chiaro o scuro"
                className="cursor-pointer h-8 w-8 rounded-xl text-muted-foreground hover:bg-white/80 dark:hover:bg-slate-800 hover:text-foreground"
              >
                {themeMode === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
              {onOpenBackgroundSettings && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onOpenBackgroundSettings}
                  title="Cambia sfondo interfaccia"
                  aria-label="Cambia sfondo interfaccia"
                  className="cursor-pointer h-8 w-8 rounded-xl text-muted-foreground hover:bg-white/80 dark:hover:bg-slate-800 hover:text-foreground"
                >
                  <ImageIcon className="h-4 w-4" />
                </Button>
              )}
              <NotificationBell
                notifications={notifications}
                unreadCount={unreadNotifications}
                onRefresh={onRefreshNotifications}
                onSelectPatient={onSelectNotificationPatient}
              />
            </div>
          </div>
        </div>

        {/* Main Scrollable Content */}
        <main className="relative z-10 flex-1 overflow-y-auto pb-20 md:pb-6">
          {children}
        </main>

        {/* Watermark Bradipo HD post-login (1.5% opacity) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-hidden opacity-[0.015]"
        >
          <img
            src="/images/bradipo_hd_BG.png"
            alt=""
            className="h-full w-full object-cover"
          />
        </div>

        {/* Mobile Bottom Navigation */}
        <nav className="fixed bottom-0 left-0 right-0 z-20 flex md:hidden items-center justify-around border-t border-border bg-card py-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "flex flex-col items-center gap-0.5 px-2 py-1 text-[10px]",
                  active
                    ? cn("font-bold", item.textClass)
                    : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-[54px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <AboutTermsDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </div>
  );
}
