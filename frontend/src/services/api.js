import { auth } from './firebase';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(
  /\/+$/,
  ''
);

async function getAuthHeaders(extra = {}) {
  const headers = { ...extra };
  if (auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson(path, options = {}) {
  const headers = await getAuthHeaders({
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  });

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export function fetchHealthStatus() {
  return requestJson('/health');
}

export function sendTutorMessage(payload) {
  return requestJson('/ai/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function summarizeNotes(payload) {
  return requestJson('/ai/summarize', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function predictTopics(payload) {
  return requestJson('/ai/predict-topics', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function generateStudyPlan(payload) {
  return requestJson('/ai/study-plan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function generateFlashcards(payload) {
  return requestJson('/ai/flashcards', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function generateQuiz(payload) {
  return requestJson('/ai/quiz', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function extractPdfText(file) {
  const formData = new FormData();
  formData.append('file', file);

  const headers = await getAuthHeaders({ Accept: 'application/json' });
  const response = await fetch(`${API_BASE_URL}/documents/extract-pdf`, {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `PDF extraction failed (${response.status})`);
  }
  return data;
}
