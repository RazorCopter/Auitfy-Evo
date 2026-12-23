import uuid

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from starlette.requests import Request

from app.auth import create_access_token
from app.main import app
from app.rate_limit import client_address, limit_login_account
from tests.test_endpoints import (  # noqa: F401
    mock_evaluations,
    mock_patients,
    mock_scales,
    mock_users,
    setup_mock_db,
)


def _request(peer, real_ip=None):
    headers = [(b"x-real-ip", real_ip.encode())] if real_ip else []
    return Request({"type": "http", "headers": headers, "client": (peer, 1234)})


@pytest.mark.parametrize(
    "peer, real_ip, expected",
    [
        ("172.18.0.3", "203.0.113.7", "203.0.113.7"),
        ("172.18.0.3", None, "172.18.0.3"),
        ("172.18.0.3", "non-un-indirizzo", "172.18.0.3"),
        ("8.8.8.8", "203.0.113.7", "8.8.8.8"),
    ],
)
def test_client_address_trusts_only_internal_proxy(peer, real_ip, expected):
    assert client_address(_request(peer, real_ip)) == expected


def test_login_limit_is_separate_for_each_computer(setup_mock_db):  # noqa: F811
    client = TestClient(app, client=("172.18.0.3", 1234))

    def attempt(address):
        body = {"username": uuid.uuid4().hex, "password": "Sbagliata123!"}
        return client.post("/api/admin/auth/login", json=body, headers={"X-Real-IP": address}).status_code

    statuses = [attempt("198.51.100.1") for _ in range(11)]
    assert statuses[:10] == [401] * 10
    assert statuses[10] == 429
    assert attempt("198.51.100.2") == 401


def test_login_limit_also_counts_each_account():
    username = uuid.uuid4().hex
    for _ in range(30):
        limit_login_account(username)
    with pytest.raises(HTTPException) as error:
        limit_login_account(username.upper())
    assert error.value.status_code == 429
    limit_login_account(uuid.uuid4().hex)


def test_viewer_can_renew_session_but_not_write(setup_mock_db):  # noqa: F811
    client = TestClient(app)
    token = create_access_token(username="viewer_user", role="viewer", ai_enabled=False)
    client.headers.update({"Authorization": f"Bearer {token}"})
    renewed = client.post("/api/admin/auth/refresh")
    assert renewed.status_code == 200
    assert renewed.json()["role"] == "viewer"
    assert client.put("/api/client/evaluation-drafts", json={}).status_code == 403
