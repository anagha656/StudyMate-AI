from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify

health_bp = Blueprint("health", __name__)


@health_bp.get("/health")
def health_check():
    """Return service health and integration readiness."""
    return (
        jsonify(
            {
                "status": "ok",
                "service": "studymate-ai-backend",
                "version": "1.0.0",
                "model": current_app.config["GEMINI_MODEL"],
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "integrations": {
                    "geminiConfigured": current_app.config["GEMINI_CONFIGURED"],
                    "firebaseConfigured": current_app.config["FIREBASE_CONFIGURED"],
                },
            }
        ),
        200,
    )
