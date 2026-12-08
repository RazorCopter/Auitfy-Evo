"use client";

import { useEffect, useState } from "react";
import { autifyApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ConnectionStatusIndicatorProps {
  compact?: boolean;
}

export function ConnectionStatusIndicator({
  compact = false,
}: ConnectionStatusIndicatorProps) {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    const probe = async () => {
      try {
        await autifyApi.health();
        if (active) setOnline(true);
      } catch {
        if (active) setOnline(false);
      }
    };
    probe();
    const timer = setInterval(probe, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const label =
    online === null
      ? "Verifica connessione..."
      : online
        ? "Backend connesso"
        : "Backend non raggiungibile";

  const dot = (
    <span
      className={cn(
        "inline-block h-2.5 w-2.5 rounded-full shrink-0 transition-colors",
        online === null && "bg-slate-400 animate-pulse",
        online === true && "bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.16)]",
        online === false && "bg-red-500 shadow-[0_0_0_3px_rgba(239,68,68,0.16)]"
      )}
      aria-label={label}
    />
  );

  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center justify-center py-1">{dot}</div>
        </TooltipTrigger>
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="flex items-center justify-center gap-2 rounded-full border border-border bg-secondary/70 px-3 py-1 text-[11px] font-medium text-muted-foreground">
      {dot}
      <span className="truncate">{online === false ? "Offline" : "Sistema attivo"}</span>
    </div>
  );
}
