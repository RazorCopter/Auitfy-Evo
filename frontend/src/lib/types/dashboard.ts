export interface ExpiryPolicy {
  scale_validity_months: Record<string, number>;
  required_scale_types: string[];
  expiry_warning_days: number;
}

export interface DashboardAlertItem {
  id_paziente: string;
  nome_completo?: string;
  nome?: string;
  cognome?: string;
  stato?: string;
  dettaglio?: string;
  scala?: string;
  scadenza?: string | null;
  giorni_rimanenti?: number | null;
  priorita?: number;
  [key: string]: unknown;
}

export interface DashboardTrendPoint {
  mese?: string;
  anno?: number;
  num_mese?: number;
  label?: string;
  valore?: number;
  count?: number;
  dettaglio_scale?: Record<string, number>;
  [key: string]: unknown;
}

export interface DashboardScaleDistribution {
  scala_id: string;
  scala_nome: string;
  count: number;
  percentuale: number;
}

export interface DashboardStats {
  expiry_policy: ExpiryPolicy;
  calculated_at: string;
  coverage_denominator: number;
  utenze_coperte: number;
  utenze_da_completare: number;
  coverage_unit: string;
  totale_utenze: number;
  totale_utenze_attive: number;
  totale_valutazioni_eseguite: number;
  copertura_scale: {
    coperti_percentuale: number;
    coperti_count: number;
    scaduti_count: number;
    pos_mancanti: number;
    san_martin_mancanti: number;
    sis_mancanti: number;
    pos_attivi: number;
    san_martin_attivi: number;
    sis_attivi: number;
  };
  alert_stats: {
    totale_scaduti: number;
    totale_in_scadenza: number;
    totale_mai_valutati: number;
    totale_incompleti: number;
  };
  distribuzione_scale: DashboardScaleDistribution[];
  trend_somministrazioni: DashboardTrendPoint[];
  forecast_somministrazioni: DashboardTrendPoint[];
  ultimi_alert: DashboardAlertItem[];
  demographics: {
    sesso?: Record<string, number>;
    fasce_eta?: Record<string, number>;
    [key: string]: unknown;
  };
  is_truncated?: boolean;
}
