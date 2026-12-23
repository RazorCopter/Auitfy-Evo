from unittest.mock import AsyncMock, patch

import pytest
from bson import ObjectId
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.ai.models import AISettingsStored
from app.auth import create_access_token
from app.ai_context import text_hash
from app.main import app
from tests.test_endpoints import (  # noqa: F401
    mock_evaluations,
    mock_patients,
    mock_scales,
    mock_users,
    setup_mock_db,
)


@pytest.fixture
def educator(setup_mock_db):  # noqa: F811
    setup_mock_db["users"].documents[1].update(username="educatore_1", role="educatore")
    client = TestClient(app)
    token = create_access_token(username="educatore_1", role="educatore", ai_enabled=False)
    client.headers.update({"Authorization": f"Bearer {token}"})
    return client


def test_educator_reaches_compile_endpoints_and_session_renewal(educator):
    renewed = educator.post("/api/admin/auth/refresh")
    assert renewed.status_code == 200 and renewed.json()["role"] == "educatore"
    # 422: superato il controllo del ruolo, il server valuta il contenuto (qui vuoto).
    assert educator.post("/api/client/evaluations", json={}).status_code == 422
    assert educator.put("/api/client/evaluation-drafts", json={}).status_code == 422
    with patch("app.routers.evaluations.evaluation_drafts_collection.find_one", AsyncMock(return_value=None)):
        assert educator.delete("/api/client/evaluation-drafts/inesistente").status_code == 404


def test_educator_cannot_delete_other_operators_draft(educator):
    draft = {"id": "bozza_altrui", "operatore_compilatore": "admin"}
    with patch("app.routers.evaluations.evaluation_drafts_collection.find_one", AsyncMock(return_value=draft)):
        assert educator.delete("/api/client/evaluation-drafts/bozza_altrui").status_code == 403


@pytest.mark.parametrize("method, path", [
    ("DELETE", "/api/admin/evaluations/ev_1"),
    ("PUT", "/api/admin/evaluations/ev_1"),
    ("POST", "/api/admin/patients"),
    ("PUT", "/api/admin/patients/pat_1"),
    ("DELETE", "/api/admin/patients/pat_1"),
    ("GET", "/api/admin/export-db"),
    ("POST", "/api/admin/import-db"),
    ("GET", "/api/admin/export-patients-csv"),
    ("GET", "/api/admin/users"),
    ("POST", "/api/admin/users"),
    ("PUT", "/api/admin/users/admin"),
    ("DELETE", "/api/admin/users/admin"),
    ("POST", "/api/admin/settings"),
    ("POST", "/api/admin/import-scale"),
    ("PUT", "/api/admin/scales/scale_1"),
    ("DELETE", "/api/admin/scales/scale_1"),
    ("DELETE", "/api/admin/audit-logs"),
    ("POST", "/api/admin/license/deactivate"),
])
def test_educator_cannot_delete_export_or_manage(educator, method, path):
    body = {"username": "nuovo_utente", "password": "Lunga-Password-1", "confirm_password": "Lunga-Password-1"}
    response = educator.request(method, path, json=body if path == "/api/admin/users" else {})
    assert response.status_code == 403, (path, response.text)


@pytest.mark.parametrize("ai_enabled", [True, False])
def test_educator_uses_ai_only_when_enabled_by_admin(educator, setup_mock_db, ai_enabled):  # noqa: F811
    """Basta l'abilitazione personale: l'interruttore generale riguarda solo i Viewer."""
    setup_mock_db["users"].documents[1]["ai_enabled"] = ai_enabled
    stored = AISettingsStored(viewer_ai_enabled=False)
    with patch("app.routers.settings.get_or_migrate_ai_settings", AsyncMock(return_value=stored)), \
         patch("app.routers.ai.get_or_migrate_ai_settings", AsyncMock(return_value=stored)), \
         patch("app.ai_context.capture_context", AsyncMock(side_effect=HTTPException(409, "autorizzato"))):
        assert educator.get("/api/admin/ai/capabilities").json()["can_analyze"] is ai_enabled
        response = educator.post("/api/admin/ai/analyze", json={
            "id_paziente": "pat_1", "evaluation_ids": ["ev_1"]})
    assert response.status_code == (409 if ai_enabled else 403), response.text


@pytest.mark.parametrize("role, ai_enabled, expected", [
    ("educatore", True, 200),
    ("educatore", False, 403),
    ("viewer", True, 403),
])
def test_report_approval_needs_educator_enabled_for_ai(educator, setup_mock_db, role, ai_enabled, expected):  # noqa: F811
    setup_mock_db["users"].documents[1].update(role=role, ai_enabled=ai_enabled)
    reports = setup_mock_db["ai_analyses"]
    reports.documents.append({"_id": ObjectId(), "id": "rel_1", "id_paziente": "pat_1", "report": "Testo",
                              "review_status": "draft"})
    response = educator.post("/api/admin/patients/ai-analyses/rel_1/approve", json={"report_hash": text_hash("Testo")})
    assert response.status_code == expected, response.text
    saved = reports.documents[0]
    assert saved["review_status"] == ("approved" if expected == 200 else "draft")
    if expected == 200:
        assert saved["reviewed_by"] == "educatore_1"


@pytest.mark.parametrize("method", ["PUT", "DELETE"])
def test_enabled_educator_cannot_edit_or_delete_reports(educator, setup_mock_db, method):  # noqa: F811
    setup_mock_db["users"].documents[1]["ai_enabled"] = True
    assert educator.request(method, "/api/admin/patients/ai-analyses/rel_1", json={"notes": "x"}).status_code == 403
