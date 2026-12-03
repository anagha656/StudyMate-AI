# StudyMate AI — Cloud-Based AI Student Assistant

StudyMate AI is a full-stack, cloud-based AI student assistant designed to help college students learn complex concepts, summarize lecture PDFs, predict important revision topics, generate flashcards and quizzes, plan exam schedules, collaborate in a doubt-sharing forum, and track real study analytics.

---

## Problem Statement

Students frequently juggle scattered PDFs, unorganized notes, rigid study schedules, and last-minute exam preparation across disconnected tools. Generic chatbots lack persistent per-student cloud storage, structured revision planning, PDF-grounded summarization, and collaborative peer doubt resolution.

## Objectives

1. Provide a unified, calm lavender-themed workspace for academic tutoring, revision, and planning.
2. Securely integrate Google Gemini AI through a Python Flask REST backend without exposing API keys in the browser.
3. Persist per-user notes, PDFs, schedules, flashcards, quiz scores, and analytics in Firebase (Authentication, Cloud Firestore, and Firebase Storage) with strict per-user security rules.
4. Support voice-based academic Q&A, interactive analytics charts, and peer doubt discussions.

---

## Core Features

* **Welcome Landing Page & Theme System:** Premium lavender & white SaaS landing page with Lumi (AI mascot), collapsible fixed left sidebar, responsive mobile drawer, and persistent Light/Dark mode.
* **Firebase Authentication:** Email/password registration, login, logout, forgot password / password reset, Google Sign-In, user profiles, and protected dashboard routes.
* **AI Study Assistant (Gemini):** Short & detailed step-by-step explanations, subject tagging, suggested prompts, and Firestore-backed chat history (create, switch, delete).
* **Voice-Based AI Assistant:** Browser Speech-to-Text microphone input and Text-to-Speech readout with listening/processing indicators and text fallback.
* **Exam Preparation & Study Planner:** Subjects, chapters, exam countdowns, priorities, Gemini-generated revision schedules, daily/weekly/monthly calendars, task editing, and overdue task rescheduling.
* **AI Notes & Summarization:** Upload lecture PDFs (Firebase Storage + Flask text extraction), generate short or detailed summaries with key points, definitions, and chapter notes, and search/edit/delete saved notes.
* **Important Topic Predictor:** Upload and switch across multiple course PDFs, extract chapter-wise topic priorities, repeated concepts, definitions, and practice questions (with clear study-recommendation disclaimer).
* **Practice & Revision (Flashcards & Quizzes):** Gemini-generated flip flashcards (Known / Needs Revision tracking) and scored MCQ quizzes with explanations and Firestore history.
* **Doubt Sharing Forum:** Create, edit, delete, search, filter, upvote/like, reply to, and report student discussions.
* **Progress Analytics:** Real-time Recharts visualizations powered by actual Firestore tasks, study sessions, and quiz attempts, with friendly empty states for new users.
* **Profile & Settings:** Profile editing, profile photo upload, password update, notification preferences, daily goal settings, and theme selection.

---

## Technology Stack

* **Frontend:** React.js (`18`), Vite (`6`), JavaScript, CSS, Lucide Icons, Recharts
* **Backend:** Python (`3.12`), Flask (`3.1`), Flask-CORS, Flask-Limiter, Gunicorn, Pydantic, PyPDF
* **AI Engine:** Google Gemini API (`google-genai` SDK, `gemini-3.8-flash`)
* **Cloud Services:** Firebase Authentication, Cloud Firestore, Firebase Storage, Firebase Hosting / Vercel, Render
* **Version Control:** Git & GitHub

---

## Cloud Computing Architecture

StudyMate AI demonstrates a multi-tier **Cloud Computing** architecture combining **SaaS**, **PaaS**, and **BaaS** models:

* **Frontend Hosting (CDN / Static Edge):** React + Vite production bundle deployed to **Firebase Hosting** or **Vercel** for global HTTPS delivery.
* **Backend API (PaaS):** Python Flask + Gunicorn deployed on **Render**, acting as a secure API gateway that validates Firebase ID tokens, enforces rate limits (`Flask-Limiter`) and file size caps (`10 MB` PDF / `12 MB` HTTP), parses PDFs, and invokes the **Google Gemini API** using server-side environment secrets.
* **Cloud Database & Identity (BaaS):** **Firebase Authentication** manages user identity and JWT ID tokens; **Cloud Firestore** stores per-student collections (`users/{uid}/...`) and shared forum posts (`forumPosts`) protected by `firestore.rules`; **Firebase Storage** stores uploaded lecture PDFs and profile images protected by `storage.rules`.

```text
Browser (React + Vite + Recharts)
   ├── Firebase Auth (Email/Password, Google Sign-In, JWT ID Tokens)
   ├── Cloud Firestore & Firebase Storage (Rules-enforced per-user data)
   └── HTTPS + Bearer Token ──▶ Flask REST API (Render + Gunicorn)
                                   ├── PDF Text Extraction (pypdf)
                                   └── Google Gemini API (gemini-3.8-flash)
```

---

## Folder Structure

```text
StudyMate-AI/
├── .env.example
├── .gitignore
├── firebase.json
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── render.yaml
├── vercel.json
├── README.md
├── backend/
│   ├── .env.example
│   ├── Procfile
│   ├── app.py
│   ├── wsgi.py
│   ├── requirements.txt
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── extensions.py
│   │   ├── routes/
│   │   │   ├── health.py
│   │   │   ├── ai.py
│   │   │   └── documents.py
│   │   └── services/
│   │       ├── auth_service.py
│   │       ├── gemini_service.py
│   │       └── pdf_service.py
│   └── tests/
│       ├── test_health.py
│       └── test_api.py
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── components/
        ├── context/
        ├── pages/
        ├── services/
        └── styles/
```

---

## Firebase & Gemini Setup

### 1. Firebase Setup
1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** -> Sign-in methods: **Email/Password** and **Google**.
3. Under **Authentication -> Settings -> Authorized domains**, add `localhost` and your deployed frontend domain (without `https://` or ports).
4. Create a **Cloud Firestore** database and deploy `firestore.rules` and `firestore.indexes.json`.
5. Enable **Firebase Storage** and deploy `storage.rules`.
6. Register a Web App to obtain your `VITE_FIREBASE_*` keys for `frontend/.env`.

### 2. Google Gemini API Setup
1. Generate an API key in [Google AI Studio](https://aistudio.google.com/).
2. Place it in `backend/.env` as `GEMINI_API_KEY=...` (never in `frontend/.env`).

---

## Local Installation & Running

### 1. Environment Files
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```
Fill in `GEMINI_API_KEY` and `FIREBASE_PROJECT_ID` in `backend/.env`, and your `VITE_FIREBASE_*` keys in `frontend/.env`.

### 2. Start the Flask Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```
Backend runs at `http://127.0.0.1:5000`.

### 3. Start the React + Vite Frontend
```powershell
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Testing Instructions

### Backend (`pytest`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build
```powershell
cd frontend
npm run build
```

---

## Deployment Instructions (Recommended: Render + Firebase Hosting or Vercel)

### Why This Architecture
* **Render** runs Python + Gunicorn cleanly with `render.yaml` and `backend/Procfile`, keeping `GEMINI_API_KEY` and `FIREBASE_SERVICE_ACCOUNT_JSON` strictly server-side.
* **Firebase Hosting** (or **Vercel**) serves the Vite SPA (`frontend/dist`) over global HTTPS with SPA rewrites (`firebase.json` / `vercel.json`).

### Step 1: Deploy Backend on Render
1. Push this repository to GitHub (verify `.env` files are ignored by `.gitignore`).
2. In Render, click **New + -> Blueprint** (uses `render.yaml`) or **Web Service** pointing to root directory `backend`:
   * Build command: `pip install -r requirements.txt`
   * Start command: `gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120`
3. Set Render Environment Variables:
   * `FLASK_ENV=production`
   * `FLASK_SECRET_KEY=<random-secret>`
   * `GEMINI_API_KEY=<your-gemini-key>`
   * `GEMINI_MODEL=gemini-3.8-flash`
   * `FIREBASE_PROJECT_ID=<your-firebase-project-id>`
   * `FIREBASE_SERVICE_ACCOUNT_JSON=<paste-service-account-json>`
   * `REQUIRE_FIREBASE_AUTH=true`
   * `CORS_ORIGINS=https://<your-frontend-domain>`
4. Verify `https://<your-render-url>/api/health` returns `{"status": "ok"}`.

### Step 2: Deploy Frontend (Firebase Hosting or Vercel)
* **Option A — Firebase Hosting:**
  1. Set `VITE_API_BASE_URL=https://<your-render-url>/api` and your `VITE_FIREBASE_*` keys in `frontend/.env` before building.
  2. Run `cd frontend && npm run build`.
  3. From root: `npx -y firebase-tools@latest login`, `npx -y firebase-tools@latest use <your-project-id>`, then `npx -y firebase-tools@latest deploy`.
* **Option B — Vercel:**
  1. Import the GitHub repo in Vercel (uses `vercel.json`).
  2. Add `VITE_API_BASE_URL=https://<your-render-url>/api` and all `VITE_FIREBASE_*` variables in Vercel Project Settings -> Environment Variables.
  3. Deploy and add the resulting `*.vercel.app` domain to Firebase **Authorized domains** and Render `CORS_ORIGINS`.

### Public Deployment URLs
* **Frontend URL:** *(Add after completing Render + Vercel/Firebase Hosting authorization)*
* **Backend URL:** *(Add after deploying `render.yaml` service)*
