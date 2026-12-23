"""Exercise the terms flow against an explicitly supplied local replica set."""
import asyncio
import itertools
from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio
from fastapi import HTTPException
from httpx import ASGITransport, AsyncClient
from pymongo.errors import AutoReconnect

from app import audit, auth, backup_service, terms_service, transactions
from app.license_service import require_valid_license
from app.main import app
from app.routers import auth as auth_routes, backup as backup_routes, terms as terms_routes
from .test_backup_integration import db, seed
from .test_backup_service import archive

pytestmark = pytest.mark.asyncio
BASE = "/api/admin"
PASSWORD = "synthetic-operator-password"
CLIENT_ADDRESSES = itertools.count(21)


@pytest_asyncio.fixture
async def terms_database(db, archive, monkeypatch):
    from bson.codec_options import CodecOptions

    db = db.with_options(codec_options=CodecOptions(tz_aware=True))
    for module in (terms_service, terms_routes, audit, transactions, backup_routes):
        monkeypatch.setattr(module, "database", db)
    for module in (auth, auth_routes):
        monkeypatch.setattr(module, "users_collection", db.users)
    archive["collections"]["users"][0]["hashed_password"] = auth.hash_password(PASSWORD)
    await seed(db, archive)
    await terms_service.initialize()
    yield db


@pytest_asyncio.fixture
async def http(terms_database):
    async with AsyncClient(
        transport=ASGITransport(app=app, client=(f"127.0.0.{next(CLIENT_ADDRESSES)}", 40000)),
        base_url="http://autify.test",
    ) as client:
        yield client


async def login(http, username="admin"):
    result = await http.post(BASE + "/auth/login", json={"username": username, "password": PASSWORD})
    assert result.status_code == 200, result.text
    return {"Authorization": "Bearer " + result.json()["token"]}, result.json()


async def add_viewer(db):
    admin = await db.users.find_one({"username": "admin"})
    await db.users.insert_one({
        "username": "viewer", "role": "viewer", "token_version": 1,
        "hashed_password": admin["hashed_password"],
    })


async def document(http, headers):
    result = await http.get(BASE + "/terms/current", headers=headers)
    assert result.status_code == 200, result.text
    return result.json()


def confirmation(doc, **updates):
    return {"document_id": doc["id"], "version": doc["version"], "sha256": doc["sha256"],
            "acknowledged": True, **updates}


async def new_publication(version, *, required=True, scheduled=False):
    base = next(doc for doc in terms_service.bundled_publications() if doc["version"] == "2.0")
    date = datetime.now(timezone.utc).replace(microsecond=0)
    if scheduled:
        date += timedelta(days=2)
    markdown = base["markdown"] + f"\nTest {version}\n"
    doc = {**base, "id": "autify_terms:" + version, "version": version, "markdown": markdown,
           "sha256": terms_service.digest(markdown), "effective_at": date,
           "requires_acknowledgement": required}
    await transactions.atomic(lambda session: terms_service.publish(terms_service.database, [doc], session))
    return doc


async def test_existing_new_and_already_confirmed_accounts(http, terms_database):
    admin, response = await login(http)
    assert response["terms_acknowledgement_required"] is True
    assert (await http.get(BASE + "/users", headers=admin)).json()["detail"]["code"] == "terms_acknowledgement_required"
    assert (await http.get(BASE + "/users", headers=admin,
                           params={"path": BASE + "/terms/current"})).status_code == 403
    assert (await http.get(BASE + "/terms/current")).status_code == 401
    state = await document(http, admin)
    assert state["required"] and state["acknowledged_at"] is None
    response = await http.post(BASE + "/terms/acknowledge", headers=admin, json=confirmation(state["document"]))
    assert response.status_code == 200 and not response.json()["required"]
    assert (await http.get(BASE + "/users", headers=admin)).status_code == 200
    await terms_service.initialize()
    _, response = await login(http)
    assert response["terms_acknowledgement_required"] is False
    assert await terms_database.audit_logs.count_documents({"azione": "TERMS_PUBLISHED"}) == 1
    await add_viewer(terms_database)
    viewer, response = await login(http, "viewer")
    assert response["terms_acknowledgement_required"] is True
    assert (await document(http, viewer))["acknowledged_at"] is None
    assert await terms_database.audit_logs.count_documents({"azione": "TERMS_ACKNOWLEDGEMENT_REQUIRED"}) == 2


async def test_concurrent_idempotent_acknowledgement_and_atomic_audit(http, terms_database):
    headers, _ = await login(http)
    doc = (await document(http, headers))["document"]
    responses = await asyncio.gather(*[
        http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(doc))
        for _ in range(8)
    ])
    assert all(r.status_code == 200 for r in responses), [r.text for r in responses]
    assert len({r.json()["acknowledged_at"] for r in responses}) == 1
    assert await terms_database.terms_acknowledgements.count_documents({}) == 1
    assert await terms_database.audit_logs.count_documents({"azione": "TERMS_ACKNOWLEDGED"}) == 1


async def test_revision_invalid_payload_and_session_recheck(http, terms_database):
    headers, _ = await login(http)
    old = (await document(http, headers))["document"]
    for change, code in [({"sha256": "invalid"}, 422), ({"acknowledged": False}, 422),
                         ({"version": "99.0"}, 409), ({"sha256": "sha256:" + "0" * 64}, 409)]:
        response = await http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(old, **change))
        assert response.status_code == code
    assert not await terms_database.terms_acknowledgements.count_documents({})
    assert (await http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(old))).status_code == 200
    await new_publication("2.1", scheduled=True)
    assert (await document(http, headers))["document"]["version"] == "2.0"
    optional = await new_publication("2.2", required=False)
    assert not (await document(http, headers))["required"]
    assert (await http.get(BASE + "/users", headers=headers)).status_code == 200

    await add_viewer(terms_database)
    viewer, outcome = await login(http, "viewer")
    assert outcome["terms_acknowledgement_required"] is True
    assert (await http.post(BASE + "/terms/acknowledge", headers=viewer, json=confirmation(optional))).status_code == 200
    await new_publication("2.2.1", required=False)
    assert not (await document(http, viewer))["required"]

    next_doc = await new_publication("2.3")
    protected = await http.get(BASE + "/users", headers=headers)
    assert protected.status_code == 403
    assert (await http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(optional))).status_code == 409
    assert (await document(http, headers))["document"]["version"] == "2.3"
    assert (await http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(next_doc))).status_code == 200
    assert await terms_database.terms_acknowledgements.count_documents({}) == 3
    assert await terms_database.audit_logs.count_documents({"azione": "TERMS_VERSION_CHANGED"}) == 4


async def test_immutable_publication_admin_registry_rbac_and_kpis(http, terms_database):
    headers, _ = await login(http)
    await add_viewer(terms_database)
    viewer, _ = await login(http, "viewer")
    doc = (await document(http, headers))["document"]
    for identity in (headers, viewer):
        assert (await http.get(BASE + "/terms/history", headers=identity)).status_code == 403
    assert (await http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(doc))).status_code == 200
    assert (await http.get(BASE + "/terms/history/2.0", headers=headers)).json() == doc
    history = (await http.get(BASE + "/terms/history", headers=headers)).json()
    assert any(item["state"] == "archived" for item in history)
    assert all("markdown" not in item for item in history)
    assert (await http.put(BASE + "/terms/history/2.0", headers=headers, json=doc)).status_code == 405
    baseline = next(d for d in terms_service.bundled_publications() if d["version"] == "2.0")
    with pytest.raises(HTTPException, match="immutabile"):
        await transactions.atomic(lambda session: terms_service.publish(
            terms_database, [{**baseline, "markdown": "manomesso", "sha256": terms_service.digest("manomesso")}], session))
    registry = (await http.get(BASE + "/terms/registry", headers=headers)).json()
    assert (registry["active_operators"], registry["acknowledged"], registry["pending"], registry["coverage"]) == (2, 1, 1, 50)
    csv = await http.get(BASE + "/terms/registry.csv", headers=headers)
    assert csv.status_code == 200 and "sha256:" in csv.text
    assert (await http.post(BASE + "/terms/acknowledge", headers=viewer, json=confirmation(doc))).status_code == 200
    for route in ("history", "history/2.0", "registry", "registry.csv"):
        assert (await http.get(BASE + "/terms/" + route, headers=viewer)).status_code == 403


async def test_restore_history_and_legacy_migration(http, terms_database):
    headers, _ = await login(http)
    doc = (await document(http, headers))["document"]
    assert (await http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(doc))).status_code == 200
    encrypted = await backup_service.export_archive(terms_database)
    data = backup_service.decode_document(backup_service.decrypt_backup(encrypted))
    assert data["metadata"]["schema_version"] == 3
    saved = data["collections"]["terms_acknowledgements"][0]
    await terms_database.terms_acknowledgements.delete_many({})
    await backup_service.restore_document(terms_database, data, "admin", maintenance=True)
    assert await terms_database.terms_acknowledgements.find_one({}) == saved
    assert (await http.get(BASE + "/terms/current", headers=headers)).status_code == 401
    assert await terms_database.audit_logs.count_documents({"azione": "TERMS_PUBLISHED"}) == 1
    data["metadata"]["schema_version"] = 2
    for name in backup_service.TERMS_COLLECTIONS | {"evaluation_drafts"}:
        del data["collections"][name]
    await backup_service.restore_document(terms_database, data, "admin", maintenance=True)
    assert await terms_database.terms_acknowledgements.count_documents({}) == 0
    assert await terms_database.audit_logs.count_documents({"azione": "TERMS_PUBLISHED"}) == 1
    headers, response = await login(http)
    assert response["terms_acknowledgement_required"] is True
    assert (await document(http, headers))["document"]["version"] == "2.0"


async def test_database_and_audit_fail_closed(http, terms_database, monkeypatch):
    headers, _ = await login(http)
    doc = (await document(http, headers))["document"]

    async def audit_failure(*args, **kwargs):
        raise HTTPException(503, "Synthetic audit outage")

    with monkeypatch.context() as patch:
        patch.setattr(audit, "record", audit_failure)
        result = await http.post(BASE + "/terms/acknowledge", headers=headers, json=confirmation(doc))
        assert result.status_code == 503
    assert not await terms_database.terms_acknowledgements.count_documents({})

    async def database_failure(*args, **kwargs):
        raise AutoReconnect("Synthetic connection loss")

    monkeypatch.setattr(terms_service, "applicable", database_failure)
    for path in ("/users", "/terms/current"):
        assert (await http.get(BASE + path, headers=headers)).status_code == 503


async def test_expired_license_and_data_recovery_without_acknowledgement(http, terms_database, monkeypatch):
    async def expired():
        raise HTTPException(402, "Licenza scaduta")

    monkeypatch.setitem(app.dependency_overrides, require_valid_license, expired)
    headers, _ = await login(http)
    assert (await document(http, headers))["required"]
    assert (await http.get(BASE + "/dashboard-stats", headers=headers)).status_code == 402
    exported = await http.get(BASE + "/export-db", headers=headers)
    assert exported.status_code == 200 and exported.content.startswith(backup_service.MAGIC)
    await add_viewer(terms_database)
    viewer, _ = await login(http, "viewer")
    assert (await http.get(BASE + "/export-db", headers=viewer)).status_code == 403

    monkeypatch.setattr(backup_routes, "maintenance_enabled", lambda: True)
    attempt = await http.post(BASE + "/import-db", headers=headers,
                              files={"file": ("untrusted.json", backup_service.decrypt_backup(exported.content))})
    assert attempt.status_code == 422
    restored = await http.post(BASE + "/import-db", headers=headers, files={"file": ("restore.enc", exported.content)})
    assert restored.status_code == 200, restored.text
