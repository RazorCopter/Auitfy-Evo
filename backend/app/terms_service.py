"""Local publication and acknowledgement of official Terms."""
import hashlib
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError, PyMongoError

from . import audit
from .database import database
from .transactions import atomic

DOCUMENT = "autify_terms"
BUNDLE = Path(__file__).with_name("terms_bundle")
ORDER = [("effective_at", -1), ("published_at", -1), ("id", -1)]
LEGACY_VERSION = "legacy-2026-05-28"
VERSION = re.compile(r"[0-9]{1,6}(?:\.[0-9]{1,6}){1,2}")


def digest(content):
    return "sha256:" + hashlib.sha256(content.encode("utf-8")).hexdigest()


def validate_publication(doc):
    version = doc.get("version")
    if (
        not isinstance(version, str)
        or doc.get("id") != f"{DOCUMENT}:{version}"
        or not isinstance(doc.get("markdown"), str)
        or not doc["markdown"].strip()
        or doc.get("sha256") != digest(doc["markdown"])
        or type(doc.get("requires_acknowledgement")) is not bool
        or not isinstance(doc.get("published_at"), datetime)
        or doc["published_at"].tzinfo is None
    ):
        return False
    if version == LEGACY_VERSION:
        return (doc.get("state") == "archived" and doc.get("effective_at") is None
                and not doc["requires_acknowledgement"])
    return (
        VERSION.fullmatch(version) is not None
        and doc.get("state") == "published"
        and isinstance(doc.get("effective_at"), datetime)
        and doc["effective_at"].tzinfo is not None
        and doc["published_at"] <= doc["effective_at"]
    )


def bundled_publications():
    documents = []
    for entry in json.loads((BUNDLE / "manifest.json").read_text(encoding="utf-8")):
        version = entry["version"]
        if version != LEGACY_VERSION and not VERSION.fullmatch(version):
            raise ValueError("Versione termini non valida")
        doc = {
            "id": f"{DOCUMENT}:{version}",
            "version": version,
            "state": entry.get("state", "published"),
            "markdown": (BUNDLE / f"{version}.md").read_bytes().decode("utf-8"),
            "sha256": "sha256:" + entry["sha256"],
            "published_at": datetime.fromisoformat(entry["published_at"]),
            "effective_at": datetime.fromisoformat(entry["effective_at"]) if entry["effective_at"] else None,
            "requires_acknowledgement": entry["requires_acknowledgement"],
        }
        if not validate_publication(doc):
            raise ValueError(f"Pubblicazione termini non valida: {version}")
        documents.append(doc)
    if not documents or len({doc["id"] for doc in documents}) != len(documents):
        raise ValueError("Manifest dei termini vuoto o con versioni duplicate")
    return sorted(documents, key=publication_order)


def publication_order(doc):
    return doc["effective_at"] or doc["published_at"], doc["published_at"], doc["id"]


async def applicable(db=None, *, session=None, filters=None, now=None):
    query = {"state": "published", "effective_at": {"$lte": now or datetime.now(timezone.utc)}}
    query.update(filters or {})
    store = db if db is not None else database
    return await store.terms_documents.find_one(query, {"_id": False}, sort=ORDER, session=session)


async def publish(db, documents, session):
    for doc in documents:
        if not validate_publication(doc):
            raise HTTPException(422, "Pubblicazione dei termini non valida.")
        existing = await db.terms_documents.find_one({"id": doc["id"]}, {"_id": False}, session=session)
        if existing:
            for field in ("published_at", "effective_at"):
                if existing.get(field) and existing[field].tzinfo is None:
                    existing[field] = existing[field].replace(tzinfo=timezone.utc)
            if existing != doc:
                raise HTTPException(409, f'La versione {doc["version"]} dei termini è immutabile.')
            continue
        predecessor = (await applicable(db, session=session, now=doc["effective_at"])
                       if doc["state"] == "published" else None)
        await db.terms_documents.insert_one(dict(doc), session=session)
        action = "TERMS_PUBLISHED" if doc["state"] == "published" else "TERMS_ARCHIVED"
        await publication_event(db, doc, action, doc["sha256"], session)
        if predecessor and publication_order(doc) > publication_order(predecessor):
            await publication_event(
                db, doc, "TERMS_VERSION_CHANGED",
                f'{predecessor["version"]} → {doc["version"]} {doc["sha256"]}', session)


async def publication_event(db, doc, action, details, session):
    exists = await db.audit_logs.find_one(
        {"azione": action, "operatore": "system", "target_id": doc["id"], "target_version": doc["version"]},
        {"_id": True}, session=session)
    if not exists:
        await audit.record(action, "system", details, doc["id"],
                           target_version=doc["version"], session=session, db=db)


async def initialize():
    documents = bundled_publications()
    await database.terms_documents.create_index("id", unique=True)
    await database.terms_documents.create_index("version", unique=True)
    await database.terms_documents.create_index([("state", 1), *ORDER])
    await database.terms_acknowledgements.create_index([("user_id", 1), ("document_id", 1)], unique=True)
    await database.terms_acknowledgements.create_index([("document_id", 1), ("user_id", 1)])
    try:
        await atomic(lambda session: publish(database, documents, session))
    except DuplicateKeyError:
        await atomic(lambda session: publish(database, documents, session))


def acknowledgement_filter(user_id, doc):
    return {"user_id": str(user_id), "document_id": doc["id"], "terms_version": doc["version"],
            "terms_document_hash": doc["sha256"]}


async def operator_status(user_id, *, session=None, include_document=False):
    async def resolve(active_session):
        if user_id is None:
            raise HTTPException(503, "Identità operatore non disponibile.")
        now = datetime.now(timezone.utc)
        current = await applicable(session=active_session, now=now)
        if not current or not validate_publication(current):
            raise HTTPException(503, "Termini ufficiali non disponibili.")
        confirmed = await database.terms_acknowledgements.find_one(
            acknowledgement_filter(user_id, current), session=active_session)
        required = not confirmed
        if required and not current["requires_acknowledgement"]:
            mandatory = await applicable(session=active_session, now=now,
                                         filters={"requires_acknowledgement": True})
            start = {"$lte": now}
            if mandatory:
                start["$gte"] = mandatory["effective_at"]
            projection = {"id": True, "version": True, "sha256": True,
                          "effective_at": True, "published_at": True}
            eligible = database.terms_documents.find(
                {"state": "published", "effective_at": start}, projection, session=active_session)
            identities = [
                acknowledgement_filter(user_id, doc) async for doc in eligible
                if mandatory is None or publication_order(doc) >= publication_order(mandatory)
            ]
            if identities:
                required = not await database.terms_acknowledgements.find_one(
                    {"$or": identities}, session=active_session)
        result = {"required": required, "acknowledged_at": confirmed["acknowledged_at"] if confirmed else None}
        if include_document:
            result["document"] = current
        return result, current

    try:
        return await resolve(session)
    except PyMongoError as exc:
        raise HTTPException(503, "Registro dei termini non disponibile.") from exc


async def log_required(user_id, username, doc):
    key = f'terms-required:{user_id}:{doc["id"]}'
    event = audit.event("TERMS_ACKNOWLEDGEMENT_REQUIRED", username,
                        f'{user_id} {doc["sha256"]}', doc["id"], target_version=doc["version"])
    try:
        await database.audit_logs.update_one({"_id": key}, {"$setOnInsert": event}, upsert=True)
    except DuplicateKeyError:
        pass
    except PyMongoError as exc:
        raise HTTPException(503, "Registro dei termini non disponibile.") from exc


async def acknowledge(auth, document_id, version, sha256):
    async def confirm(session):
        user = await database.users.find_one(
            {"_id": auth["account_id"], "username": auth["username"]}, session=session)
        if not user or user.get("token_version", 1) != auth["token_version"] or user.get("must_change_password"):
            raise HTTPException(401, "Sessione revocata.")
        _, doc = await operator_status(user["_id"], session=session)
        if (document_id, version, sha256) != (doc["id"], doc["version"], doc["sha256"]):
            raise HTTPException(409, "Il documento è cambiato. Ricarica i termini prima di confermare.")
        identity = acknowledgement_filter(user["_id"], doc)
        now = datetime.now(timezone.utc)
        result = await database.terms_acknowledgements.update_one(
            identity, {"$setOnInsert": {"acknowledged_at": now}}, upsert=True, session=session)
        if result.upserted_id is not None:
            await audit.record("TERMS_ACKNOWLEDGED", auth["username"], f'{user["_id"]} {doc["sha256"]}',
                               doc["id"], target_version=doc["version"], session=session)
        updated, _ = await operator_status(user["_id"], session=session, include_document=True)
        return updated

    try:
        try:
            return await atomic(confirm)
        except DuplicateKeyError:
            return await atomic(confirm)
    except PyMongoError as exc:
        raise HTTPException(503, "Conferma non disponibile. Riprova dopo aver verificato lo stato.") from exc
