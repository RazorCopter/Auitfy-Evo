export interface ScaleOption {
  testo_risposta: string;
  punteggio: number;
  descrizione?: string | null;
}

export interface ScaleQuestion {
  id_domanda: string;
  codice?: string | null;
  testo_domanda: string;
  note?: string | null;
  tipo: "likert" | "composito" | string;
  sottodomande?: Record<string, unknown>[] | null;
  opzioni: ScaleOption[];
}

export interface ScaleSection {
  codice_sezione?: string | null;
  titolo_sezione: string;
  descrizione_sezione?: string | null;
  domande: ScaleQuestion[];
}

export interface Scale {
  id: string;
  nome: string;
  descrizione: string;
  version?: number;
  protocol_family?: string | null;
  sezioni: ScaleSection[];
}
