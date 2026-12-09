from unittest.mock import AsyncMock, patch
from .test_endpoints import client, setup_mock_db, mock_patients, mock_scales, mock_evaluations, mock_users

def test_test_ai_connection_endpoint(client, setup_mock_db):
    """Verifica POST /api/admin/ai/test-connection con adapter simulato."""
    with patch("app.routers.ai.get_ai_adapter") as mock_get_adapter:
        mock_adapter = AsyncMock()
        mock_adapter.test_connection.return_value = (True, 45.2, "Connessione a Gemini riuscita (45.2 ms).")
        mock_get_adapter.return_value = mock_adapter

        res = client.post("/api/admin/ai/test-connection", json={
            "provider": "gemini",
            "model": "gemini-2.5-pro",
            "api_key": "test-key"
        })
        assert res.status_code == 200
        data = res.json()
        assert data["success"] is True
        assert data["provider"] == "gemini"
        assert data["latency_ms"] == 45.2
        assert "riuscita" in data["message"]

def test_analyze_multidimensional_context(client, setup_mock_db):
    """Le fonti vengono acquisite dal server e il job viene accodato."""
    with patch("app.routers.ai.enqueue", new_callable=AsyncMock) as enqueue:
        response = client.post("/api/admin/ai/analyze", json={
            "id_paziente": "pat_1", "notes": "Nota educativa sintetica",
            "external_content_confirmed": True,
        })
    assert response.status_code == 202
    data = response.json()
    job = enqueue.await_args.args[0]
    assert data["job_id"] == job["id"]
    assert data["status"] == "pending"
    assert job["provenance"]["status"] == "canonical"
    assert job["owner_account_id"] == setup_mock_db["users"].documents[0]["_id"]
