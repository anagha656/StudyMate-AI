from flask import Blueprint, jsonify, request
from app.extensions import limiter
from app.services.auth_service import require_auth
from app.services.gemini_service import (
    GeminiConfigError,
    GeminiServiceError,
    analyze_topics,
    ask_tutor,
    generate_flashcards,
    generate_quiz,
    generate_study_plan,
    summarize_notes,
)

ai_bp = Blueprint("ai", __name__)


def _handle_gemini_errors(fn):
    """Wrap AI route handlers with consistent Gemini error responses."""

    def wrapped(*args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except GeminiConfigError as exc:
            return jsonify({"error": str(exc)}), 503
        except GeminiServiceError as exc:
            return jsonify({"error": str(exc)}), 502

    wrapped.__name__ = fn.__name__
    return wrapped


@ai_bp.post("/ai/chat")
@limiter.limit("30 per minute")
@require_auth
@_handle_gemini_errors
def chat_route():
    data = request.get_json(silent=True) or {}
    question = (data.get("question") or "").strip()
    if not question:
        return jsonify({"error": "Please enter a question."}), 400
    if len(question) > 4000:
        return jsonify({"error": "Question is too long (max 4000 characters)."}), 400

    mode = data.get("mode", "detailed")
    if mode not in ("short", "detailed"):
        mode = "detailed"

    subject = (data.get("subject") or "").strip()[:120]
    history = data.get("history") if isinstance(data.get("history"), list) else []
    context_text = (data.get("contextText") or "").strip()
    voice_mode = bool(data.get("voiceMode", False))

    result = ask_tutor(
        question=question,
        mode=mode,
        subject=subject,
        history=history,
        context_text=context_text,
        voice_mode=voice_mode,
    )
    return jsonify(result), 200


@ai_bp.post("/ai/summarize")
@limiter.limit("20 per minute")
@require_auth
@_handle_gemini_errors
def summarize_route():
    data = request.get_json(silent=True) or {}
    text = (data.get("text") or "").strip()
    if len(text) < 20:
        return (
            jsonify({"error": "Provide at least 20 characters of study material to summarize."}),
            400,
        )

    mode = data.get("mode", "short")
    if mode not in ("short", "detailed"):
        mode = "short"

    subject = (data.get("subject") or "").strip()[:120]
    title = (data.get("title") or "").strip()[:160]

    result = summarize_notes(text=text, mode=mode, subject=subject, title=title)
    return jsonify(result), 200


@ai_bp.post("/ai/predict-topics")
@limiter.limit("15 per minute")
@require_auth
@_handle_gemini_errors
def predict_topics_route():
    data = request.get_json(silent=True) or {}
    documents = data.get("documents")
    if not isinstance(documents, list) or not documents:
        return jsonify({"error": "Provide at least one extracted document to analyze."}), 400

    valid_docs = [
        {"title": str(d.get("title") or "Document")[:160], "text": str(d.get("text") or "").strip()}
        for d in documents[:5]
        if isinstance(d, dict) and str(d.get("text") or "").strip()
    ]
    if not valid_docs:
        return jsonify({"error": "Uploaded documents do not contain analyzable text."}), 400

    subject = (data.get("subject") or "").strip()[:120]
    result = analyze_topics(documents=valid_docs, subject=subject)
    return jsonify(result), 200


@ai_bp.post("/ai/study-plan")
@limiter.limit("15 per minute")
@require_auth
@_handle_gemini_errors
def study_plan_route():
    data = request.get_json(silent=True) or {}
    subjects = data.get("subjects")
    if not isinstance(subjects, list) or not subjects:
        return jsonify({"error": "Add at least one subject to generate a study plan."}), 400

    try:
        hours = float(data.get("availableHoursPerDay", 2))
    except (TypeError, ValueError):
        return jsonify({"error": "availableHoursPerDay must be a valid number."}), 400
    if hours <= 0 or hours > 16:
        return jsonify({"error": "availableHoursPerDay must be between 0.5 and 16."}), 400

    start_date = (data.get("startDate") or "").strip()
    if not start_date:
        return jsonify({"error": "startDate (YYYY-MM-DD) is required."}), 400

    preferences = (data.get("preferences") or "").strip()[:400]
    result = generate_study_plan(
        subjects=subjects[:12],
        available_hours_per_day=hours,
        start_date=start_date,
        preferences=preferences,
    )
    return jsonify(result), 200


@ai_bp.post("/ai/flashcards")
@limiter.limit("20 per minute")
@require_auth
@_handle_gemini_errors
def flashcards_route():
    data = request.get_json(silent=True) or {}
    source_text = (data.get("sourceText") or "").strip()
    topic = (data.get("topic") or "").strip()[:160]
    if not source_text and not topic:
        return jsonify({"error": "Provide study material or a topic for flashcards."}), 400

    subject = (data.get("subject") or "").strip()[:120]
    try:
        count = int(data.get("count", 8))
    except (TypeError, ValueError):
        count = 8

    result = generate_flashcards(
        source_text=source_text or f"Generate flashcards about {topic}",
        subject=subject,
        topic=topic,
        count=count,
    )
    return jsonify(result), 200


@ai_bp.post("/ai/quiz")
@limiter.limit("20 per minute")
@require_auth
@_handle_gemini_errors
def quiz_route():
    data = request.get_json(silent=True) or {}
    source_text = (data.get("sourceText") or "").strip()
    topic = (data.get("topic") or "").strip()[:160]
    if not source_text and not topic:
        return jsonify({"error": "Provide study material or a topic for the quiz."}), 400

    subject = (data.get("subject") or "").strip()[:120]
    difficulty = data.get("difficulty", "medium")
    if difficulty not in ("easy", "medium", "hard"):
        difficulty = "medium"

    try:
        count = int(data.get("count", 5))
    except (TypeError, ValueError):
        count = 5

    result = generate_quiz(
        source_text=source_text or f"Generate quiz questions about {topic}",
        subject=subject,
        topic=topic,
        count=count,
        difficulty=difficulty,
    )
    return jsonify(result), 200
