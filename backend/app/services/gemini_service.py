from typing import List, Literal, Optional
from flask import current_app
from google import genai
from pydantic import BaseModel, Field


class GeminiConfigError(Exception):
    """Raised when GEMINI_API_KEY is missing."""


class GeminiServiceError(Exception):
    """Raised when Gemini API returns an error or invalid response."""


class DefinitionItem(BaseModel):
    term: str = Field(description="Important term or concept name.")
    definition: str = Field(description="Clear student-friendly definition.")


class ChapterNoteItem(BaseModel):
    chapter_title: str = Field(description="Section or chapter heading.")
    summary: str = Field(description="Concise explanation of this chapter.")
    takeaways: List[str] = Field(description="Key bullet takeaways.")


class NotesSummarySchema(BaseModel):
    title: str = Field(description="Suggested clear title for the notes.")
    summary: str = Field(description="Cohesive short or detailed summary.")
    key_points: List[str] = Field(description="Important exam-relevant bullet points.")
    definitions: List[DefinitionItem] = Field(description="Key definitions extracted from the material.")
    chapters: List[ChapterNoteItem] = Field(description="Chapter-wise or section-wise structured notes.")


class ChapterTopicsItem(BaseModel):
    chapter: str = Field(description="Chapter or unit name.")
    topics: List[str] = Field(description="Key topics inside this chapter.")
    priority: Literal["High", "Medium", "Low"] = Field(description="Revision priority level.")


class RepeatedConceptItem(BaseModel):
    concept: str = Field(description="Concept appearing repeatedly across sections/documents.")
    frequency_note: str = Field(description="Why this concept appears important or repeated.")
    importance: Literal["High", "Medium", "Low"]


class RevisionPriorityItem(BaseModel):
    topic: str
    priority: Literal["High", "Medium", "Low"]
    reason: str


class PracticeQuestionItem(BaseModel):
    question: str
    topic: str
    hint: str


class TopicAnalysisSchema(BaseModel):
    overall_summary: str
    chapters: List[ChapterTopicsItem]
    repeated_concepts: List[RepeatedConceptItem]
    important_definitions: List[DefinitionItem]
    revision_priorities: List[RevisionPriorityItem]
    practice_questions: List[PracticeQuestionItem]


class StudyTaskPlanItem(BaseModel):
    title: str = Field(description="Actionable study task title.")
    subject: str = Field(description="Subject name matching the student's list.")
    topic: str = Field(description="Chapter or topic covered.")
    scheduled_date: str = Field(description="Date in YYYY-MM-DD format.")
    duration_minutes: int = Field(description="Recommended session length in minutes (25-180).")
    priority: Literal["High", "Medium", "Low"]


class StudyPlanSchema(BaseModel):
    overview: str = Field(description="Brief motivating summary of the revision plan.")
    strategy_tips: List[str] = Field(description="3-5 practical exam prep tips.")
    tasks: List[StudyTaskPlanItem] = Field(description="Ordered daily study tasks.")


class FlashcardItem(BaseModel):
    question: str = Field(description="Front of flashcard: clear question or prompt.")
    answer: str = Field(description="Back of flashcard: concise, accurate answer.")
    hint: Optional[str] = Field(default="", description="Optional short memory cue.")


class FlashcardSetSchema(BaseModel):
    title: str
    cards: List[FlashcardItem]


class QuizQuestionItem(BaseModel):
    question: str
    options: List[str] = Field(description="Exactly 4 distinct answer choices.")
    correct_index: int = Field(description="Zero-based index (0-3) of the correct option.")
    explanation: str = Field(description="Clear explanation of why the correct option is right.")


class QuizSchema(BaseModel):
    title: str
    questions: List[QuizQuestionItem]


def _get_client() -> tuple[genai.Client, str]:
    api_key = current_app.config.get("GEMINI_API_KEY", "")
    if not api_key:
        raise GeminiConfigError(
            "GEMINI_API_KEY is not configured on the backend server."
        )
    model = current_app.config.get("GEMINI_MODEL", "gemini-3.8-flash")
    return genai.Client(api_key=api_key), model


def _extract_text(interaction) -> str:
    text = getattr(interaction, "output_text", None)
    if text:
        return text.strip()
    steps = getattr(interaction, "steps", None) or []
    parts = []
    for step in steps:
        if getattr(step, "type", None) == "model_output":
            for item in getattr(step, "content", None) or []:
                item_text = getattr(item, "text", None)
                if item_text:
                    parts.append(item_text)
    return "\n".join(parts).strip()


def _run_structured(prompt: str, system_instruction: str, schema_cls):
    client, model = _get_client()
    try:
        interaction = client.interactions.create(
            model=model,
            input=prompt,
            system_instruction=system_instruction,
            store=False,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": schema_cls.model_json_schema(),
            },
        )
        raw_json = _extract_text(interaction)
        if not raw_json:
            raise GeminiServiceError("Empty response received from Gemini.")
        return schema_cls.model_validate_json(raw_json).model_dump()
    except GeminiConfigError:
        raise
    except Exception as exc:
        raise GeminiServiceError(f"Gemini request failed: {exc}") from exc


def ask_tutor(
    question: str,
    mode: str = "detailed",
    subject: str = "",
    history: Optional[list] = None,
    context_text: str = "",
    voice_mode: bool = False,
) -> dict:
    """Answer an academic question using Gemini with optional conversation history."""
    client, model = _get_client()

    if voice_mode:
        style_guidance = (
            "Respond naturally as a spoken tutor in 3 to 6 clear sentences. "
            "Avoid markdown symbols like asterisks, hashtags, or tables so text-to-speech reads smoothly."
        )
    elif mode == "short":
        style_guidance = (
            "Provide a concise, exam-ready answer with bullet points, core intuition, and one short example."
        )
    else:
        style_guidance = (
            "Provide a clear, encouraging, step-by-step explanation: "
            "1) Simple intuition, 2) Step-by-step breakdown, 3) Concrete example, and 4) Quick exam takeaway."
        )

    system_instruction = (
        "You are Lumi, the StudyMate AI academic tutor helping college students learn deeply and honestly. "
        f"{style_guidance}"
    )

    sections = []
    if subject:
        sections.append(f"Subject: {subject}")
    if context_text:
        sections.append(f"Reference study notes:\n{context_text[:12000]}")
    if history:
        trimmed = history[-8:]
        transcript = "\n".join(
            f"{'Student' if m.get('role') == 'user' else 'Lumi'}: {m.get('content', '')}"
            for m in trimmed
            if m.get("content")
        )
        if transcript:
            sections.append(f"Recent conversation:\n{transcript}")
    sections.append(f"Student question: {question}")

    try:
        interaction = client.interactions.create(
            model=model,
            input="\n\n".join(sections),
            system_instruction=system_instruction,
            store=False,
        )
        answer = _extract_text(interaction)
        if not answer:
            raise GeminiServiceError("Gemini returned an empty answer.")
        return {"answer": answer, "model": model, "mode": mode}
    except GeminiConfigError:
        raise
    except Exception as exc:
        raise GeminiServiceError(f"Gemini chat failed: {exc}") from exc


def summarize_notes(
    text: str,
    mode: str = "short",
    subject: str = "",
    title: str = "",
) -> dict:
    """Summarize lecture notes or extracted PDF text into structured study notes."""
    detail = (
        "Create a concise, high-yield short summary."
        if mode == "short"
        else "Create a comprehensive, detailed chapter-by-chapter summary with thorough explanations."
    )
    prompt = (
        f"Title hint: {title or 'Lecture Notes'}\n"
        f"Subject: {subject or 'General'}\n"
        f"Summary mode: {mode} ({detail})\n\n"
        f"Source material:\n{text[:45000]}"
    )
    system_instruction = (
        "You are an expert academic note-taker. Extract accurate summaries, key points, "
        "definitions, and chapter-wise notes grounded strictly in the provided source material."
    )
    return _run_structured(prompt, system_instruction, NotesSummarySchema)


def analyze_topics(documents: list, subject: str = "") -> dict:
    """Analyze one or more PDF text payloads for key topics, definitions, and revision priorities."""
    doc_blocks = []
    budget_per_doc = max(6000, 48000 // max(1, len(documents)))
    for idx, doc in enumerate(documents, start=1):
        doc_title = doc.get("title") or f"Document {idx}"
        doc_text = (doc.get("text") or "")[:budget_per_doc]
        doc_blocks.append(f"=== {doc_title} ===\n{doc_text}")

    prompt = (
        f"Subject: {subject or 'General'}\n"
        f"Documents analyzed: {len(documents)}\n\n"
        + "\n\n".join(doc_blocks)
    )
    system_instruction = (
        "You are an academic study advisor. Analyze the provided course materials to identify "
        "chapter-wise topics, frequently repeated concepts, important definitions, prioritized "
        "revision areas, and practice questions. Never claim guaranteed exam appearance."
    )
    result = _run_structured(prompt, system_instruction, TopicAnalysisSchema)
    result["disclaimer"] = (
        "AI-generated topic suggestions are study recommendations based on your uploaded materials, "
        "not guaranteed exam predictions."
    )
    return result


def generate_study_plan(
    subjects: list,
    available_hours_per_day: float,
    start_date: str,
    preferences: str = "",
) -> dict:
    """Generate a personalized exam revision schedule using Gemini."""
    subject_lines = []
    for subj in subjects:
        chapters = ", ".join(subj.get("chapters") or []) or "All core chapters"
        subject_lines.append(
            f"- {subj.get('name')} | Exam Date: {subj.get('examDate') or 'Not set'} | "
            f"Priority: {subj.get('priority', 'Medium')} | Chapters: {chapters}"
        )

    prompt = (
        f"Start date: {start_date}\n"
        f"Available study hours per day: {available_hours_per_day}\n"
        f"Preferences: {preferences or 'Balanced spacing and active recall'}\n"
        f"Subjects:\n" + "\n".join(subject_lines)
    )
    system_instruction = (
        "You are an academic study planner. Build a realistic, balanced revision schedule starting from "
        "the given start_date, prioritizing nearer exam dates and High-priority subjects. Generate 6 to 14 "
        "concrete study tasks with valid YYYY-MM-DD dates."
    )
    return _run_structured(prompt, system_instruction, StudyPlanSchema)


def generate_flashcards(
    source_text: str,
    subject: str = "",
    topic: str = "",
    count: int = 8,
) -> dict:
    """Generate active-recall flashcards from notes or a topic prompt."""
    count = max(3, min(int(count), 15))
    prompt = (
        f"Subject: {subject or 'General'}\n"
        f"Topic: {topic or 'Core concepts'}\n"
        f"Number of flashcards: {count}\n\n"
        f"Material or focus:\n{source_text[:30000]}"
    )
    system_instruction = (
        "You are an expert study coach. Create clear, specific, non-trivial question-and-answer "
        "flashcards that test real conceptual understanding and recall."
    )
    return _run_structured(prompt, system_instruction, FlashcardSetSchema)


def generate_quiz(
    source_text: str,
    subject: str = "",
    topic: str = "",
    count: int = 5,
    difficulty: str = "medium",
) -> dict:
    """Generate multiple-choice quiz questions with explanations."""
    count = max(3, min(int(count), 12))
    prompt = (
        f"Subject: {subject or 'General'}\n"
        f"Topic: {topic or 'Core concepts'}\n"
        f"Difficulty: {difficulty}\n"
        f"Number of questions: {count}\n\n"
        f"Material or focus:\n{source_text[:30000]}"
    )
    system_instruction = (
        "You are an experienced college instructor. Create meaningful multiple-choice questions "
        "with exactly 4 plausible options, a valid 0-3 correct_index, and a concise explanation."
    )
    result = _run_structured(prompt, system_instruction, QuizSchema)
    for q in result.get("questions", []):
        opts = q.get("options") or []
        if len(opts) < 4:
            q["options"] = opts + [f"Option {i + 1}" for i in range(len(opts), 4)]
        elif len(opts) > 4:
            q["options"] = opts[:4]
        idx = q.get("correct_index", 0)
        q["correct_index"] = idx if isinstance(idx, int) and 0 <= idx < 4 else 0
    return result
