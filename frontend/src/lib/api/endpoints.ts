import {
  apiDownloadBlob,
  apiRequest,
  triggerBrowserDownload,
} from "@/lib/api/client";
import type {
  AIAnalyzeRequest,
  AIAnalyzeResponse,
  AIPreviewResponse,
  AICapabilities,
  AIDiscoverModelsResponse,
  AIJobDetail,
  AINotification,
  AISettingsPatch,
  AISettingsResponse,
  AITestConnectionResponse,
  AggregatedEvaluation,
  AiAnalysis,
  AppSettingsPayload,
  AuditLogQueryParams,
  AuditLogResponse,
  AuditRetentionSettings,
  ChangePasswordRequest,
  ClearAuditLogsResponse,
  DashboardStats,
  Evaluation,
  EvaluationDraft,
  EvaluationDraftUpsert,
  EvaluationUpdateRequest,
  ExpiryPolicy,
  LicenseServerInfo,
  LicenseStatus,
  LoginRequest,
  LoginResponse,
  OperatorSummary,
  PaginatedPatients,
  Patient,
  PatientStatusFilter,
  PatientUpsertRequest,
  PsychometricAnalysis,
  ResetUserPasswordResponse,
  Scale,
  SemanticPatientFilter,
  UserCreateRequest,
  UserResponse,
  UserUpdateRequest,
} from "@/lib/types";

export interface SisCorrectionPreview {
  valutazioni: {
    id_valutazione: string;
    utente: string;
    data: string | null;
    voti: { domanda: string; dimensione: "F" | "D" | "T"; prima: number; dopo: number }[];
  }[];
  totale_voti: number;
  conferma: string;
  annullabili: number;
}

export const autifyApi = {
  // --- HEALTH ---
  health: async () => {
    const result = await apiRequest<{ status: string }>("/api/health/ready", { auth: false, cache: "no-store" });
    if (result?.status !== "ready") throw new Error("Risposta di readiness non valida");
  },

  // --- AUTH & USERS ---
  login: (payload: LoginRequest) =>
    apiRequest<LoginResponse>("/api/admin/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      auth: false,
    }),

  refreshSession: () =>
    apiRequest<LoginResponse>("/api/admin/auth/refresh", {
      method: "POST",
    }),

  changeOwnPassword: (payload: ChangePasswordRequest) =>
    apiRequest<{ message?: string }>("/api/admin/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getOperators: () => apiRequest<OperatorSummary[]>("/api/admin/operators"),

  getUsers: () => apiRequest<UserResponse[]>("/api/admin/users"),

  createUser: (payload: UserCreateRequest) =>
    apiRequest<UserResponse>("/api/admin/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateUser: (username: string, payload: UserUpdateRequest) =>
    apiRequest<UserResponse>(`/api/admin/users/${encodeURIComponent(username)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteUser: (username: string) =>
    apiRequest<void>(`/api/admin/users/${encodeURIComponent(username)}`, {
      method: "DELETE",
    }),

  resetUserPassword: (username: string) =>
    apiRequest<ResetUserPasswordResponse>(
      `/api/admin/users/${encodeURIComponent(username)}/reset-password`,
      { method: "POST" }
    ),

  // --- LICENSE ---
  getLicenseStatus: (forceRemote = false) =>
    apiRequest<LicenseStatus>(
      `/api/admin/license/status${forceRemote ? "?force_remote=true" : ""}`
    ),

  getLicenseServerInfo: () =>
    apiRequest<LicenseServerInfo>("/api/admin/license/server-info"),

  activateLicense: (code: string) =>
    apiRequest<LicenseStatus>("/api/admin/license/activate", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  deactivateLicense: () =>
    apiRequest<LicenseStatus>("/api/admin/license/deactivate", {
      method: "POST",
    }),

  // --- DASHBOARD ---
  getDashboardStats: () =>
    apiRequest<DashboardStats>("/api/admin/dashboard-stats"),

  invalidateDashboardCache: () =>
    apiRequest<void>("/api/admin/dashboard-stats/cache", {
      method: "DELETE",
    }),

  // --- PATIENTS (UTENZA) ---
  getPatients: (params?: {
    page?: number;
    page_size?: number;
    search?: string;
    status?: PatientStatusFilter;
    filter?: SemanticPatientFilter | null;
    operator?: string | null;
  }) => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set("page", String(params.page));
    if (params?.page_size) qs.set("page_size", String(params.page_size));
    if (params?.search) qs.set("search", params.search);
    if (params?.status) qs.set("status", params.status);
    if (params?.filter) qs.set("filter", params.filter);
    if (params?.operator) qs.set("operator", params.operator);
    const query = qs.toString();
    return apiRequest<PaginatedPatients>(
      `/api/admin/patients${query ? `?${query}` : ""}`
    );
  },

  createPatient: (payload: PatientUpsertRequest) =>
    apiRequest<Patient>("/api/admin/patients", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updatePatient: (id: string, payload: PatientUpsertRequest) =>
    apiRequest<Patient>(`/api/admin/patients/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deletePatient: (id: string) =>
    apiRequest<void>(`/api/admin/patients/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  exportPatientsCsv: async () => {
    const { blob, filename } = await apiDownloadBlob(
      "/api/admin/export-patients-csv"
    );
    triggerBrowserDownload(blob, filename ?? "autify_utenti.csv");
  },

  // --- SCALES (PROTOCOLLI) ---
  getScales: () => apiRequest<Scale[]>("/api/admin/scales"),

  getClientScales: () => apiRequest<Scale[]>("/api/client/scales"),

  getClientScale: (scaleId: string) =>
    apiRequest<Scale>(`/api/client/scales/${encodeURIComponent(scaleId)}`),

  importScale: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiRequest<{
      message?: string;
      id: string;
      nome: string;
      version?: number;
    }>("/api/admin/import-scale", {
      method: "POST",
      body: fd,
    });
  },

  exportScale: async (scaleId: string, fallbackName?: string) => {
    const { blob, filename } = await apiDownloadBlob(
      `/api/admin/scales/${encodeURIComponent(scaleId)}/export`
    );
    triggerBrowserDownload(
      blob,
      filename ?? fallbackName ?? `${scaleId}.json`
    );
  },

  updateScale: (scale: Scale) =>
    apiRequest<Scale>(`/api/admin/scales/${encodeURIComponent(scale.id)}`, {
      method: "PUT",
      body: JSON.stringify(scale),
    }),

  deleteScale: (id: string) =>
    apiRequest<void>(`/api/admin/scales/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  // --- EVALUATIONS ---
  submitEvaluation: (payload: Omit<Evaluation, "id_valutazione" | "data_compilazione"> & Partial<Evaluation>) =>
    apiRequest<Evaluation>("/api/client/evaluations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getPatientEvaluations: (patientId: string) =>
    apiRequest<Evaluation[]>(
      `/api/admin/evaluations/${encodeURIComponent(patientId)}`
    ),

  getHistoricalScales: (patientId: string) =>
    apiRequest<Scale[]>(
      `/api/admin/patients/${encodeURIComponent(patientId)}/evaluation-scales`
    ),

  getAggregatedEvaluationHistory: (patientId: string, scaleId: string) =>
    apiRequest<AggregatedEvaluation[]>(
      `/api/admin/evaluations/${encodeURIComponent(patientId)}/${encodeURIComponent(scaleId)}`
    ),

  getEvaluationAnalysis: (evaluationId: string) =>
    apiRequest<PsychometricAnalysis>(
      `/api/admin/evaluations/${encodeURIComponent(evaluationId)}/analysis`
    ),

  updateEvaluation: (evaluationId: string, payload: EvaluationUpdateRequest) =>
    apiRequest<Evaluation>(
      `/api/admin/evaluations/${encodeURIComponent(evaluationId)}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    ),

  deleteEvaluation: (evaluationId: string) =>
    apiRequest<void>(
      `/api/admin/evaluations/${encodeURIComponent(evaluationId)}`,
      {
        method: "DELETE",
      }
    ),

  downloadEvaluationPdf: async (evaluationId: string, fallbackName?: string) => {
    const { blob, filename } = await apiDownloadBlob(
      `/api/admin/evaluations/${encodeURIComponent(evaluationId)}/pdf`
    );
    triggerBrowserDownload(
      blob,
      filename ?? fallbackName ?? `valutazione_${evaluationId}.pdf`
    );
  },

  // --- EVALUATION DRAFTS ---
  getEvaluationDrafts: (params?: { id_paziente?: string; id_scala?: string }) => {
    const qs = new URLSearchParams();
    if (params?.id_paziente) qs.set("id_paziente", params.id_paziente);
    if (params?.id_scala) qs.set("id_scala", params.id_scala);
    const q = qs.toString();
    return apiRequest<EvaluationDraft[]>(
      `/api/client/evaluation-drafts${q ? `?${q}` : ""}`
    );
  },

  saveEvaluationDraft: (payload: EvaluationDraftUpsert) =>
    apiRequest<EvaluationDraft>("/api/client/evaluation-drafts", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteEvaluationDraft: (draftId: string) =>
    apiRequest<void>(
      `/api/client/evaluation-drafts/${encodeURIComponent(draftId)}`,
      { method: "DELETE" }
    ),

  // --- AI ANALYSES, JOBS & NOTIFICATIONS ---
  getAiCapabilities: () =>
    apiRequest<AICapabilities>("/api/admin/ai/capabilities"),

  getAiSettings: () =>
    apiRequest<AISettingsResponse>("/api/admin/settings/ai"),

  patchAiSettings: (payload: AISettingsPatch) =>
    apiRequest<AISettingsResponse>("/api/admin/settings/ai", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  testAiConnection: (payload: Record<string, unknown>) =>
    apiRequest<AITestConnectionResponse>("/api/admin/ai/test-connection", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  discoverOpenAICompatibleModels: (payload: Record<string, unknown>) =>
    apiRequest<AIDiscoverModelsResponse>(
      "/api/admin/ai/openai-compatible/models",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  rewrapAiSecrets: () =>
    apiRequest<{ status?: string; rewrapped?: number }>(
      "/api/admin/settings/ai/rewrap-secrets",
      {
        method: "POST",
      }
    ),

  previewAiText: (payload: AIAnalyzeRequest) =>
    apiRequest<AIPreviewResponse>("/api/admin/ai/preview", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  analyzeWithAi: (payload: AIAnalyzeRequest) =>
    apiRequest<AIAnalyzeResponse>("/api/admin/ai/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAiJobs: () => apiRequest<AIJobDetail[]>("/api/admin/ai/jobs"),

  getAiJob: (jobId: string) =>
    apiRequest<AIJobDetail>(`/api/admin/ai/jobs/${encodeURIComponent(jobId)}`),

  getPatientAiAnalyses: (patientId: string) =>
    apiRequest<AiAnalysis[]>(
      `/api/admin/patients/${encodeURIComponent(patientId)}/ai-analyses`
    ),

  approveAiAnalysis: (analysisId: string, reportHash?: string | null) =>
    apiRequest<AiAnalysis>(
      `/api/admin/patients/ai-analyses/${encodeURIComponent(analysisId)}/approve`,
      {
        method: "POST",
        body: JSON.stringify(reportHash ? { report_hash: reportHash } : {}),
      }
    ),

  updateAiAnalysis: (analysisId: string, notes: string) =>
    apiRequest<AiAnalysis>(
      `/api/admin/patients/ai-analyses/${encodeURIComponent(analysisId)}`,
      {
        method: "PUT",
        body: JSON.stringify({ notes }),
      }
    ),

  deleteAiAnalysis: (analysisId: string) =>
    apiRequest<void>(
      `/api/admin/patients/ai-analyses/${encodeURIComponent(analysisId)}`,
      {
        method: "DELETE",
      }
    ),

  downloadAiAnalysisPdf: async (analysisId: string, fallbackName?: string) => {
    const { blob, filename } = await apiDownloadBlob(
      `/api/admin/patients/ai-analyses/${encodeURIComponent(analysisId)}/pdf`
    );
    triggerBrowserDownload(
      blob,
      filename ?? fallbackName ?? `relazione_educativa_${analysisId}.pdf`
    );
  },

  getNotifications: () =>
    apiRequest<AINotification[]>("/api/admin/notifications"),

  getUnreadNotificationCount: () =>
    apiRequest<{ unread_count: number }>("/api/admin/notifications/unread-count"),

  markNotificationRead: (notificationId: string) =>
    apiRequest<AINotification>(
      `/api/admin/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: "POST" }
    ),

  markAllNotificationsRead: () =>
    apiRequest<void>("/api/admin/notifications/read-all", {
      method: "POST",
    }),

  // --- SETTINGS, EXPIRY POLICY, BACKUP & AUDIT ---
  getSettings: () => apiRequest<AppSettingsPayload>("/api/admin/settings"),

  saveSettings: (payload: AppSettingsPayload) =>
    apiRequest<AppSettingsPayload>("/api/admin/settings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getExpiryPolicy: () => apiRequest<ExpiryPolicy>("/api/admin/expiry-policy"),

  saveExpiryPolicy: (payload: ExpiryPolicy) =>
    apiRequest<ExpiryPolicy>("/api/admin/expiry-policy", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  exportDatabase: async (filenameOverride?: string) => {
    const { blob, filename } = await apiDownloadBlob("/api/admin/export-db");
    triggerBrowserDownload(
      blob,
      filenameOverride ?? filename ?? "autify_backup.enc"
    );
  },

  importDatabase: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiRequest<{ status?: string; message?: string }>(
      "/api/admin/import-db",
      {
        method: "POST",
        body: fd,
      }
    );
  },

  getAuditLogs: (params?: AuditLogQueryParams) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.date_from) qs.set("date_from", params.date_from);
    if (params?.date_to) qs.set("date_to", params.date_to);
    if (params?.limit) qs.set("limit", String(params.limit));
    const q = qs.toString();
    return apiRequest<AuditLogResponse[]>(
      `/api/admin/audit-logs${q ? `?${q}` : ""}`
    );
  },

  exportAuditLogsExcel: async (params?: AuditLogQueryParams) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.date_from) qs.set("date_from", params.date_from);
    if (params?.date_to) qs.set("date_to", params.date_to);
    const q = qs.toString();
    const { blob, filename } = await apiDownloadBlob(
      `/api/admin/audit-logs/export${q ? `?${q}` : ""}`
    );
    triggerBrowserDownload(
      blob,
      filename ?? "autify_registro_eventi.xlsx"
    );
  },

  getAuditRetention: () =>
    apiRequest<AuditRetentionSettings>("/api/admin/settings/audit-retention"),

  saveAuditRetention: (audit_retention_days: number) =>
    apiRequest<AuditRetentionSettings>("/api/admin/settings/audit-retention", {
      method: "PUT",
      body: JSON.stringify({ audit_retention_days }),
    }),

  clearAuditLogs: () =>
    apiRequest<ClearAuditLogsResponse>("/api/admin/audit-logs", {
      method: "DELETE",
    }),
  // Voti SIS oltre il massimo del modulo
  getSisCorrections: () => apiRequest<SisCorrectionPreview>("/api/admin/sis-correzioni"),
  applySisCorrections: (conferma: string) =>
    apiRequest<{ valutazioni: number; voti: number }>("/api/admin/sis-correzioni", {
      method: "POST",
      body: JSON.stringify({ conferma }),
    }),
  undoSisCorrections: () =>
    apiRequest<{ voti_ripristinati: number; voti_non_toccati: number }>(
      "/api/admin/sis-correzioni/annulla",
      { method: "POST" }
    ),
};
