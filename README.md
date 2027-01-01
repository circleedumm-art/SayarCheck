# SayarCheck — Phase 1 (Core MVP)

A clean, standalone Exam Portal web app for teachers to create **Quizzes**, **Assessments**, and **Exams** and share instant links with students — without requiring student accounts.

## Features

- **Adaptive Student UI Presets**
  - **Quiz** — Playful, bright, rounded cards, warm accents, instant feedback, and confetti celebration.
  - **Assessment** — Calm, neutral, diagnostic layout with skill progress tracking.
  - **Exam** — Focused, high-contrast UI with sticky countdown timer (auto-submits on timeout) and question navigator grid.
- **3-Step Test Builder** — Setup, Sections & Questions (with optional reading passages and all 5 question types: Single-Select MCQ, Multiple-Select MCQ, Short Answer with accepted variants, Dropdown / Inline Select, and Long Answer / Essay with word targets), and Publish & Share.
- **Submissions & Grading Hub** — Auto-grading summary, per-skill breakdown bar chart, and manual grading drawer for essay responses with feedback.
- **Firebase + Local Demo Mode** — Works immediately via `localStorage` Demo Mode with 3 pre-seeded ESL tests (`TRV101`, `RDG204`, `EXM509`), and seamlessly switches to Firebase Auth + Cloud Firestore when `VITE_FIREBASE_*` keys are configured.
- **SayarLog Ready** — Submission records include an optional `studentRef` field and a placeholder integration card in Settings for Phase 4.

## Getting Started

```bash
npm install
npm run dev
```

### Optional Firebase Setup

Copy `.env.example` to `.env` and fill in your Firebase project keys:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Without `.env`, click **Continue in Demo Mode** on `/login` to explore every feature immediately.

### AI Quiz Generator Setup

The **Generate with AI** button in the Test Builder calls the serverless function `api/generate-quiz.ts`. Add these server-side environment variables (never prefix the Gemini key with `VITE_`):

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash # optional override
FIREBASE_PROJECT_ID=your_firebase_project_id # optional; defaults to VITE_FIREBASE_PROJECT_ID
```

- When a Firebase project is configured, teachers must be signed in with Firebase so the endpoint can verify their ID token. Demo Mode still works when Firebase is not configured.
- PDF, DOCX, TXT, and MD files are read in the browser; only extracted text (capped at 25,000 characters) is sent to the API.
- `npm run dev` only serves the Vite frontend. Use `vercel dev` (or deploy to Vercel) to test the `/api/generate-quiz` endpoint locally.

## Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Type-check and build for production
- `npm run typecheck` — Run TypeScript type check
- `npm run test:grading` — Run pure grading engine unit tests
