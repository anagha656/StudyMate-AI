from app import create_app


def test_health_endpoint():
    app = create_app()
    client = app.test_client()

    response = client.get("/api/health")
    assert response.status_code == 200

    payload = response.get_json()
    assert payload["status"] == "ok"
    assert payload["service"] == "studymate-ai-backend"
    assert payload["version"] == "1.0.0"
    assert "model" in payload
    assert "integrations" in payload
    assert isinstance(payload["integrations"]["geminiConfigured"], bool)
    assert isinstance(payload["integrations"]["firebaseConfigured"], bool)
