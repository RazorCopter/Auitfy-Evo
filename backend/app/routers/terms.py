import csv
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field

from ..auth import verify_auth
from ..database import database
from ..models import ROLES
from ..terms_service import ORDER, acknowledge, applicable, log_required, operator_status, validate_publication

router = APIRouter(prefix="/terms", tags=["Termini e Condizioni"])


class Confirmation(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    document_id: str = Field(max_length=64)
    version: str = Field(pattern=r"^[0-9]{1,6}(\.[0-9]{1,6}){1,2}$")
    sha256: str = Field(pattern=r"^sha256:[a-f0-9]{64}$")
    acknowledged: bool


async def admin(auth: dict = Depends(verify_auth)):
    if auth["role"] != "admin":
        raise HTTPException(403, "Funzione riservata agli amministratori.")
    return auth


@router.get("/current")
async def current(auth: dict = Depends(verify_auth)):
    result, doc = await operator_status(auth["account_id"], include_document=True)
    if result["required"]:
        await log_required(auth["account_id"], auth["username"], doc)
    return result


@router.post("/acknowledge")
async def confirm(payload: Confirmation, auth: dict = Depends(verify_auth)):
    if not payload.acknowledged:
        raise HTTPException(422, "La presa visione deve essere confermata esplicitamente.")
    return await acknowledge(auth, payload.document_id, payload.version, payload.sha256)


@router.get("/history")
async def history(auth: dict = Depends(admin)):
    return await database.terms_documents.find({}, {"_id": False, "markdown": False}).sort(ORDER).to_list(None)


@router.get("/history/{version}")
async def historical_document(version: str, auth: dict = Depends(admin)):
    doc = await database.terms_documents.find_one({"version": version}, {"_id": False})
    if not doc:
        raise HTTPException(404, "Versione dei termini non trovata.")
    if not validate_publication(doc):
        raise HTTPException(503, "Integrità del documento non verificata.")
    return doc


async def registry():
    current = await applicable()
    if not current or not validate_publication(current):
        raise HTTPException(503, "Termini ufficiali non disponibili.")
    rows = []
    operators = {str(user["_id"]): user async for user in database.users.find(
        {"role": {"$in": list(ROLES)}}, {"username": True, "role": True})}
    records = await database.terms_acknowledgements.find({}, {"_id": False}).sort(
        [("acknowledged_at", -1), ("_id", -1)]).to_list(None)
    latest = {}
    confirmed = {}
    for entry in records:
        latest.setdefault(entry["user_id"], entry)
        if entry["document_id"] == current["id"] and entry["terms_document_hash"] == current["sha256"]:
            confirmed[entry["user_id"]] = entry
    for user_id, user in operators.items():
        entry = confirmed.get(user_id) or latest.get(user_id)
        rows.append({
            "username": user["username"], "role": user["role"],
            "terms_version": entry["terms_version"] if entry else None,
            "acknowledged_at": entry["acknowledged_at"] if entry else None,
            "current_confirmed": user_id in confirmed,
        })
    rows.sort(key=lambda row: row["username"])
    count = len(operators.keys() & confirmed.keys())
    return {
        "version": current["version"], "published_at": current["published_at"],
        "active_operators": len(operators), "acknowledged": count, "pending": len(operators) - count,
        "coverage": round(100 * count / len(operators), 1) if operators else 0,
        "operators": rows,
    }, operators, records


@router.get("/registry")
async def get_registry(auth: dict = Depends(admin)):
    result, _, _ = await registry()
    return result


def csv_cell(text):
    if isinstance(text, str) and text.lstrip().startswith(("=", "+", "-", "@", "\t", "\r", "\n")):
        return "'" + text
    return text


@router.get("/registry.csv")
async def export_registry(auth: dict = Depends(admin)):
    _, operators, records = await registry()
    stream = io.StringIO(newline="")
    writer = csv.writer(stream)
    writer.writerow(["Operatore", "Ruolo", "ID operatore", "Documento", "Versione", "SHA-256", "Data UTC"])
    for entry in records:
        user = operators.get(entry["user_id"], {})
        writer.writerow([csv_cell(user.get("username")), user.get("role"), csv_cell(entry["user_id"]),
                         entry["document_id"], entry["terms_version"], entry["terms_document_hash"],
                         entry["acknowledged_at"].isoformat()])
    return Response("\ufeff" + stream.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": 'attachment; filename="autify-registro-termini.csv"'})
