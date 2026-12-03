from flask import Blueprint, jsonify, request
from app.extensions import limiter
from app.services.auth_service import require_auth
from app.services.pdf_service import PdfValidationError, extract_text_from_pdf

documents_bp = Blueprint("documents", __name__)


@documents_bp.post("/documents/extract-pdf")
@limiter.limit("20 per minute")
@require_auth
def extract_pdf_route():
    """Validate an uploaded PDF file and return extracted text and metadata."""
    uploaded_file = request.files.get("file")
    try:
        result = extract_text_from_pdf(uploaded_file)
        return jsonify(result), 200
    except PdfValidationError as exc:
        return jsonify({"error": str(exc)}), exc.status_code
