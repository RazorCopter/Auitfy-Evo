import asyncio
import os
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock

import pytest
import httpx

os.environ.setdefault("LICENSE_SHARED_SECRET", "test-shared-secret-with-more-than-32-characters")

from app import license_service


class _HealthResponse:
    status_code = 200


class _HealthClient:
    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def get(self, url):
        assert url == "https://licenze.example.test/health"
        return _HealthResponse()


@pytest.mark.anyio
async def test_license_server_info_reports_reachable(monkeypatch):
    monkeypatch.setenv("LICENSE_SERVER_URL", "https://licenze.example.test/")
    monkeypatch.setattr(license_service.httpx, "AsyncClient", _HealthClient)

    result = await license_service.get_license_server_info()

    assert result == {
        "license_server_url": "https://licenze.example.test",
        "configured": True,
        "reachable": True,
    }


@pytest.mark.anyio
async def test_license_server_info_handles_unreachable_server(monkeypatch):
    class UnreachableClient(_HealthClient):
        async def get(self, url):
            raise httpx.ConnectError("offline")

    monkeypatch.setenv("LICENSE_SERVER_URL", "https://licenze.example.test")
    monkeypatch.setattr(license_service.httpx, "AsyncClient", UnreachableClient)

    result = await license_service.get_license_server_info()

    assert result["configured"] is True
    assert result["reachable"] is False


@pytest.fixture
def collection(monkeypatch):
    mock = AsyncMock()
    mock.update_one.return_value.matched_count = 1
    monkeypatch.setattr(license_service, "licenses_collection", mock)
    return mock


@pytest.mark.anyio
async def test_trial_is_created_once(collection, monkeypatch):
    collection.find_one.side_effect = [None, {"id": license_service.LICENSE_ID}]
    monkeypatch.setattr(license_service.uuid, "uuid4", lambda: "instance-id")
    created = await license_service.ensure_trial_license()
    assert created["status"] == "trial"
    assert created["expires_at"] - created["activated_at"] == timedelta(days=15)
    collection.insert_one.assert_awaited_once()


def test_serialize_maps_expired_and_rounds_remaining_days(monkeypatch):
    now = license_service.utcnow()
    monkeypatch.setattr(license_service, "utcnow", lambda: now)
    result = license_service._serialize(
        {"status": "active", "plan": "1M", "expires_at": now + timedelta(seconds=1)}
    )
    assert result["status"] == "active"
    assert result["days_remaining"] == 1

    expired = license_service._serialize(
        {"status": "active", "plan": "1M", "expires_at": now - timedelta(seconds=1)}
    )
    assert expired["status"] == "expired"
    assert expired["valid"] is False


@pytest.mark.anyio
async def test_remote_revocation_is_preserved(collection, monkeypatch):
    now = license_service.utcnow()
    document = {
        "id": license_service.LICENSE_ID,
        "instance_id": "instance-id",
        "license_token": "token",
        "status": "active",
        "plan": "12M",
        "expires_at": now + timedelta(days=30),
        "last_validated_at": now - timedelta(days=2),
    }
    collection.find_one.return_value = document
    monkeypatch.setattr(
        license_service,
        "_license_server_call",
        AsyncMock(return_value={"valid": False, "reason": "revoked", "plan": "12M"}),
    )
    result = await license_service.get_license_status(force_remote=True)
    assert result["status"] == "revoked"
    assert result["valid"] is False


@pytest.mark.anyio
async def test_offline_grace_and_expiry(collection, monkeypatch):
    now = license_service.utcnow()
    document = {
        "id": license_service.LICENSE_ID,
        "instance_id": "instance-id",
        "license_token": "token",
        "status": "active",
        "plan": "12M",
        "expires_at": now + timedelta(days=30),
        "last_validated_at": now - timedelta(hours=1),
    }
    collection.find_one.return_value = document
    monkeypatch.setattr(
        license_service, "_license_server_call", AsyncMock(side_effect=RuntimeError("offline"))
    )
    grace = await license_service.get_license_status(force_remote=True)
    assert grace["valid"] is True
    assert grace["offline"] is True

    collection.find_one.return_value = {
        **document,
        "last_validated_at": now - timedelta(hours=license_service.OFFLINE_GRACE_HOURS + 1),
    }
    expired = await license_service.get_license_status(force_remote=True)
    assert expired["valid"] is False
    assert expired["status"] == "validation_required"


@pytest.mark.anyio
async def test_lifetime_license_never_rechecks_server(collection, monkeypatch):
    now = license_service.utcnow()
    document = {
        "id": license_service.LICENSE_ID,
        "instance_id": "instance-id",
        "license_token": "token",
        "status": "active",
        "plan": "lifetime",
        "permanently_activated": True,
        "expires_at": None,
        "last_validated_at": now - timedelta(days=100),
    }
    collection.find_one.return_value = document
    mock_server_call = AsyncMock()
    monkeypatch.setattr(license_service, "_license_server_call", mock_server_call)

    # Senza force_remote, non deve MAI chiamare il server
    result = await license_service.get_license_status(force_remote=False)
    assert result["valid"] is True
    assert result["status"] == "active"
    assert result["plan"] == "lifetime"
    mock_server_call.assert_not_called()


@pytest.mark.anyio
async def test_activate_lifetime_sets_permanent_flag(collection, monkeypatch):
    now = license_service.utcnow()
    trial_doc = {
        "id": license_service.LICENSE_ID,
        "instance_id": "instance-id",
        "status": "trial",
        "plan": "trial",
    }
    collection.find_one.return_value = trial_doc
    monkeypatch.setattr(
        license_service,
        "_license_server_call",
        AsyncMock(return_value={
            "valid": True,
            "plan": "lifetime",
            "activated_at": now.isoformat(),
            "expires_at": None,
            "license_token": "lifetime-token-xyz",
        }),
    )

    result = await license_service.activate_license("AUTIFY-LIFETIME-CODE-123456")
    assert result["valid"] is True
    assert result["plan"] == "lifetime"
    assert result["permanently_activated"] is True
    collection.update_one.assert_awaited_once()
    update_args = collection.update_one.call_args[0][1]["$set"]
    assert update_args["permanently_activated"] is True


@pytest.mark.anyio
async def test_deactivate_license_calls_server_and_resets_trial(collection, monkeypatch):
    active_doc = {
        "id": license_service.LICENSE_ID,
        "instance_id": "instance-id",
        "license_token": "token-to-release",
        "status": "active",
        "plan": "lifetime",
        "created_at": datetime.now(timezone.utc),
        "permanently_activated": True,
    }
    collection.find_one.return_value = active_doc
    mock_server = AsyncMock(return_value={"status": "released"})
    monkeypatch.setattr(license_service, "_license_server_call", mock_server)

    result = await license_service.deactivate_license()
    mock_server.assert_awaited_once_with(
        "/v1/deactivate",
        {"license_token": "token-to-release", "instance_id": "instance-id"},
    )
    assert result["status"] == "trial"
    assert result["plan"] == "trial"
    assert result["permanently_activated"] is False
    collection.update_one.assert_awaited_once()


@pytest.fixture
def unreachable_license(collection, monkeypatch):
    """Licenza valida, server già risultato irraggiungibile, cache scaduta."""
    document = {
        "id": license_service.LICENSE_ID,
        "instance_id": "instance-id",
        "license_token": "token",
        "status": "active",
        "plan": "12M",
        "offline": True,
        "expires_at": license_service.utcnow() + timedelta(days=30),
        "last_validated_at": license_service.utcnow() - timedelta(hours=license_service.CACHE_HOURS + 6),
    }
    collection.find_one.return_value = document
    monkeypatch.setattr(license_service, "_retry_task", None)
    monkeypatch.setattr(license_service, "_next_retry_at", 0.0)
    return document


@pytest.mark.anyio
async def test_unreachable_server_does_not_stall_requests(unreachable_license, monkeypatch):
    release = asyncio.Event()
    calls = 0

    async def hanging_call(*args):
        nonlocal calls
        calls += 1
        await release.wait()
        raise httpx.ConnectTimeout("offline")

    monkeypatch.setattr(license_service, "_license_server_call", hanging_call)
    results = await asyncio.wait_for(
        asyncio.gather(*[license_service.require_valid_license() for _ in range(20)]), timeout=1
    )
    assert all(result["valid"] and result["offline"] for result in results)
    await asyncio.sleep(0)
    assert calls == 1
    release.set()
    await license_service._retry_task
    # Entro l'attesa minima non parte un secondo tentativo.
    assert (await license_service.get_license_status())["valid"] is True
    assert calls == 1


@pytest.mark.anyio
async def test_background_retry_stores_server_answer(unreachable_license, collection, monkeypatch):
    monkeypatch.setattr(
        license_service, "_license_server_call", AsyncMock(return_value={"valid": False, "reason": "revoked"})
    )
    await license_service.get_license_status()
    await license_service._retry_task
    stored = collection.update_one.await_args.args[1]["$set"]
    assert stored["status"] == "revoked"
    assert stored["offline"] is False


@pytest.mark.anyio
async def test_offline_license_still_expires_after_grace(unreachable_license, monkeypatch):
    unreachable_license["last_validated_at"] = license_service.utcnow() - timedelta(
        hours=license_service.OFFLINE_GRACE_HOURS + 1
    )
    monkeypatch.setattr(
        license_service, "_license_server_call", AsyncMock(side_effect=httpx.ConnectError("offline"))
    )
    result = await license_service.get_license_status()
    assert result["valid"] is False
    assert result["status"] == "validation_required"
    await license_service._retry_task
