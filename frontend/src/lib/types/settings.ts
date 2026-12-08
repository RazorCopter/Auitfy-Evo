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

export interface AppSettingsPayload {
  id?: string;
  viewer_ai_enabled?: boolean;
  scale_validity_months?: Record<string, number>;
  required_scale_types?: string[];
  expiry_warning_days?: number;
  [key: string]: unknown;
}
