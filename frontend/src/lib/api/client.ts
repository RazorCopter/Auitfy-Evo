import { clearAuthSession, getAuthToken } from "@/lib/auth/session";

export class ApiError extends Error {
  status: number;
  correlationId?: string | null;
  auditStatus?: string | null;
  isMaintenance?: boolean;
  isKeyringUnavailable?: boolean;
  networkError?: boolean;

  constructor(
    message: string,
    options: {
      status: number;
      correlationId?: string | null;
      auditStatus?: string | null;
      isMaintenance?: boolean;
      isKeyringUnavailable?: boolean;
      networkError?: boolean;
    }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options.status;
    this.correlationId = options.correlationId;
    this.auditStatus = options.auditStatus;
    this.isMaintenance = options.isMaintenance;
    this.isKeyringUnavailable = options.isKeyringUnavailable;
    this.networkError = options.networkError;
  }
}

type AuditDegradedListener = (correlationId: string | null) => void;
type UnauthorizedListener = () => void;

const auditListeners = new Set<AuditDegradedListener>();
const termsListeners = new Set<() => void>();

export function onTermsRequired(listener: () => void): () => void {
  termsListeners.add(listener);
  return () => termsListeners.delete(listener);
}

const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onAuditDegraded(listener: AuditDegradedListener): () => void {
  auditListeners.add(listener);
  return () => auditListeners.delete(listener);
}

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

function notifyAuditIfDegraded(res: Response): string | null {
  const auditStatus = res.headers.get("X-Audit-Status");
  const correlationId = res.headers.get("X-Correlation-ID");
  if (auditStatus === "degraded") {
    auditListeners.forEach((fn) => fn(correlationId));
  }
  return auditStatus;
}

export function getApiBaseUrl(): string {
  if (typeof window === "undefined") return "";
  return process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
}

async function parseErrorDetail(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
    if (typeof data?.detail?.message === "string") {
      if (res.status === 403 && data.detail.code === "terms_acknowledgement_required") {
        termsListeners.forEach((listener) => listener());
      }
      return data.detail.message;
    }
    if (Array.isArray(data?.detail)) {
      return data.detail
        .map((item: { msg?: string }) => item.msg ?? JSON.stringify(item))
        .join("; ");
    }
    if (typeof data?.message === "string") return data.message;
  } catch {
    // fallback to statusText
  }
  return res.statusText || `Errore HTTP ${res.status}`;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = init;
  const reqHeaders = new Headers(headers);

  if (auth) {
    const token = getAuthToken();
    if (token) {
      reqHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  if (
    rest.body &&
    !(rest.body instanceof FormData) &&
    !reqHeaders.has("Content-Type")
  ) {
    reqHeaders.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${getApiBaseUrl()}${path}`, {
      ...rest,
      headers: reqHeaders,
    });
  } catch {
    throw new ApiError("Server non raggiungibile. Verifica la connessione.", {
      status: 0,
      networkError: true,
    });
  }

  const auditStatus = notifyAuditIfDegraded(res);
  const correlationId = res.headers.get("X-Correlation-ID");

  if (res.status === 401 && auth) {
    clearAuthSession();
    unauthorizedListeners.forEach((fn) => fn());
  }

  if (!res.ok) {
    const detail = await parseErrorDetail(res);
    const lower = detail.toLowerCase();
    const isMaintenance =
      res.status === 503 &&
      (lower.includes("manutenzione") || lower.includes("backup"));
    const isKeyringUnavailable =
      res.status === 503 &&
      (lower.includes("keyring") || lower.includes("chiavi ia"));

    throw new ApiError(detail, {
      status: res.status,
      correlationId,
      auditStatus,
      isMaintenance,
      isKeyringUnavailable,
    });
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("Content-Type") ?? "";
  if (contentType.includes("application/json")) {
    return (await res.json()) as T;
  }
  return (await res.text()) as unknown as T;
}

export async function apiDownloadBlob(
  path: string,
  init: RequestInit & { auth?: boolean } = {}
): Promise<{ blob: Blob; filename: string | null }> {
  const { auth = true, headers, ...rest } = init;
  const reqHeaders = new Headers(headers);
  if (auth) {
    const token = getAuthToken();
    if (token) {
      reqHeaders.set("Authorization", `Bearer ${token}`);
    }
  }
  if (
    rest.body &&
    !(rest.body instanceof FormData) &&
    !reqHeaders.has("Content-Type")
  ) {
    reqHeaders.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${getApiBaseUrl()}${path}`, {
      ...rest,
      headers: reqHeaders,
    });
  } catch {
    throw new ApiError("Server non raggiungibile durante il download.", {
      status: 0,
      networkError: true,
    });
  }

  notifyAuditIfDegraded(res);
  const correlationId = res.headers.get("X-Correlation-ID");

  if (res.status === 401 && auth) {
    clearAuthSession();
    unauthorizedListeners.forEach((fn) => fn());
  }

  if (!res.ok) {
    const detail = await parseErrorDetail(res);
    throw new ApiError(detail, { status: res.status, correlationId });
  }

  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  const filename = match ? decodeURIComponent(match[1]) : null;
  const blob = await res.blob();
  return { blob, filename };
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  if (typeof window === "undefined") return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
