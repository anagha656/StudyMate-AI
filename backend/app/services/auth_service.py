import json
import os
from functools import wraps

import firebase_admin
from firebase_admin import auth as firebase_auth
from firebase_admin import credentials
from flask import current_app, g, jsonify, request


def init_firebase_admin(app) -> bool:
    """Initialize Firebase Admin SDK once if credentials or project ID are configured."""
    if firebase_admin._apps:
        return True

    sa_json = app.config.get("FIREBASE_SERVICE_ACCOUNT_JSON", "")
    sa_path = app.config.get("GOOGLE_APPLICATION_CREDENTIALS", "")
    project_id = app.config.get("FIREBASE_PROJECT_ID", "")

    try:
        if sa_json:
            cred_dict = json.loads(sa_json)
            cred = credentials.Certificate(cred_dict)
            firebase_admin.initialize_app(cred, {"projectId": project_id or cred_dict.get("project_id")})
            return True

        if sa_path and os.path.exists(sa_path):
            cred = credentials.Certificate(sa_path)
            firebase_admin.initialize_app(cred, {"projectId": project_id} if project_id else None)
            return True

        if project_id:
            # Project ID alone enables cryptographic ID token verification via Google public certs.
            firebase_admin.initialize_app(options={"projectId": project_id})
            return True
    except Exception as exc:
        app.logger.warning("Firebase Admin initialization skipped: %s", exc)

    return False


def require_auth(fn):
    """Verify Firebase ID token on protected backend endpoints."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        if current_app.config.get("TESTING"):
            g.user_uid = request.headers.get("X-Test-Uid", "test-user")
            return fn(*args, **kwargs)

        firebase_ready = bool(firebase_admin._apps) or init_firebase_admin(current_app)
        auth_header = request.headers.get("Authorization", "")
        token = ""
        if auth_header.startswith("Bearer "):
            token = auth_header[7:].strip()

        if firebase_ready:
            if not token:
                return jsonify({"error": "Authentication required. Missing Bearer token."}), 401
            try:
                decoded = firebase_auth.verify_id_token(token)
                g.user_uid = decoded["uid"]
                g.user_email = decoded.get("email", "")
                return fn(*args, **kwargs)
            except Exception:
                return jsonify({"error": "Invalid or expired authentication token."}), 401

        if current_app.config.get("REQUIRE_FIREBASE_AUTH"):
            return (
                jsonify(
                    {
                        "error": "Firebase authentication is not configured on the backend server."
                    }
                ),
                503,
            )

        # Development fallback only when Firebase Admin is not configured locally.
        if not token and not request.headers.get("X-Dev-Uid"):
            return jsonify({"error": "Sign in to access AI features."}), 401
        g.user_uid = request.headers.get("X-Dev-Uid") or "local-dev-user"
        return fn(*args, **kwargs)

    return wrapper
