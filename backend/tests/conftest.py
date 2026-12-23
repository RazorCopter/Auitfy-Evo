import os
os.environ["JWT_SECRET_KEY"] = "a-very-strong-test-secret-key-at-least-32-bytes"
os.environ["AI_SETTINGS_ENCRYPTION_KEY"] = "a-very-strong-ai-settings-secret-key-at-least-32-chars!"

import pytest
from app.main import app
from app.license_service import require_valid_license

@pytest.fixture(autouse=True)
def valid_license_override():
    """I test endpoint verificano il dominio, non il server licenze esterno."""
    async def _valid_license():
        return {"valid": True, "status": "active"}

    app.dependency_overrides[require_valid_license] = _valid_license
    yield
    app.dependency_overrides.pop(require_valid_license, None)


@pytest.fixture(autouse=True)
def terms_previously_acknowledged(request, monkeypatch):
    """Existing domain suites exercise sessions that have already confirmed the terms."""
    if "terms_database" in request.fixturenames:
        return

    async def confirmed(*args, **kwargs):
        return {"required": False}, None

    monkeypatch.setattr("app.terms_service.operator_status", confirmed)


@pytest.fixture
def public_dns(monkeypatch):
    """Risolve ogni host su un indirizzo pubblico, senza dipendere dalla rete."""
    monkeypatch.setattr("app.ai.ssrf.socket.getaddrinfo",
                        lambda *a, **k: [(None, None, None, None, ("8.8.8.8", 443))])
