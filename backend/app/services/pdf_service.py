import io
from pypdf import PdfReader

MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_EXTRACTED_CHARS = 80000


class PdfValidationError(Exception):
    """Raised when an uploaded PDF fails validation or contains no text."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def extract_text_from_pdf(file_storage) -> dict:
    """Validate an uploaded PDF file and extract its text content."""
    if not file_storage or not file_storage.filename:
        raise PdfValidationError("Please choose a PDF file to upload.", 400)

    filename = file_storage.filename.strip()
    if not filename.lower().endswith(".pdf"):
        raise PdfValidationError("Only .pdf files are supported.", 400)

    raw_bytes = file_storage.read()
    if not raw_bytes:
        raise PdfValidationError("The uploaded PDF file is empty.", 400)

    if len(raw_bytes) > MAX_PDF_BYTES:
        raise PdfValidationError("PDF exceeds the 10 MB maximum file size.", 413)

    if not raw_bytes.startswith(b"%PDF"):
        raise PdfValidationError("Invalid PDF file signature.", 400)

    try:
        reader = PdfReader(io.BytesIO(raw_bytes))
    except Exception as exc:
        raise PdfValidationError(f"Could not read PDF document: {exc}", 422) from exc

    pages_text = []
    for index, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            pages_text.append(f"--- Page {index} ---\n{text}")

    combined_text = "\n\n".join(pages_text).strip()
    if not combined_text:
        raise PdfValidationError(
            "No selectable text was found in this PDF. Please upload a text-based PDF.",
            422,
        )

    truncated = len(combined_text) > MAX_EXTRACTED_CHARS
    if truncated:
        combined_text = combined_text[:MAX_EXTRACTED_CHARS]

    return {
        "fileName": filename,
        "pageCount": len(reader.pages),
        "charCount": len(combined_text),
        "sizeBytes": len(raw_bytes),
        "truncated": truncated,
        "text": combined_text,
    }
