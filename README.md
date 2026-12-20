# STUDYVERSE

> Don't just read it. Understand it. Master it.

STUDYVERSE is an AI-powered multilingual study workspace built for students who want structured understanding—not just another chat box. Paste academic notes or extract text from selectable-text PDFs, then generate structured summaries, MCQ quizzes, LineLens sentence explanations, Confusion Radar insights, interactive MindMaps, TeachBack evaluations, flashcards, and source-grounded Q&A in **English**, **Hindi**, and **Marathi**.

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts
- **PDF Extraction**: `pdfjs-dist` (client-side extraction for selectable-text PDFs)
- **Backend**: Express + TypeScript (`server.ts`)
- **AI**: Google Gemini API (`@google/genai` Interactions API — server-side only)
- **Database**: Supabase PostgreSQL (optional, server-side via `@supabase/supabase-js`) with automatic `localStorage` fallback

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` (or configure secrets in your hosting environment):
```bash
GEMINI_API_KEY="your-gemini-api-key"
APP_URL="http://localhost:3000"

# Optional — Supabase PostgreSQL cloud persistence
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_ANON_KEY="your-anon-or-publishable-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
```
All Gemini and Supabase privileged keys remain exclusively on the server.

### 3. Optional: Configure Supabase Database
1. Create a new Supabase project.
2. Open the **SQL Editor** and run `supabase/schema.sql`.
3. Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to your environment.
4. Restart the server. If Supabase is not configured, STUDYVERSE continues working seamlessly using browser `localStorage` keyed by an anonymous guest session ID.

### 4. Run Locally
```bash
npm run dev
```
The server starts on `http://localhost:3000`.

### 5. Build for Production
```bash
npm run build
npm start
```

## AI Tools Used
- **Google Gemini API** (`@google/genai` Interactions API, configurable via `GEMINI_MODEL`) — Powers study summaries, MCQ quizzes, LineLens sentence explanations, Exam Sprint question extraction/clustering, marks-shaped model answers grounded strictly in student notes, and revision recommendations.

## Demo-Safe Sample Mode
Open **Exam Sprint** and click **Load sample exam** to populate a complete cached **Cybersecurity Fundamentals** demo (notes, syllabus, question bank, three labelled past papers, nine ranked questions, a pre-generated 10-mark model answer, starter readiness statuses, and a day-by-day study plan). This ensures the full walkthrough works smoothly even if the Gemini API is unavailable or rate-limited.

## Notes & Honest Limitations
- No login or registration is required; each browser receives an anonymous session ID stored locally.
- PDF, Word (`.docx`), and PowerPoint (`.pptx`) upload extracts selectable text client-side. Scanned image files require OCR, which is not included in this build.
- AI-generated content may contain errors. Verify with your notes.

