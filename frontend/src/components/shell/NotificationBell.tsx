"use client";

import { useState } from "react";
import { Bell, CheckCheck, Sparkles, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { autifyApi } from "@/lib/api";
import type { AINotification } from "@/lib/types";
import { AUTIFY_SPRING } from "@/lib/motion/presets";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NotificationBellProps {
  notifications: AINotification[];
  unreadCount: number;
  onRefresh: () => Promise<void>;
  onSelectPatient: (patientName: string) => void;
}

export function NotificationBell({
  notifications,
  unreadCount,
  onRefresh,
  onSelectPatient,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);

  const handleMarkAllRead = async () => {
    try {
      await autifyApi.markAllNotificationsRead();
      await onRefresh();
    } catch {
      // handled silently; polling will retry
    }
  };

  const handleTapNotification = async (item: AINotification) => {
    try {
      await autifyApi.markNotificationRead(item.id);
      await onRefresh();
    } catch {
      // ignore
    }
    setOpen(false);
    if (item.patient_name) {
      onSelectPatient(item.patient_name);
    }
  };

  const label =
    unreadCount > 0 ? `Notifiche, ${unreadCount} non lette` : "Notifiche";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className={cn(
            "relative inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-border bg-card shadow-xs transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            unreadCount > 0 ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"
          )}
        >
          <Bell className="h-5 w-5" />
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={AUTIFY_SPRING}
                className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-card bg-destructive px-1 text-[9px] font-extrabold leading-none text-white shadow-xs"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0 bg-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-bold text-foreground">Notifiche</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 text-xs text-primary"
              onClick={handleMarkAllRead}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Segna tutte lette
            </Button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-border">
          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              Nessuna notifica recente
            </div>
          ) : (
            notifications.map((item) => {
              const failed = item.type === "ai_analysis_failed";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTapNotification(item)}
                  className={cn(
                    "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/60",
                    !item.read && "bg-primary/[0.04]"
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg",
                      failed
                        ? "bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300"
                        : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    )}
                  >
                    {failed ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground leading-snug">
                      {item.message}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {item.created_at}
                    </p>
                  </div>
                  {!item.read && (
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
