export type AIProvider = "gemini" | "openai" | "openai_compatible";
export type AIProtocol = "chat_completions" | "responses";
export type ReasoningEffort = "low" | "medium" | "high";

export interface SecretFieldStatus {
  configured: boolean;
  hint?: string | null;
}

export interface AIGenerationSettings {
  temperature?: number | null;
  top_p?: number | null;
  top_k?: number | null;
  max_output_tokens?: number | null;
  reasoning_effort?: ReasoningEffort | null;
}

export interface AINetworkSettings {
  timeout_seconds: number;
  max_retries: number;
}

export interface AISettingsResponse {
  schema_version: number;
  active_provider: AIProvider;
  viewer_ai_enabled: boolean;
  system_prompt?: string | null;
  generation: AIGenerationSettings;
  network: AINetworkSettings;
  gemini: {
    model: string;
    api_key: SecretFieldStatus;
  };
  openai: {
    model: string;
    protocol: AIProtocol;
    api_key: SecretFieldStatus;
  };
  openai_compatible: {
    base_url: string;
    model: string;
    protocol: AIProtocol;
    api_key: SecretFieldStatus;
    custom_headers: Record<string, string>;
  };
}

export interface AISettingsPatch {
  active_provider?: AIProvider;
  viewer_ai_enabled?: boolean;
  system_prompt?: string;
  generation?: AIGenerationSettings;
  network?: AINetworkSettings;
  gemini?: {
    model?: string;
    api_key?: string;
    clear_api_key?: boolean;
  };
  openai?: {
    model?: string;
    protocol?: AIProtocol;
    api_key?: string;
    clear_api_key?: boolean;
  };
  openai_compatible?: {
    base_url?: string;
    model?: string;
    protocol?: AIProtocol;
    api_key?: string;
    custom_headers?: Record<string, string>;
    clear_api_key?: boolean;
  };
}

export interface AICapabilities {
  active_provider: AIProvider;
  viewer_ai_enabled: boolean;
  can_analyze: boolean;
  gemini?: { model?: string };
  openai?: { model?: string };
  openai_compatible?: { model?: string };
}

export interface AITestConnectionResponse {
  success: boolean;
  provider: string;
  model: string;
  latency_ms?: number | null;
  message: string;
}

export interface AIDiscoverModelsResponse {
  models: string[];
  count: number;
}

export interface AIAttachment {
  filename?: string;
  extension?: string;
  mime_type?: string;
  data_base64: string;
}

export interface AIAnalyzeRequest {
  id_valutazione?: string;
  id_paziente?: string;
  evaluation_ids?: string[];
  history_report_ids?: string[];
  external_content_confirmed: boolean;
  notes?: string;
  attachment?: AIAttachment;
  mask_terms?: string[];
  keep_terms?: string[];
  preview_hash?: string;
}

export interface AIMaskedItem {
  codice: string;
  tipo: string;
  valore: string;
  occorrenze: number;
  ripristinabile: boolean;
}

export interface AIPreviewResponse {
  preview_hash: string;
  sections: { titolo: string; testo: string }[];
  items: AIMaskedItem[];
  warnings: string[];
}

export interface AIAnalyzeResponse {
  id: string;
  job_id?: string | null;
  status?: string;
  id_paziente?: string | null;
  patient_name?: string | null;
  message?: string;
  report?: string;
  notes?: string;
  evaluations_used?: string[];
  provider?: string | null;
  model?: string | null;
  created_at?: string | null;
}

export interface AIJobDetail {
  id: string;
  job_id: string;
  username: string;
  id_paziente?: string | null;
  patient_name?: string | null;
  status: "pending" | "running" | "completed" | "failed" | string;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  error_message?: string | null;
  analysis_id?: string | null;
  report_preview?: string | null;
  sent_at?: string | null;
  received_at?: string | null;
  expected_seconds?: number | null;
  server_time?: string | null;
}

export interface AiAnalysis {
  id: string;
  id_paziente: string;
  timestamp: string;
  report: string;
  notes?: string | null;
  evaluations_used: string[];
  provenance?: Record<string, unknown> | null;
  execution?: Record<string, unknown> | null;
  review_status: "draft" | "approved" | "legacy_unreviewed" | string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  reviewed_report_hash?: string | null;
  report_hash?: string | null;
}

export interface AINotification {
  id: string;
  username: string;
  type: string;
  title: string;
  message: string;
  job_id?: string | null;
  analysis_id?: string | null;
  id_paziente?: string | null;
  patient_name?: string | null;
  read: boolean;
  created_at: string;
}
