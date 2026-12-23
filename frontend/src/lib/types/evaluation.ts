export interface SISItemResponse {
  F: number;
  D: number;
  T: number;
}

export type AnswerScore = number | SISItemResponse | Record<string, unknown>;

export interface Answer {
  codice_domanda: string;
  punteggio: AnswerScore;
  nota?: string | null;
}

export interface Evaluation {
  id_valutazione: string;
  id_paziente: string;
  anno: number;
  id_scala: string;
  data_compilazione: string;
  nome_operatore?: string;
  operatore_compilatore?: string | null;
  nome_intervistato?: string | null;
  demographics?: Record<string, unknown> | null;
  snapshot_scala?: Record<string, unknown> | null;
  risposte: Answer[];
}

export interface DomainScore {
  codice: string;
  etichetta: string;
  punteggio_totale: number;
  num_domande: number;
}

export interface AggregatedEvaluation {
  snapshot_scala?: Record<string, unknown> | null;
  id_valutazione: string;
  id_paziente: string;
  id_scala: string;
  anno: number;
  data_compilazione: string;
  nome_operatore: string;
  operatore_compilatore?: string | null;
  nome_intervistato?: string | null;
  demographics?: Record<string, unknown> | null;
  domini: DomainScore[];
  risposte: Answer[];
}

export interface EvaluationUpdateRequest {
  risposte: Answer[];
  nome_operatore?: string | null;
  nome_intervistato?: string | null;
  demographics?: Record<string, unknown> | null;
}

export interface PsychometricDomainResult {
  codice: string;
  etichetta: string;
  punteggio_grezzo?: number | null;
  punteggio_diretto?: number | null;
  punteggio_standard?: number | null;
  percentile?: number | string | null;
  percentile_dominio?: number | string | null;
  punteggio_massimo?: number | null;
  percentuale?: number | null;
  num_domande?: number;
  livello?: string | null;
  fascia?: string | null;
}

export interface SISSezione3Detail {
  alert: boolean;
  count_parziale: number;
  count_estensivo: number;
  totale: number;
  items_segnalati: Record<string, unknown>[];
}

export interface SISSupplementaryResult {
  sezione_2_top4: Record<string, unknown>[];
  alert_medico: boolean;
  alert_comportamentale: boolean;
  dettaglio_medico: SISSezione3Detail;
  dettaglio_comportamentale: SISSezione3Detail;
}

export interface PsychometricAnalysis {
  id_valutazione: string;
  id_scala: string;
  scala_nome?: string | null;
  anno?: number;
  data_compilazione?: string;
  indice_qv?: number | null;
  percentile?: number | string | null;
  fascia_qv?: string | null;
  avviso_punteggi?: string | null;
  totali_pos?: {
    fattori: { nome: string; punteggio: number; minimo: number; massimo: number }[];
    punteggio: number;
    minimo: number;
    massimo: number;
  } | null;
  indice_sis?: number | null;
  somma_punteggi_standard?: number | null;
  classificazione_intensita?: string | null;
  sezione_2_top4?: Record<string, unknown>[];
  alert_medico?: boolean;
  alert_comportamentale?: boolean;
  dettaglio_medico?: SISSezione3Detail | null;
  dettaglio_comportamentale?: SISSezione3Detail | null;
  validation_status?: string | null;
  validation_message?: string | null;
  domini: PsychometricDomainResult[];
  [key: string]: unknown;
}

export interface EvaluationDraftUpsert {
  id_paziente: string;
  id_scala: string;
  scale_kind: "standard" | "sis";
  data_compilazione?: string | null;
  nome_operatore?: string;
  nome_intervistato?: string | null;
  demographics?: Record<string, unknown> | null;
  payload: Record<string, unknown>;
  answered_count: number;
  total_count: number;
}

export interface EvaluationDraft extends EvaluationDraftUpsert {
  id: string;
  operatore_compilatore: string;
  patient_name?: string | null;
  scale_name?: string | null;
  updated_at: string;
}
