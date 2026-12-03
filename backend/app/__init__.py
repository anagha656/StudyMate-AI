from flask import Flask, jsonify
from flask_cors import CORS

from app.config import Config
from app.extensions import limiter
from app.routes.ai import ai_bp
from app.routes.documents import documents_bp
from app.routes.health import health_bp
from app.services.auth_service import init_firebase_admin


def create_app(config_class=Config):
    """Create and configure the Flask application instance."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
    )

    limiter.init_app(app)
    init_firebase_admin(app)

    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(documents_bp, url_prefix="/api")
    app.register_blueprint(ai_bp, url_prefix="/api")

    @app.errorhandler(413)
    def handle_payload_too_large(_err):
        return jsonify({"error": "Uploaded payload exceeds the 12 MB size limit."}), 413

    @app.errorhandler(429)
    def handle_rate_limit(_err):
        return jsonify({"error": "Too many requests. Please wait a moment and try again."}), 429

    return app
