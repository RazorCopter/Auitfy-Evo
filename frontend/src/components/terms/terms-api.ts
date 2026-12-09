import { apiDownloadBlob, apiRequest, triggerBrowserDownload } from "@/lib/api/client";

export interface TermsDocument {
  id: string;
  version: string;
  published_at: string;
  effective_at: string | null;
  sha256: string;
  state: string;
  requires_acknowledgement: boolean;
  markdown: string;
}

export interface TermsStatus {
  document: TermsDocument;
  required: boolean;
  acknowledged_at: string | null;
}

interface TermsRegistry {
  version: string;
  published_at: string;
  active_operators: number;
  acknowledged: number;
  pending: number;
  coverage: number;
  operators: {
    username: string;
    role: string;
    terms_version: string | null;
    acknowledged_at: string | null;
    current_confirmed: boolean;
  }[];
}

const base = "/api/admin/terms";

export const termsApi = {
  current: () => apiRequest<TermsStatus>(base + "/current"),
  confirm: (doc: TermsDocument) =>
    apiRequest<TermsStatus>(base + "/acknowledge", {
      method: "POST",
      body: JSON.stringify({
        document_id: doc.id,
        version: doc.version,
        sha256: doc.sha256,
        acknowledged: true,
      }),
    }),
  registry: () => apiRequest<TermsRegistry>(base + "/registry"),
  history: () => apiRequest<Omit<TermsDocument, "markdown">[]>(base + "/history"),
  document: (version: string) =>
    apiRequest<TermsDocument>(base + "/history/" + encodeURIComponent(version)),
  downloadRegistry: async () => {
    const { blob } = await apiDownloadBlob(base + "/registry.csv");
    triggerBrowserDownload(blob, "autify-registro-termini.csv");
  },
};

export function termsDate(date: string, time = false) {
  return new Intl.DateTimeFormat("it-IT", {
    dateStyle: "long",
    ...(time ? { timeStyle: "short" as const } : { timeZone: "UTC" }),
  }).format(new Date(date));
}
