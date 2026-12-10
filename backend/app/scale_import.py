from fastapi import HTTPException
import re
import uuid
from .models import Scale, Section, Question, Option
from .database import scales_collection, evaluations_collection
from .evaluation_contract import save_scale


def _normalize_family_name(value: str) -> str:
    s = (value or "").strip().lower()
    for a, b in (
        ("à", "a"), ("á", "a"), ("è", "e"), ("é", "e"),
        ("ì", "i"), ("í", "i"), ("ò", "o"), ("ó", "o"),
        ("ù", "u"), ("ú", "u"),
    ):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "_", s).strip("_")


async def resolve_next_protocol_version(
    scale_id: str,
    nome: str,
    protocol_family: str | None = None,
) -> tuple[str, int, str]:
    """
    Calcola la versione progressiva (v1, v2, ...) di un protocollo importato.
    Se esistono già protocolli attivi o valutazioni storiche (anche di protocolli eliminati)
    con lo stesso ID base o stessa famiglia/nome, incrementa la versione e assegna un ID
    versionato (`<base_id>_v2`) così le valutazioni storiche v1 restano immutabili e separate.
    """
    base_id = re.sub(r"_v\d+$", "", scale_id)
    family = protocol_family or _normalize_family_name(nome) or base_id
    max_version = 0

    active_scales = await scales_collection.find(
        {}, {"id": 1, "nome": 1, "version": 1, "protocol_family": 1}
    ).to_list(length=None)
    for sc in active_scales:
        sc_base = re.sub(r"_v\d+$", "", str(sc.get("id", "")))
        sc_fam = sc.get("protocol_family") or _normalize_family_name(str(sc.get("nome", "")))
        if sc_base == base_id or (family and sc_fam == family):
            v = int(sc.get("version") or 1)
            if v > max_version:
                max_version = v

    hist_evals = await evaluations_collection.find(
        {}, {"id_scala": 1, "snapshot_scala.id": 1, "snapshot_scala.nome": 1, "snapshot_scala.version": 1, "snapshot_scala.protocol_family": 1}
    ).to_list(length=None)
    for ev in hist_evals:
        snap = ev.get("snapshot_scala") or {}
        ev_base = re.sub(r"_v\d+$", "", str(ev.get("id_scala", "")))
        snap_base = re.sub(r"_v\d+$", "", str(snap.get("id", ""))) if isinstance(snap, dict) else ""
        snap_fam = (
            snap.get("protocol_family")
            or _normalize_family_name(str(snap.get("nome", "")))
            if isinstance(snap, dict)
            else ""
        )
        if ev_base == base_id or (snap_base and snap_base == base_id) or (family and snap_fam == family):
            v = int((snap.get("version") if isinstance(snap, dict) else None) or 1)
            if v > max_version:
                max_version = v

    if max_version == 0:
        return base_id, 1, family

    next_version = max_version + 1
    return f"{base_id}_v{next_version}", next_version, family


async def _import_sis_scale(scala_data: dict, scale_id: str, nome: str, descrizione: str, *, actor=None) -> dict:
    """
    Importa una scala SIS con la sua struttura specializzata.

    La scala SIS ha un formato diverso dalle scale standard (POS, San Martín):
    - Usa 'sottoscale' invece di 'domini'
    - Ogni item ha risposta tridimensionale (F, D, T) invece di opzioni multiple
    - Include sezioni supplementari (protezione, medica, comportamentale)
    - Include tabelle di conversione specifiche
    """
    info = scala_data.get("info", {})
    if info:
        scale_id = info.get("id", scale_id)
        nome = info.get("nome", nome)
        descrizione = info.get("sottotitolo", descrizione)

    sezioni: list[Section] = []

    # Sottoscale A-F → sezioni con domande (senza opzioni, dato che la risposta è F/D/T)
    for sottoscala in scala_data.get("sottoscale", []):
        codice = sottoscala.get("codice", "")
        nome_sez = sottoscala.get("nome", codice)
        domande: list[Question] = []
        for d in sottoscala.get("domande", []):
            domande.append(Question(
                id_domanda=d.get("id", f"q_{uuid.uuid4().hex[:8]}"),
                codice=d.get("id"),
                testo_domanda=d.get("testo", ""),
                note=d.get("note"),
                opzioni=[],
            ))
        sezioni.append(Section(
            codice_sezione=codice,
            titolo_sezione=nome_sez,
            descrizione_sezione=None,
            domande=domande,
        ))

    # Sezione 2: Protezione e tutela
    sez2 = scala_data.get("sezione_2_protezione_tutela", {})
    if sez2 and sez2.get("item"):
        domande_sez2: list[Question] = []
        for item in sez2["item"]:
            domande_sez2.append(Question(
                id_domanda=item.get("id", f"q_{uuid.uuid4().hex[:8]}"),
                codice=item.get("id"),
                testo_domanda=item.get("testo", ""),
                opzioni=[],
            ))
        sezioni.append(Section(
            codice_sezione="SEZ2",
            titolo_sezione=sez2.get("titolo", "Scala supplementare di protezione e tutela legale"),
            descrizione_sezione=sez2.get("note"),
            domande=domande_sez2,
        ))

    # Sezione 3 Medica
    sez3m = scala_data.get("sezione_3_medica", {})
    if sez3m and sez3m.get("item"):
        domande_med: list[Question] = []
        for item in sez3m["item"]:
            domande_med.append(Question(
                id_domanda=item.get("id", f"q_{uuid.uuid4().hex[:8]}"),
                codice=item.get("id"),
                testo_domanda=item.get("testo", ""),
                opzioni=[
                    Option(punteggio=0, testo_risposta="Assente"),
                    Option(punteggio=1, testo_risposta="Parziale"),
                    Option(punteggio=2, testo_risposta="Estensivo"),
                ],
            ))
        sezioni.append(Section(
            codice_sezione="SEZ3M",
            titolo_sezione=sez3m.get("titolo", "Bisogni di sostegno non ordinari di tipo medico"),
            descrizione_sezione=sez3m.get("note"),
            domande=domande_med,
        ))

    # Sezione 3 Comportamentale
    sez3c = scala_data.get("sezione_3_comportamentale", {})
    if sez3c and sez3c.get("item"):
        domande_comp: list[Question] = []
        for item in sez3c["item"]:
            domande_comp.append(Question(
                id_domanda=item.get("id", f"q_{uuid.uuid4().hex[:8]}"),
                codice=item.get("id"),
                testo_domanda=item.get("testo", ""),
                opzioni=[
                    Option(punteggio=0, testo_risposta="Assente"),
                    Option(punteggio=1, testo_risposta="Parziale"),
                    Option(punteggio=2, testo_risposta="Estensivo"),
                ],
            ))
        sezioni.append(Section(
            codice_sezione="SEZ3C",
            titolo_sezione=sez3c.get("titolo", "Bisogni di sostegno non ordinari di tipo comportamentale"),
            descrizione_sezione=sez3c.get("note"),
            domande=domande_comp,
        ))

    if not sezioni:
        raise HTTPException(status_code=422, detail="Il JSON SIS non contiene sottoscale o sezioni")

    versioned_id, next_version, family = await resolve_next_protocol_version(
        scale_id, nome, scala_data.get("protocol_family")
    )

    scale = Scale(
        id=versioned_id,
        nome=nome,
        descrizione=descrizione,
        version=next_version,
        protocol_family=family,
        sezioni=sezioni,
    )
    scale_dict = scale.model_dump()

    # Preserva TUTTI i metadati extra del JSON SIS per il motore di calcolo
    extra_metadata = {
        key: value
        for key, value in scala_data.items()
        if key not in {"id", "nome", "descrizione", "version", "protocol_family", "domini", "sezioni", "_id", "write_revision"}
    }
    scale_dict.update(extra_metadata)
    scale_dict["tipo_scala"] = "sis"

    await save_scale(versioned_id, scale_dict, actor=actor, action="IMPORT_SCALA")

    total_questions = sum(len(s.domande) for s in sezioni)
    return {
        "message": f"Scala SIS importata con successo (v{next_version})",
        "id": versioned_id,
        "nome": nome,
        "version": next_version,
        "sezioni": len(sezioni),
        "domande_totali": total_questions,
        "tipo": "SIS (Supports Intensity Scale)",
    }


