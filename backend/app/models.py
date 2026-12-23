from pydantic import BaseModel, Field, field_validator, StrictInt
from typing import Any, List, Optional, Union
from datetime import datetime, timezone
import uuid

# --- MODELLI UTENZE (Auth & RBAC) ---

# educatore: compila le valutazioni; viewer: sola lettura.
ROLES = ("admin", "educatore", "viewer")
ROLE_PATTERN = f"^({'|'.join(ROLES)})$"

class UserCreate(BaseModel):
    """Payload per la creazione di un nuovo operatore."""
    username: str = Field(..., min_length=3, max_length=50, description="Nome utente (min 3 caratteri, nessuno spazio)")
    password: str = Field(..., min_length=12, max_length=128)
    confirm_password: str
    role: str = Field(default="viewer", pattern=ROLE_PATTERN)
    ai_enabled: bool = False
    must_change_password: bool = True

    @field_validator("username")
    @classmethod
    def username_no_spaces(cls, v: str) -> str:
        if " " in v:
            raise ValueError("Lo username non può contenere spazi")
        return v.lower()

    @field_validator("password")
    @classmethod
    def password_max_72_bytes(cls, v: str) -> str:
        if not v.strip() or len(v.encode("utf-8")) > 72:
            raise ValueError("La password non può superare 72 byte (limite bcrypt)")
        return v

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info) -> str:
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("Le password non coincidono")
        return v


class UserUpdate(BaseModel):
    """Payload per la modifica di un operatore esistente."""
    password: Optional[str] = Field(None, min_length=12, max_length=128)
    confirm_password: Optional[str] = None
    role: Optional[str] = Field(None, pattern=ROLE_PATTERN)
    ai_enabled: Optional[bool] = None

    @field_validator("password")
    @classmethod
    def password_max_72_bytes(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and (not v.strip() or len(v.encode("utf-8")) > 72):
            raise ValueError("La password non può superare 72 byte (limite bcrypt)")
        return v

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: Optional[str], info) -> Optional[str]:
        if v is not None and "password" in info.data and info.data["password"] is not None:
            if v != info.data["password"]:
                raise ValueError("Le password non coincidono")
        return v


class UserResponse(BaseModel):
    """Risposta pubblica — non espone mai hashed_password."""
    username: str
    role: str
    ai_enabled: bool
    is_default: bool
    token_version: int = 1
    created_at: datetime
    updated_at: datetime

# --- MODELLI ANAGRAFICA (User Models) ---

class Patient(BaseModel):
    id: str = Field(default_factory=lambda: f"pat_{uuid.uuid4().hex[:8]}")
    nome: str
    cognome: str
    altezza: Optional[int] = None
    peso: Optional[float] = None
    data_nascita: Optional[str] = None
    sesso: Optional[str] = None
    note: Optional[str] = None
    foto_url: Optional[str] = Field(default=None, max_length=500000)
    operatore_referente: Optional[str] = Field(default=None, max_length=100)
    attivo: bool = True
    ultimo_pos_compilato: Optional[str] = None
    ultimo_san_martin_compilato: Optional[str] = None
    ultimo_sis_compilato: Optional[str] = None
    ultimo_ogva_compilato: Optional[str] = None
    ultimo_sabs_compilato: Optional[str] = None
    ultimo_oso_compilato: Optional[str] = None
    ultima_analisi_ia: Optional[str] = None
    stato_valutazioni: Optional[str] = None
    stato_scale: dict = Field(default_factory=dict)
    scadenze_calcolate_al: Optional[str] = None


class PaginatedPatients(BaseModel):
    items: List[Patient]
    total: int
    page: int
    page_size: int

# --- MODELLI SETTINGS (Config Models) ---

class AppSettings(BaseModel):
    id: str = "global_settings"
    gemini_api_key: Optional[str] = None
    gemini_model: Optional[str] = "gemini-2.5-pro"
    chatgpt_api_key: Optional[str] = None
    chatgpt_model: Optional[str] = "gpt-4o"
    ai_provider: str = Field(default="gemini", description="Provider AI attivo: 'gemini', 'openai' o 'openai_compatible'")
    gemini_prompt: Optional[str] = None
    viewer_ai_enabled: Optional[bool] = False
    scale_validity_months: dict = Field(default_factory=lambda: {"pos": 12, "san_martin": 12, "sis": 36, "ogva": 12, "sabs": 12, "oso": 12})
    required_scale_types: List[str] = Field(default_factory=lambda: ["pos", "san_martin", "sis"])
    expiry_warning_days: int = Field(default=30, ge=0, le=365)

    @field_validator("scale_validity_months")
    @classmethod
    def validate_expiry_months(cls, value):
        from .expiry import policy_from
        try:
            return policy_from({"scale_validity_months": value})["scale_validity_months"]
        except Exception as exc:
            raise ValueError("Mesi di validita non validi") from exc

    @field_validator("required_scale_types")
    @classmethod
    def validate_required_scales(cls, value):
        from .expiry import KINDS
        if not value or len(set(value)) != len(value) or any(k not in KINDS for k in value):
            raise ValueError("Scale richieste non valide")
        return value

    ai: Optional[dict] = None

    def to_ai_stored(self) -> Any:
        from .ai.models import AISettingsStored, DEFAULT_SYSTEM_PROMPT
        from .ai.crypto import encrypt_secret

        if self.ai and isinstance(self.ai, dict):
            try:
                return AISettingsStored.model_validate(self.ai)
            except Exception:
                pass

        # Fallback dai campi legacy
        provider = "openai" if self.ai_provider == "chatgpt" else (self.ai_provider or "gemini")
        if provider not in ("gemini", "openai", "openai_compatible"):
            provider = "gemini"

        stored = AISettingsStored(
            schema_version=2,
            active_provider=provider,
            viewer_ai_enabled=bool(self.viewer_ai_enabled),
            system_prompt=self.gemini_prompt or DEFAULT_SYSTEM_PROMPT,
        )
        if self.gemini_model:
            stored.gemini.model = self.gemini_model
        if self.gemini_api_key and self.gemini_api_key != "***-HIDDEN":
            stored.gemini.api_key_encrypted = encrypt_secret(self.gemini_api_key)

        if self.chatgpt_model:
            stored.openai.model = self.chatgpt_model
        if self.chatgpt_api_key and self.chatgpt_api_key != "***-HIDDEN":
            stored.openai.api_key_encrypted = encrypt_secret(self.chatgpt_api_key)

        return stored


# --- MODELLI SCALA (Scale Models) ---

class Option(BaseModel):
    testo_risposta: str
    punteggio: int
    descrizione: Optional[str] = None   # Testo descrittivo esteso

class Question(BaseModel):
    id_domanda: str
    codice: Optional[str] = None
    testo_domanda: str
    note: Optional[str] = None           # Avvertenze / contesto educativo
    tipo: str = Field("likert", description="Tipologia domanda: 'likert' o 'composito'")
    sottodomande: Optional[List[dict]] = None
    opzioni: List[Option] = []

class Section(BaseModel):
    codice_sezione: Optional[str] = None # es. "SP"
    titolo_sezione: str
    descrizione_sezione: Optional[str] = None
    domande: List[Question]

class Scale(BaseModel):
    id: str
    nome: str
    descrizione: str
    version: int = 1
    protocol_family: Optional[str] = None
    sezioni: List[Section]


# --- MODELLI RISPOSTA (flessibile per POS/SanMartín e SIS) ---

class SISItemResponse(BaseModel):
    """Risposta tridimensionale per un item SIS (sottoscale A-F e sezione 2)."""
    F: int = Field(..., ge=0, le=4, description="Frequenza (0-4)")
    D: int = Field(..., ge=0, le=4, description="Durata quotidiana (0-4)")
    T: int = Field(..., ge=0, le=4, description="Tipo di sostegno (0-4)")

class Answer(BaseModel):
    """
    Modello di risposta flessibile.

    - Per POS / San Martín: punteggio è un int (es. 3)
    - Per SIS (sottoscale A-F e sezione 2): punteggio è un dict {"F": 2, "D": 3, "T": 1}
    - Per SIS (sezione 3 medica/comportamentale): punteggio è un int (0, 1 o 2)
    """
    codice_domanda: str
    punteggio: Union[StrictInt, dict]
    nota: Optional[str] = None

class Evaluation(BaseModel):
    id_valutazione: str = Field(default_factory=lambda: str(uuid.uuid4()))
    id_paziente: str
    anno: int
    id_scala: str
    data_compilazione: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    @field_validator("data_compilazione")
    @classmethod
    def normalize_completion_date(cls, value):
        return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)

    nome_operatore: Optional[str] = ""
    operatore_compilatore: Optional[str] = None
    nome_intervistato: Optional[str] = None
    demographics: Optional[dict] = None
    snapshot_scala: Optional[dict] = None
    risposte: List[Answer]

# --- MODELLI AGGREGAZIONE E PDF ---

DOMINI_POS = {
    "SP": "Sviluppo Personale",
    "AD": "Autodeterminazione",
    "RI": "Relazioni Interpersonali",
    "IS": "Inclusione Sociale",
    "D":  "Diritti",
    "BE": "Benessere Emozionale",
    "BF": "Benessere Fisico",
    "BM": "Benessere Materiale",
}

class DomainScore(BaseModel):
    codice: str
    etichetta: str
    punteggio_totale: int
    num_domande: int

class AggregatedEvaluation(BaseModel):
    snapshot_scala: Optional[dict] = None
    id_valutazione: str
    id_paziente: str
    id_scala: str
    anno: int
    data_compilazione: datetime
    nome_operatore: str
    operatore_compilatore: Optional[str] = None
    nome_intervistato: Optional[str] = None
    demographics: Optional[dict] = None
    domini: List[DomainScore]
    risposte: List[Answer]

class EvaluationUpdateRequest(BaseModel):
    risposte: List[Answer]
    nome_operatore: Optional[str] = None
    nome_intervistato: Optional[str] = None
    demographics: Optional[dict] = None

# --- MODELLI STORICO ANALISI IA (AI History Models) ---

class AiAnalysis(BaseModel):
    id: str = Field(default_factory=lambda: f"an_{uuid.uuid4().hex[:8]}")
    id_paziente: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    report: str
    notes: Optional[str] = None
    evaluations_used: List[str] = []
    provenance: Optional[dict] = None
    execution: Optional[dict] = None
    review_status: str = "legacy_unreviewed"
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    reviewed_report_hash: Optional[str] = None
    report_hash: Optional[str] = None

class AiAnalysisCreate(BaseModel):
    report: str
    notes: Optional[str] = None
    evaluations_used: List[str] = []

class AiAnalysisUpdate(BaseModel):
    notes: Optional[str] = None

class AiAnalysisRequest(BaseModel):
    id_valutazione: str

class AiPdfRequest(BaseModel):
    patient: dict
    report: str = Field(max_length=1_000_000)

# --- MODELLI AUDIT LOG (Tracciabilità) ---

class AuditLogCreate(BaseModel):
    azione: str
    operatore: str
    target_id: Optional[str] = None
    dettagli: Optional[str] = None

class AuditLogResponse(BaseModel):
    event_id: Optional[str] = None
    app_version: Optional[str] = None
    correlation_id: Optional[str] = None
    target_version: Optional[str] = None
    id: str = Field(alias="_id", default="")
    timestamp: datetime
    azione: str
    operatore: str
    target_id: Optional[str] = None
    dettagli: Optional[str] = None
    
    model_config = {
        "populate_by_name": True
    }

# --- MODELLI OUTPUT SIS ---

class SISDomainResult(BaseModel):
    """Risultato calcolato per un singolo dominio SIS (A-F)."""
    codice: str
    etichetta: str
    punteggio_grezzo: int
    punteggio_standard: Optional[int] = None
    percentile: Optional[int] = None
    num_domande: int = 0

class SISSezione3Detail(BaseModel):
    """Dettaglio alert per sezione 3 (medica o comportamentale)."""
    alert: bool = False
    count_parziale: int = 0
    count_estensivo: int = 0
    totale: int = 0
    items_segnalati: List[dict] = []

class SISSupplementaryResult(BaseModel):
    """Risultati delle sezioni supplementari SIS."""
    sezione_2_top4: List[dict] = []
    alert_medico: bool = False
    alert_comportamentale: bool = False
    dettaglio_medico: SISSezione3Detail = SISSezione3Detail()
    dettaglio_comportamentale: SISSezione3Detail = SISSezione3Detail()


# --- MODELLI BOZZE VALUTAZIONE ---

class EvaluationDraftUpsert(BaseModel):
    """Payload per il salvataggio incrementale di una bozza di valutazione."""
    id_paziente: str
    id_scala: str
    scale_kind: str = Field(default="standard", pattern="^(standard|sis)$")
    data_compilazione: Optional[str] = None
    nome_operatore: Optional[str] = ""
    nome_intervistato: Optional[str] = None
    demographics: Optional[dict] = None
    payload: dict = Field(default_factory=dict)
    answered_count: int = Field(default=0, ge=0)
    total_count: int = Field(default=0, ge=0)


class EvaluationDraftResponse(EvaluationDraftUpsert):
    """Bozza di valutazione arricchita per l'interfaccia."""
    id: str
    operatore_compilatore: str
    patient_name: Optional[str] = None
    scale_name: Optional[str] = None
    updated_at: datetime
