from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

import pytest

from app.auth import create_access_token
from app.routers import ai as ai_router
from .test_endpoints import (
    MockCollection, client, setup_mock_db,
    mock_patients, mock_scales, mock_evaluations, mock_users,
)


@pytest.mark.anyio
async def test_job_lifecycle_rejects_job_for_replaced_account():
    from bson import ObjectId
    from app import job_worker
    from app.ai.models import AISettingsStored

    job = {"id": "job_1", "username": "educator", "owner_account_id": ObjectId(),
           "owner_token_version": 1}
    replacement = {"_id": ObjectId(), "username": "educator", "role": "admin",
                   "ai_enabled": True, "token_version": 1}
    with patch.object(job_worker.db, "users", MockCollection("users", [replacement])), \
         patch("app.routers.settings.get_or_migrate_ai_settings", AsyncMock(return_value=AISettingsStored())), \
         patch.object(job_worker, "get_ai_adapter") as adapter, \
         patch.object(job_worker, "publish", new_callable=AsyncMock) as publish:
        await job_worker.process(job)
    adapter.assert_not_called()
    assert publish.await_args.kwargs["error"]


@pytest.mark.anyio
async def test_usual_time_is_the_median_of_real_answers():
    from app import job_worker
    start = datetime(2026, 12, 1, 9, tzinfo=timezone.utc)

    def jobs(seconds):
        return MockCollection("ai_jobs", [
            {"id": f"job_{n}", "status": "completed", "created_at": start, "execution": {"started_at": start},
             "execution.provider": "gemini", "execution.requested_model": "synthetic",
             "received_at": start + timedelta(seconds=value)} for n, value in enumerate(seconds)])

    with patch.object(job_worker.db, "ai_jobs", jobs([40, 50, 300])):
        assert await job_worker.usual_seconds("gemini", "synthetic") == 50
    with patch.object(job_worker.db, "ai_jobs", jobs([40, 50])):
        assert await job_worker.usual_seconds("gemini", "synthetic") is None


def test_job_reports_real_phases_without_prompts():
    now = datetime.now(timezone.utc)
    public = ai_router._public_job({
        "id": "job_1", "username": "admin", "status": "running", "created_at": now, "started_at": now,
        "execution": {"started_at": now, "endpoint_hash": "x"}, "expected_seconds": 50, "user_prompt": "testo"})
    assert public["sent_at"] == now.isoformat() and public["received_at"] is None
    assert public["expected_seconds"] == 50
    assert not {"execution", "user_prompt"} & set(public)


def test_notifications_are_isolated_and_read_updates_badge(client, setup_mock_db):
    now = datetime.now(timezone.utc)
    notifications = MockCollection("notifications", [
        {"id": "nt_admin", "username": "admin", "type": "ai_analysis_completed", "message": "Admin", "read": False, "created_at": now},
        {"id": "nt_other", "username": "other", "type": "ai_analysis_completed", "message": "Other", "read": False, "created_at": now},
    ])
    with patch.object(ai_router, "notifications_collection", notifications):
        response = client.get("/api/admin/notifications")
        assert response.status_code == 200
        assert [item["id"] for item in response.json()] == ["nt_admin"]

        badge = client.get("/api/admin/notifications/unread-count")
        assert badge.json() == {"unread_count": 1}

        forbidden = client.post("/api/admin/notifications/nt_other/read")
        assert forbidden.status_code == 404

        marked = client.post("/api/admin/notifications/nt_admin/read")
        assert marked.status_code == 200
        assert marked.json()["read"] is True
        assert client.get("/api/admin/notifications/unread-count").json() == {"unread_count": 0}


def test_job_detail_is_isolated_by_authenticated_user(client, setup_mock_db):
    jobs = MockCollection("ai_jobs", [{
        "id": "job_other", "username": "other", "id_paziente": "pat_1",
        "patient_name": "Mario Rossi", "status": "pending", "created_at": datetime.now(timezone.utc),
    }])
    with patch.object(ai_router, "ai_jobs_collection", jobs):
        response = client.get("/api/admin/ai/jobs/job_other")
        assert response.status_code == 404
