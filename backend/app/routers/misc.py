import logging
from fastapi import APIRouter, HTTPException, status, UploadFile, File, Header, Depends, Request, Query
from slowapi import Limiter
from slowapi.util import get_remote_address
from fastapi.responses import StreamingResponse

_limiter = Limiter(key_func=get_remote_address)
_logger = logging.getLogger("autify")
from typing import List, Optional
from bson import ObjectId
import httpx
from ..models import Scale, Evaluation, Patient, PaginatedPatients, AppSettings, Section, Question, Option, DOMINI_POS, AggregatedEvaluation, EvaluationUpdateRequest, AiAnalysis, AiAnalysisCreate, AiAnalysisUpdate, AiAnalysisRequest, AiPdfRequest, UserCreate, UserUpdate, AuditLogCreate, AuditLogResponse
from ..database import evaluations_collection, settings_collection, patients_collection, scales_collection, users_collection, ai_analyses_collection, audit_logs_collection
from ..pdf_generator import generate_evaluation_pdf, generate_ai_analysis_pdf
from ..analytics import compute_psychometric_analysis, compute_direct_scores, build_domain_map, calcola_punteggi_sis
from datetime import datetime, timezone, timedelta
import json
import re
from pydantic import BaseModel, Field
import uuid
import io
import os
import asyncio
from pathlib import Path
from .. import auth as auth_module
from ..xlsx_export import build_xlsx_bytes

from ._helpers import (
    verify_auth,
    log_audit,
)

DEFAULT_AUDIT_RETENTION_DAYS = 365


class AuditRetentionPayload(BaseModel):
    audit_retention_days: int = Field(..., ge=7, le=3650)


async def _get_audit_retention_days() -> int:
    doc = await settings_collection.find_one({"id": "global_settings"}, {"audit_retention_days": 1})
    raw = (doc or {}).get("audit_retention_days")
    if isinstance(raw, int) and 7 <= raw <= 3650:
        return raw
    return DEFAULT_AUDIT_RETENTION_DAYS


async def _prune_expired_audit_logs(retention_days: int) -> int:
    cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)
    res = await audit_logs_collection.delete_many({"timestamp": {"$lt": cutoff}})
    return res.deleted_count


def _build_audit_query(
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
) -> dict:
    query: dict = {}
    if date_from or date_to:
        ts_filter: dict = {}
        if date_from:
            try:
                ts_filter["$gte"] = datetime.fromisoformat(f"{date_from.strip()}T00:00:00+00:00")
            except ValueError:
                pass
        if date_to:
            try:
                ts_filter["$lte"] = datetime.fromisoformat(f"{date_to.strip()}T23:59:59.999999+00:00")
            except ValueError:
                pass
        if ts_filter:
            query["timestamp"] = ts_filter
    if search and search.strip():
        escaped = re.escape(search.strip())
        regex = {"$regex": escaped, "$options": "i"}
        query["$or"] = [
            {"azione": regex},
            {"operatore": regex},
            {"dettagli": regex},
            {"correlation_id": regex},
            {"target_id": regex},
        ]
    return query

admin_router = APIRouter(dependencies=[Depends(verify_auth)])
public_admin_router = APIRouter()
client_router = APIRouter(dependencies=[Depends(verify_auth)])


# ==========================================
# ADMIN ROUTER (/api/admin)
# ==========================================

@client_router.get("/scales", response_model=List[Scale], tags=["Client - Scales"])
@_limiter.limit("60/minute")
async def get_scales(request: Request):
    """Restituisce l'elenco delle scale disponibili per il data entry"""
    cursor = scales_collection.find({})
    scales = await cursor.to_list(length=100)
    return scales

@client_router.get("/scales/{scale_id}", response_model=Scale, tags=["Client - Scales"])
@_limiter.limit("60/minute")
async def get_scale_by_id(request: Request, scale_id: str):
    """Restituisce i dettagli completi di una singola scala"""
    scale = await scales_collection.find_one({"id": scale_id})
    if not scale:
        raise HTTPException(status_code=404, detail="Scala non trovata")
    return scale

@admin_router.get("/audit-logs", response_model=List[AuditLogResponse], tags=["Admin - Audit"])
async def get_audit_logs(
    limit: int = Query(500, ge=1, le=2000),
    offset: int = Query(0, ge=0),
    search: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    auth: dict = Depends(verify_auth),
):
    """Recupera gli ultimi log di attività: tutto per admin, solo le proprie azioni per i non-admin."""
    retention_days = await _get_audit_retention_days()
    await _prune_expired_audit_logs(retention_days)
    query = _build_audit_query(search=search, date_from=date_from, date_to=date_to)
    if auth.get("role") != "admin":
        query["operatore"] = auth.get("username")
    cursor = audit_logs_collection.find(query).sort([("timestamp", -1), ("_id", -1)]).skip(offset)
    logs_raw = await cursor.to_list(length=limit)

    logs = []
    for log in logs_raw:
        log["_id"] = str(log["_id"])
        logs.append(log)

    return logs


@admin_router.get("/audit-logs/export", tags=["Admin - Audit"])
async def export_audit_logs_excel(
    search: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    auth: dict = Depends(verify_auth),
):
    """Esporta il registro eventi completo o filtrato in formato Excel (.xlsx). Solo Admin."""
    if auth.get("role") != "admin":
        raise HTTPException(403, "Solo l'amministratore può esportare il registro eventi")

    retention_days = await _get_audit_retention_days()
    await _prune_expired_audit_logs(retention_days)
    query = _build_audit_query(search=search, date_from=date_from, date_to=date_to)
    logs_raw = await audit_logs_collection.find(query).sort([("timestamp", -1), ("_id", -1)]).to_list(length=10000)

    headers = ["Data / Ora (UTC)", "Azione", "Operatore", "Dettagli", "Target ID", "Correlation ID"]
    rows = []
    for log in logs_raw:
        ts = log.get("timestamp")
        ts_str = ts.strftime("%Y-%m-%d %H:%M:%S") if isinstance(ts, datetime) else str(ts or "")
        rows.append([
            ts_str,
            str(log.get("azione") or ""),
            str(log.get("operatore") or ""),
            str(log.get("dettagli") or ""),
            str(log.get("target_id") or ""),
            str(log.get("correlation_id") or ""),
        ])

    xlsx_bytes = build_xlsx_bytes("Registro Eventi", headers, rows)
    suffix = "filtrato" if (search or date_from or date_to) else "completo"
    filename = f"registro_eventi_{suffix}_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M')}.xlsx"
    await log_audit("EXPORT_REGISTRO", auth["username"], f"Esportati {len(rows)} eventi in Excel ({suffix})")
    return StreamingResponse(
        io.BytesIO(xlsx_bytes),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@admin_router.get("/settings/audit-retention", tags=["Admin - Audit"])
async def get_audit_retention(auth: dict = Depends(verify_auth)):
    if auth.get("role") != "admin":
        raise HTTPException(403, "Solo l'amministratore può gestire la retention del registro")
    days = await _get_audit_retention_days()
    total = await audit_logs_collection.count_documents({})
    return {"audit_retention_days": days, "total_events": total}


@admin_router.put("/settings/audit-retention", tags=["Admin - Audit"])
async def update_audit_retention(payload: AuditRetentionPayload, auth: dict = Depends(verify_auth)):
    if auth.get("role") != "admin":
        raise HTTPException(403, "Solo l'amministratore può modificare la retention del registro")
    await settings_collection.update_one(
        {"id": "global_settings"},
        {"$set": {"audit_retention_days": payload.audit_retention_days}},
        upsert=True,
    )
    pruned = await _prune_expired_audit_logs(payload.audit_retention_days)
    await log_audit(
        "AGGIORNAMENTO_RETENTION_REGISTRO",
        auth["username"],
        f"Profondità registro impostata a {payload.audit_retention_days} giorni (rimossi {pruned} eventi scaduti)",
    )
    total = await audit_logs_collection.count_documents({})
    return {
        "audit_retention_days": payload.audit_retention_days,
        "pruned_count": pruned,
        "total_events": total,
    }


@admin_router.delete("/audit-logs", tags=["Admin - Audit"])
async def clear_audit_logs(auth: dict = Depends(verify_auth)):
    """Svuota il registro eventi (solo Admin) registrando l'evento di svuotamento."""
    if auth.get("role") != "admin":
        raise HTTPException(403, "Solo l'amministratore può svuotare il registro eventi")
    res = await audit_logs_collection.delete_many({})
    await log_audit(
        "SVUOTAMENTO_REGISTRO",
        auth["username"],
        f"Registro svuotato manualmente ({res.deleted_count} eventi rimossi)",
    )
    return {"deleted_count": res.deleted_count, "message": "Registro eventi svuotato."}

