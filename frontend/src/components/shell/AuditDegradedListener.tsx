"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { onAuditDegraded } from "@/lib/api";

export function AuditDegradedListener() {
  useEffect(() => {
    return onAuditDegraded((correlationId) => {
      toast.warning("Registro di sistema in modalità degradata", {
        description: correlationId
          ? `L'operazione è stata eseguita, ma la scrittura audit non è garantita (ID: ${correlationId}).`
          : "L'operazione è stata eseguita, ma la scrittura audit non è garantita.",
        duration: 6000,
      });
    });
  }, []);

  return null;
}
