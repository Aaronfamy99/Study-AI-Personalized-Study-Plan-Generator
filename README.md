# 

A modern, full‑stack study assistant that automatically builds a balanced daily plan from your subjects, tracks focus sessions with gamified XP/levels, and augments learning with Gemini‑powered AI helpers (quizzes, flashcards, sprint plans, hints, gap analysis, cram sheets, concept explainers, and mnemonics). Works fully offline for AI features via smart fallbacks when an API key isn’t available.

## Table of Contents
- [Introduction](#introduction)
- [Project Details](#project-details)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Installation & Setup](#installation--setup)
- [Environment Variables](#environment-variables)
- [Usage Guide](#usage-guide)
- [Screenshots / Demo](#screenshots--demo)
- [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Performance & Optimization](#performance--optimization)
- [Security](#security)
- [Roadmap](#roadmap)
- [Contribution](#contribution)
- [License](#license)
- [Closing Notes](#closing-notes)

## Introduction
StudyAI helps learners turn intention into action. Add your subjects and exam dates, and StudyAI generates a data‑driven daily plan that prioritizes what matters most. Stay focused with a built‑in timer, earn XP, and use the AI Lab to create flashcards, micro‑sprints, mnemonics, hints, and more. Even if the AI is unavailable, StudyAI keeps you moving with robust offline defaults.

## Project Details
- Project Name: StudyAI
- Short Description: Personalized study plan generator with AI coaching and gamification.
- Tech Stack: Frontend (HTML/CSS/JS), Backend (Node.js/Express), Database (SQLite), Tools (Gemini via @google/generative‑ai, dotenv, cors, body‑parser)
- Target Users: Students, exam candidates, self‑learners, and lifelong learners.
- Project Type: Full Stack Web App + AI
- Deployment: Local (Node server); cloud/container options can be added later.

## Features
- Balanced Daily Planning: Distributes time across top subjects based on difficulty, priority, and days until exam.
- Focus Timer: Pomodoro‑style session tracking with one‑click completion and automatic progress updates.
- Gamification: Earn XP per task, level up, and earn titles; track streaks and daily scores.
- Subject Management: Add subjects with difficulty, priority, and exam date; auto‑assigned color tags.
- AI Lab (Gemini): Generate quizzes, flashcards, sprint plans, hints, gap analysis, cram sheets, mnemonics, and concept explainers.
- Offline AI Fallbacks: When the AI key is missing or quota is exceeded, stable mock content keeps workflows smooth.
- “Life Happens” Control: Push all remaining tasks to tomorrow in one click.
- Clean UI: Responsive, accessible interface with modal dialogs and simple navigation.

## Tech Stack
- 🌐 Frontend: HTML, CSS, JavaScript — Responsive SPA served via Express.  
- 🚀 Backend: Node.js + Express — REST API, static asset hosting, JSON handling.  
- 🗄️ Database: SQLite — Local persistence (`studyplan.db` auto‑created).  
- 🤖 AI: Google Generative AI (Gemini 1.5 Flash) — Via `@google/generative-ai`.  
- 🧰 Tooling: `dotenv` (env management), `cors` (cross‑origin), `body-parser` (request parsing).

## System Architecture
1. User adds subjects with difficulty, priority, and exam dates in the UI.
2. The server ([server.js](server.js)) receives requests and accesses SQLite ([database.js](database.js)).
3. The plan engine ([services/planService.js](services/planService.js)) calculates weights:
   - Weight = (difficulty_score × priority_score) ÷ days_to_exam^0.8  
   - Selects top 3 subjects, distributes time proportionally, rounds to 30‑min blocks.
4. Focus sessions update task status and actual duration; gamification updates via ([services/statsService.js](services/statsService.js)).
5. AI features ([services/aiService.js](services/aiService.js)) call Gemini when available; otherwise, return robust mock data.
6. Frontend ([public/index.html](public/index.html), [public/script.js](public/script.js), [public/style.css](public/style.css)) renders tasks, modals, progress, XP, and AI results.

## Installation & Setup
```bash
# 1) Install dependencies
npm install

# 2) Create environment file
# In the project root:
# .env
# GEMINI_API_KEY=your_google_generative_ai_key
# PORT=3000

# 3) Start the server
npm start

# 4) Open the app
# Visit: http://localhost:3000
```

Optional: Verify Gemini connectivity:
```bash
node test-gemini.js
```

## Environment Variables
- GEMINI_API_KEY: Your Google Generative AI key (optional; AI features use mock data if absent).
- PORT: Server port (optional; defaults to 3000).

Example `.env`:
```env
GEMINI_API_KEY=AIzaSyEXAMPLEKEY123456789
PORT=3000
```

## Usage Guide
- Add Subjects: Go to “Subjects”, fill in name, exam date, difficulty, and priority; click “Add”.
- Generate Plan: Open “Dashboard” — today’s tasks are auto‑created and displayed.
- Focus Mode: Click “Start Focus” on a task to begin the timer; finish to record actual duration and mark complete.
- Gamification: Watch XP, level, and title update; track your streak and daily score.
- AI Lab: Use cards to generate flashcards, sprint plans, hints, gap analysis, and cram sheets.
- AI Coach: Click “Get Full Analysis” to receive plan insights and tips.
- Settings: Adjust your daily study limit (hours).
- Life Happens: Push remaining tasks to tomorrow with one click.

## Screenshots / Demo
- Dashboard: ![Dashboard Placeholder](docs/images/dashboard.png)
- Focus Timer: ![Focus Modal Placeholder](docs/images/focus.png)
- AI Lab: ![AI Lab Placeholder](docs/images/ai-lab.png)

> Note: Replace placeholders with actual screenshots when available.

## API Endpoints
Base URL: `http://localhost:3000/api`

- Settings
  - GET `/settings` → `{ daily_limit }`
  - POST `/settings` `{ daily_limit }` → `{ success: true }`
- Subjects
  - GET `/subjects` → `[Subject]`
  - POST `/subjects` `{ name, difficulty, priority, exam_date }` → `{ id }`
  - DELETE `/subjects/:id` → `{ success: true }` (also deletes related tasks)
- Plan & Tasks
  - GET `/plan` → today’s tasks (creates if missing)
  - PUT `/tasks/:id` `{ status, actualDuration }` → `{ success: true }`
  - POST `/reschedule` → `{ success: true, message }`
- Stats
  - GET `/stats` → `{ todayScore, streak, xp, level, title }`
- AI Coach & Lab (Gemini with offline fallbacks)
  - GET `/explain` → `{ summary, tips[] }`
  - POST `/quiz` `{ subject, difficulty }` → `[{ question, answer }]`
  - POST `/ai/flashcards` `{ topic, count }` → `[{ front, back }]`
  - POST `/ai/sprint-plan` `{ goal, hours }` → `{ summary, blocks[] }`
  - POST `/ai/hint` `{ question }` → `{ text }`
  - POST `/ai/gap-analysis` `{ subjects:[{ name }] }` → `{ summary, gaps[] }`
  - POST `/ai/cram-sheet` `{ topic }` → `{ topic, bullets[] }`
  - POST `/ai/explain-concept` `{ topic, subject }` → `{ text }`
  - POST `/ai/mnemonic` `{ topic, subject }` → `{ text }`

## Project Structure
```
.
├─ database.js                # SQLite bootstrap & table creation
├─ package.json               # Dependencies and scripts
├─ server.js                  # Express server and API routes
├─ test-gemini.js             # Gemini connectivity test
├─ public/
│  ├─ index.html              # UI layout and modals
│  ├─ script.js               # SPA logic, fetch calls, timers, AI Lab
│  └─ style.css               # Theming and responsive styles
└─ services/
   ├─ aiService.js            # Gemini calls + JSON cleaning + stable fallbacks
   ├─ dbService.js            # Promisified DB helpers
   ├─ planService.js          # Daily plan generation (weights + distribution)
   └─ statsService.js         # XP/level/title, streak, daily score updates
```

## Performance & Optimization
- Efficient Planning: Proportional time distribution with 30‑minute rounding reduces fragmentation.
- Caching: AI explanations cached per day in `ai_cache` to minimize network calls.
- Lean Frontend: Vanilla JS and static assets keep load times low and dependencies minimal.
- Minimal Overhead: SQLite local file storage for fast read/writes without external services.

## Security
- Secrets Management: `GEMINI_API_KEY` loaded via `dotenv` and never committed.
- CORS: Enabled intentionally for local development; tighten for production.
- Input Handling: JSON parsing via `body-parser`; recommend adding validation before production.
- Attack Surface: No user auth included; add authentication/authorization when multi‑user support is needed.

## Roadmap
- Authentication & Profiles: Multi‑user support with secure sessions.
- Cloud & Docker: Containerize and deploy to managed platforms.
- Notifications: Reminders for upcoming exams and overdue tasks.
- Analytics: Deeper insights into focus patterns and time‑on‑task.
- Import/Export: Backup and restore plans, stats, and subjects.
- Accessibility: Enhanced keyboard navigation and ARIA labeling.
- Testing: Unit/integration tests for services and routes.

## Contribution
Contributions are welcome!  
1. Fork the repo and create a feature branch:
   ```bash
   git checkout -b feat/your-feature
   ```
2. Make changes with clear, small commits (consider Conventional Commits).
3. Open a Pull Request with a descriptive title and checklist.
4. Ensure CI/linting passes (if configured) and add documentation where useful.

## License
MIT License — feel free to use and adapt.  
If a different license is desired, update this section accordingly.

## Closing Notes
StudyAI is built to turn study plans into progress. Whether you’re prepping for finals or learning something new, this app helps you focus on what matters most — consistently. If you find it useful, consider sharing it, using it in a hackathon, or showcasing it on your resume.