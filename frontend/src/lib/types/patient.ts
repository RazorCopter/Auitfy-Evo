export type SemanticPatientFilter =
  | "scaduti"
  | "in_scadenza"
  | "incompleti"
  | "mai_valutati";

export type PatientStatusFilter = "active" | "archived" | "all";

export interface ScaleValidityInfo {
  stato?: string;
  scadenza?: string | null;
  giorni_rimanenti?: number | null;
  ultima_compilazione?: string | null;
  [key: string]: unknown;
}

export interface Patient {
  id: string;
  nome: string;
  cognome: string;
  altezza?: number | null;
  peso?: number | null;
  data_nascita?: string | null;
  sesso?: string | null;
  note?: string | null;
  foto_url?: string | null;
  operatore_referente?: string | null;
  attivo: boolean;
  ultimo_pos_compilato?: string | null;
  ultimo_san_martin_compilato?: string | null;
  ultimo_sis_compilato?: string | null;
  ultimo_ogva_compilato?: string | null;
  ultimo_sabs_compilato?: string | null;
  ultimo_oso_compilato?: string | null;
  ultima_analisi_ia?: string | null;
  stato_valutazioni?: string | null;
  stato_scale?: Record<string, ScaleValidityInfo>;
  scadenze_calcolate_al?: string | null;
}

export interface PaginatedPatients {
  items: Patient[];
  total: number;
  page: number;
  page_size: number;
}

export interface PatientUpsertRequest {
  id?: string;
  nome: string;
  cognome: string;
  altezza?: number | null;
  peso?: number | null;
  data_nascita?: string | null;
  sesso?: string | null;
  note?: string | null;
  foto_url?: string | null;
  operatore_referente?: string | null;
  attivo?: boolean;
}
