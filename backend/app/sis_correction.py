"""Correzione in blocco dei voti SIS salvati oltre il massimo del modulo.

Anteprima, conferma e annullamento. Il valore di partenza resta scritto nella valutazione.
"""
import copy
import hashlib
import json
from datetime import datetime, timezone

from fastapi import HTTPException

from .audit import record
from .database import database
from .evaluation_contract import SIS_ITEM_LIMITS, question_contract
from .transactions import atomic, touch_patient

HISTORY = "correzioni_sis"


def over_limit_changes(evaluation):
    """Voti oltre il massimo: posizione, domanda, dimensione, valore salvato e valore proposto."""
    try:
        aliases, _ = question_contract(evaluation.get("snapshot_scala") or {})
    except (ValueError, TypeError, KeyError, AttributeError):
        aliases = {}
    changes = []
    for index, answer in enumerate(evaluation.get("risposte") or []):
        score = answer.get("punteggio")
        if not isinstance(score, dict):
            continue
        code = answer.get("codice_domanda")
        item = aliases.get(code, code)
        for dimension, maximum in SIS_ITEM_LIMITS.get(item, {}).items():
            value = score.get(dimension)
            if type(value) is int and value > maximum:
                changes.append({"indice": index, "domanda": item, "dimensione": dimension,
                                "prima": value, "dopo": maximum})
    return changes


async def _affected(session=None):
    found = []
    async for evaluation in database.evaluations.find({}, session=session):
        changes = over_limit_changes(evaluation)
        if changes:
            found.append((evaluation, changes))
    found.sort(key=lambda pair: str(pair[0].get("id_valutazione") or pair[0]["_id"]))
    return found


def _token(found):
    """Impronta dell'anteprima: la conferma vale solo per ciò che è stato mostrato."""
    content = [[str(evaluation["_id"]), changes] for evaluation, changes in found]
    return hashlib.sha256(json.dumps(content, sort_keys=True).encode()).hexdigest()


async def preview():
    found = await _affected()
    items = []
    for evaluation, changes in found:
        patient = await database.patients.find_one({"id": evaluation.get("id_paziente")}) or {}
        date = evaluation.get("data_compilazione")
        items.append({
            "id_valutazione": str(evaluation.get("id_valutazione") or evaluation["_id"]),
            "utente": f"{patient.get('nome', '')} {patient.get('cognome', '')}".strip() or "Utente non trovato",
            "data": date.date().isoformat() if isinstance(date, datetime) else None,
            "voti": [{key: change[key] for key in ("domanda", "dimensione", "prima", "dopo")} for change in changes],
        })
    corrected = 0
    async for evaluation in database.evaluations.find({HISTORY: {"$exists": True}}):
        corrected += 1
    return {"valutazioni": items, "totale_voti": sum(len(item["voti"]) for item in items),
            "conferma": _token(found), "annullabili": corrected}


async def apply(token, operator):
    async def correct(session):
        found = await _affected(session)
        if not found:
            raise HTTPException(409, "Non ci sono voti da correggere")
        if _token(found) != token:
            raise HTTPException(409, "I dati sono cambiati: ricaricare l'anteprima")
        when = datetime.now(timezone.utc).isoformat()
        total = 0
        for evaluation, changes in found:
            answers = copy.deepcopy(evaluation["risposte"])
            for change in changes:
                answers[change["indice"]]["punteggio"][change["dimensione"]] = change["dopo"]
            history = list(evaluation.get(HISTORY) or [])
            history += [{**change, "quando": when, "chi": operator} for change in changes]
            await touch_patient(evaluation["id_paziente"], session)
            await database.evaluations.update_one(
                {"_id": evaluation["_id"]}, {"$set": {"risposte": answers, HISTORY: history}}, session=session)
            detail = "; ".join(f"{c['domanda']} {c['dimensione']} {c['prima']}->{c['dopo']}" for c in changes)
            await record("BONIFICA_SIS", operator, detail,
                         str(evaluation.get("id_valutazione") or evaluation["_id"]), session=session)
            total += len(changes)
        return {"valutazioni": len(found), "voti": total}

    return await atomic(correct)


async def undo(operator):
    """Rimette i valori di partenza dove il voto non è stato modificato di nuovo."""
    async def restore(session):
        evaluations = [e async for e in database.evaluations.find({HISTORY: {"$exists": True}}, session=session)]
        if not evaluations:
            raise HTTPException(409, "Non ci sono correzioni da annullare")
        restored = skipped = 0
        for evaluation in evaluations:
            answers = copy.deepcopy(evaluation.get("risposte") or [])
            for change in reversed(evaluation[HISTORY]):
                index = change["indice"]
                score = answers[index].get("punteggio") if index < len(answers) else None
                if isinstance(score, dict) and score.get(change["dimensione"]) == change["dopo"]:
                    score[change["dimensione"]] = change["prima"]
                    restored += 1
                else:
                    skipped += 1
            await touch_patient(evaluation["id_paziente"], session)
            await database.evaluations.update_one(
                {"_id": evaluation["_id"]}, {"$set": {"risposte": answers}, "$unset": {HISTORY: ""}}, session=session)
            await record("ANNULLO_BONIFICA_SIS", operator, "Voti SIS riportati ai valori precedenti",
                         str(evaluation.get("id_valutazione") or evaluation["_id"]), session=session)
        return {"voti_ripristinati": restored, "voti_non_toccati": skipped}

    return await atomic(restore)
