import io
from app import create_app


def test_health_endpoint():
    app = create_app()
    app.config["TESTING"] = True
    client = app.test_client()

    response = client.get("/api/health")
    assert response.status_code == 200

    payload = response.get_json()
    assert payload["status"] == "ok"
    assert payload["service"] == "studymate-ai-backend"
    assert "integrations" in payload


def test_auth_required_when_production_mode():
    app = create_app()
    app.config["TESTING"] = False
    app.config["REQUIRE_FIREBASE_AUTH"] = True
    client = app.test_client()

    res = client.post("/api/ai/chat", json={"question": "Hello"})
    assert res.status_code in (401, 503)


def test_chat_validation_and_missing_key():
    app = create_app()
    app.config["TESTING"] = True
    app.config["GEMINI_API_KEY"] = ""
    client = app.test_client()

    bad = client.post("/api/ai/chat", json={"question": "   "})
    assert bad.status_code == 400

    missing_key = client.post("/api/ai/chat", json={"question": "What is osmosis?"})
    assert missing_key.status_code == 503
    assert "GEMINI_API_KEY" in missing_key.get_json()["error"]


def test_ai_routes_with_mocked_gemini(monkeypatch):
    from app.routes import ai as ai_routes

    monkeypatch.setattr(
        ai_routes,
        "ask_tutor",
        lambda **kwargs: {
            "answer": "Osmosis is the diffusion of water across a semipermeable membrane.",
            "model": "gemini-3.8-flash",
            "mode": kwargs.get("mode", "detailed"),
        },
    )
    monkeypatch.setattr(
        ai_routes,
        "summarize_notes",
        lambda **kwargs: {
            "title": "Cell Biology",
            "summary": "Cells are the basic unit of life.",
            "key_points": ["Membrane regulates transport"],
            "definitions": [{"term": "Osmosis", "definition": "Water diffusion"}],
            "chapters": [],
        },
    )
    monkeypatch.setattr(
        ai_routes,
        "analyze_topics",
        lambda **kwargs: {
            "overall_summary": "Focus on membrane transport.",
            "chapters": [],
            "repeated_concepts": [],
            "important_definitions": [],
            "revision_priorities": [],
            "practice_questions": [],
            "disclaimer": "Study recommendation only.",
        },
    )
    monkeypatch.setattr(
        ai_routes,
        "generate_study_plan",
        lambda **kwargs: {
            "overview": "Balanced 3-day revision.",
            "strategy_tips": ["Review high priority topics first"],
            "tasks": [
                {
                    "title": "Review Osmosis",
                    "subject": "Biology",
                    "topic": "Transport",
                    "scheduled_date": "2026-12-04",
                    "duration_minutes": 45,
                    "priority": "High",
                }
            ],
        },
    )
    monkeypatch.setattr(
        ai_routes,
        "generate_flashcards",
        lambda **kwargs: {
            "title": "Biology Deck",
            "cards": [{"question": "What is osmosis?", "answer": "Water diffusion", "hint": "Membrane"}],
        },
    )
    monkeypatch.setattr(
        ai_routes,
        "generate_quiz",
        lambda **kwargs: {
            "title": "Biology Quiz",
            "questions": [
                {
                    "question": "Which molecule moves in osmosis?",
                    "options": ["Water", "Glucose", "DNA", "Sodium"],
                    "correct_index": 0,
                    "explanation": "Osmosis specifically describes water diffusion.",
                }
            ],
        },
    )

    app = create_app()
    app.config["TESTING"] = True
    client = app.test_client()

    res_chat = client.post("/api/ai/chat", json={"question": "Explain osmosis", "mode": "short"})
    assert res_chat.status_code == 200
    assert "Osmosis" in res_chat.get_json()["answer"]

    res_sum = client.post(
        "/api/ai/summarize",
        json={"text": "Osmosis is the movement of water molecules across a membrane.", "mode": "short"},
    )
    assert res_sum.status_code == 200
    assert res_sum.get_json()["title"] == "Cell Biology"

    res_pred = client.post(
        "/api/ai/predict-topics",
        json={"documents": [{"title": "Unit 1", "text": "Membrane transport and osmosis."}]},
    )
    assert res_pred.status_code == 200
    assert "disclaimer" in res_pred.get_json()

    res_plan = client.post(
        "/api/ai/study-plan",
        json={
            "subjects": [{"name": "Biology", "examDate": "2026-12-10", "priority": "High"}],
            "availableHoursPerDay": 2,
            "startDate": "2026-12-04",
        },
    )
    assert res_plan.status_code == 200
    assert len(res_plan.get_json()["tasks"]) == 1

    res_fc = client.post("/api/ai/flashcards", json={"topic": "Osmosis"})
    assert res_fc.status_code == 200
    assert len(res_fc.get_json()["cards"]) == 1

    res_quiz = client.post("/api/ai/quiz", json={"topic": "Osmosis", "difficulty": "easy"})
    assert res_quiz.status_code == 200
    assert res_quiz.get_json()["questions"][0]["correct_index"] == 0


def test_validation_errors():
    app = create_app()
    app.config["TESTING"] = True
    client = app.test_client()

    assert client.post("/api/ai/summarize", json={"text": "short"}).status_code == 400
    assert client.post("/api/ai/predict-topics", json={"documents": []}).status_code == 400
    assert client.post("/api/ai/study-plan", json={"subjects": []}).status_code == 400
    assert client.post("/api/ai/flashcards", json={}).status_code == 400
    assert client.post("/api/ai/quiz", json={}).status_code == 400


def test_pdf_extract_validation():
    app = create_app()
    app.config["TESTING"] = True
    client = app.test_client()

    assert client.post("/api/documents/extract-pdf").status_code == 400
    assert (
        client.post(
            "/api/documents/extract-pdf",
            data={"file": (io.BytesIO(b"hello"), "notes.txt")},
            content_type="multipart/form-data",
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/documents/extract-pdf",
            data={"file": (io.BytesIO(b"not-a-pdf"), "notes.pdf")},
            content_type="multipart/form-data",
        ).status_code
        == 400
    )
