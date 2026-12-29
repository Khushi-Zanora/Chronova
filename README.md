# CHRONOVA — Personal Productivity & Time Management Platform

**Tagline:** Make Every Hour Count.

CHRONOVA is a full-stack MERN Personal Productivity Command Center for managing tasks, live deadline countdowns, goals, projects, habits, focus sessions, analytics, gamified rewards, reminders, and AI-assisted planning.

---

## Architecture

- **`server/`** — Node.js (ESM), Express.js, MongoDB + Mongoose, JWT access tokens + rotating SHA-256-hashed `httpOnly` refresh cookies, Zod validation, Helmet, CORS, rate limiting, periodic reminder scheduler.
- **`client/`** — React 18, Vite (route-level code splitting + manual vendor chunks), Tailwind CSS, shadcn/ui components, React Router, Zustand, Axios (silent refresh queue), Recharts, React Hook Form + Zod, Lucide React, date-fns, Sonner toasts, global `ErrorBoundary`.

---

## All 6 Development Phases Complete

- [x] **Phase 1:** Monorepo architecture, 14 Mongoose schemas, JWT auth with rotating refresh tokens, category CRUD, real dashboard overview API, Dark/Light design system, responsive shell, Login/Register, Dashboard Command Center, Settings & Profile.
- [x] **Phase 2:** Task Management (List/Grid/Kanban, subtasks, dependencies, recurrence, reminders), live Countdown Center, Goals & Projects (auto-progress & milestones), Habits & Daily Routines (automatic streak engine & 7-day grid).
- [x] **Phase 3:** Timestamp-based Focus Timer (refresh-safe, pause/resume/finish, unassigned tagging, manual entry), Calendar & Timeline (day/week/month + upcoming roadmap), Analytics (bars, donuts, period comparison) & CSV Export.
- [x] **Phase 4:** Chronova Rewards (atomic & idempotent XP/coins ledger, configurable point rates, auto-unlocked achievements, Custom Reward Shop with atomic concurrent redemption guard).
- [x] **Phase 5:** AI Productivity Assistant (server-side provider adapter, deterministic overload analyzer, explicit Apply/Edit/Reject workflow), backend Reminder Scheduler + In-App & Browser Notifications.
- [x] **Phase 6:** Route-level code splitting, vendor chunking, global React `ErrorBoundary`, unused file cleanup, security audit, and complete API documentation.

---

## Prerequisites

- Node.js 20+ (verified on v24)
- MongoDB 7+ (local service, MongoDB Atlas, or Docker via `docker-compose.yml`)

---

## Quick Start

### 1. Start MongoDB (optional Docker)

```bash
docker compose up -d mongodb
```

### 2. Configure Environment Variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set strong random values (32+ chars) for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` in `server/.env`.

### 3. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 4. Run in Development

Terminal 1 (Backend API on `http://localhost:5000`):

```bash
npm run dev:server
```

Terminal 2 (Frontend app on `http://localhost:5173`):

```bash
npm run dev:client
```

### 5. Run Full Automated Backend Test Suite

Runs against isolated `mongodb-memory-server` (27 tests across Phases 1–5):

```bash
npm run test:server
```

### 6. Production Build

```bash
npm run build
```

---

## Optional AI Provider Configuration (`server/.env`)

CHRONOVA never fabricates AI responses and never exposes keys to the browser. When `AI_API_KEY` is omitted, the AI Assistant page clearly shows setup instructions while the deterministic live workload/overload analyzer continues working normally.

```env
AI_PROVIDER=openai
AI_API_KEY=your_server_side_api_key
AI_MODEL=gpt-4o-mini
AI_BASE_URL=https://api.openai.com/v1
```

Any OpenAI-compatible chat completions provider (OpenAI, Groq, Together, OpenRouter, local Ollama) works via `AI_BASE_URL`.

---

## Database Collections (14)

`users`, `categories`, `tasks`, `goals`, `projects`, `habits`, `habitcompletions`, `focussessions`, `notifications`, `rewardtransactions`, `customrewards`, `achievements`, `userachievements`, `airecommendations`.

---

## REST API Reference (`/api`)

| Module | Endpoints | Auth |
|---|---|---|
| Health | `GET /health` | Public |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/profile`, `PATCH /auth/preferences`, `PATCH /auth/password` | Public / Bearer |
| Categories | `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` | Bearer |
| Dashboard | `GET /dashboard/overview` | Bearer |
| Tasks | `GET /tasks`, `POST /tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `POST /tasks/:id/complete`, `POST /tasks/:id/reopen`, `DELETE /tasks/:id`, `POST /tasks/:id/subtasks`, `PATCH /tasks/:id/subtasks/:subtaskId`, `DELETE /tasks/:id/subtasks/:subtaskId` | Bearer |
| Goals | `GET /goals`, `POST /goals`, `PATCH /goals/:id`, `DELETE /goals/:id`, `POST /goals/:id/milestones`, `PATCH /goals/:id/milestones/:milestoneId`, `DELETE /goals/:id/milestones/:milestoneId` | Bearer |
| Projects | `GET /projects`, `POST /projects`, `PATCH /projects/:id`, `DELETE /projects/:id` | Bearer |
| Habits | `GET /habits`, `POST /habits`, `PATCH /habits/:id`, `DELETE /habits/:id`, `POST /habits/:id/toggle` | Bearer |
| Focus | `GET /focus`, `POST /focus/start`, `POST /focus/manual`, `POST /focus/:id/pause`, `POST /focus/:id/resume`, `POST /focus/:id/finish`, `POST /focus/:id/cancel`, `PATCH /focus/:id/assign`, `DELETE /focus/:id` | Bearer |
| Calendar | `GET /calendar?startDate=...&endDate=...` | Bearer |
| Analytics | `GET /analytics?range=7d\|14d\|30d\|90d`, `GET /analytics/export?type=tasks\|focus\|habits\|goals` | Bearer |
| Rewards | `GET /rewards`, `POST /rewards/shop`, `PATCH /rewards/shop/:id`, `DELETE /rewards/shop/:id`, `POST /rewards/shop/:id/redeem`, `PATCH /rewards/rates` | Bearer |
| AI Assistant | `GET /assistant/status`, `POST /assistant/generate`, `PATCH /assistant/recommendations/:id`, `POST /assistant/recommendations/:id/reject`, `POST /assistant/recommendations/:id/apply` | Bearer |
| Notifications | `GET /notifications`, `POST /notifications/scan`, `POST /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/:id` | Bearer |

---

## Security Checklist

- Password hashing with `bcryptjs` (cost factor 12).
- Short-lived JWT access tokens kept in memory (Zustand), never `localStorage`.
- Rotating SHA-256-hashed `httpOnly` refresh cookies with reuse detection.
- Strict `{ userId: req.userId }` scoping on every database query and mutation.
- Zod request validation on all body/query inputs.
- Helmet security headers, configured CORS origin + credentials, JSON body limit (`1mb`), and rate limiting on `/api` and `/api/auth`.
- Atomic conditional updates for coin spending & unique idempotency keys for XP/Coin awards.
- Production startup validates required env vars and enforces 32+ char JWT secrets.
- No error stack traces leaked in production responses.
