export interface AuditLogResponse {
  event_id?: string | null;
  app_version?: string | null;
  correlation_id?: string | null;
  target_version?: string | null;
  id: string;
  timestamp: string;
  azione: string;
  operatore: string;
  target_id?: string | null;
  dettagli?: string | null;
}

export interface AuditLogQueryParams {
  search?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
}

export interface AuditRetentionSettings {
  audit_retention_days: number;
  total_events?: number;
  purged_count?: number;
}

export interface ClearAuditLogsResponse {
  deleted_count: number;
  message: string;
}

export interface AppSettingsPayload {
  id?: string;
  viewer_ai_enabled?: boolean;
  scale_validity_months?: Record<string, number>;
  required_scale_types?: string[];
  expiry_warning_days?: number;
  audit_retention_days?: number;
  [key: string]: unknown;
}
