# TRIO – The Agentic Event Planner

A mobile-first multi-agent AI event planning web application built with **React**, **TypeScript**, **Tailwind CSS**, **Node.js / Express**, and the **Google Gemini API** (`@google/genai`).

Three specialized AI agents collaborate to plan Indian events (college fests, workshops, birthdays, meetups) in **INR**, backed by deterministic JavaScript validation and an automated revision loop.

## Architecture

1. **Agent 1 — Mastermind (Event Strategist)**  
   Analyzes event type, date, total INR budget, and guest count. Defines assumptions, operational workstreams, timeline boundaries, and structured JSON instructions for Workhorse.
2. **Agent 2 — Workhorse (Execution Agent)**  
   Generates a chronological 24-hour schedule, itemized INR budget breakdown, preparation checklist with priorities/deadlines, and operational risk register.
3. **Independent Programmatic Validator (Deterministic JS)**  
   Independently computes INR budget totals, percentages, per-guest costs, and remaining reserves. Detects negative/invalid allocations, out-of-order timelines, exact minute-level time overlaps, and missing setup/break/cleanup blocks.
4. **Agent 3 — Devil's Advocate (Quality Auditor)**  
   Audits Workhorse's actual output alongside programmatic validation findings. Rejects flawed drafts with targeted correction instructions for up to **2 revision rounds**, and never claims a plan is verified if critical errors remain.

## File Structure

- `server.ts` — Express server mounting `/api/health`, `/api/plan/generate` (SSE stream), `/api/plan/validate`, and Vite middleware / static production `dist/`.
- `server/geminiClient.ts` — Server-side `@google/genai` client with structured JSON output and retry handling.
- `server/agents.ts` — Distinct system prompts, JSON schemas, and 2-round revision orchestration for Mastermind, Workhorse, and Devil's Advocate.
- `src/shared/types.ts` — Shared TypeScript interfaces used by both server and client.
- `src/shared/validator.ts` — Independent deterministic JavaScript validator for INR budgets, schedule overlaps, chronology, and required sections.
- `src/data/samplePlan.ts` — Clearly labelled standalone demonstration plan showcasing a 1-round revision loop.
- `src/services/planStream.ts` — Frontend Server-Sent Events (SSE) client.
- `src/components/` — Modular dashboard UI (`EventInputForm`, `AgentPipelineCards`, `PlanOverviewStrip`, `ScheduleTab`, `BudgetTab`, `ChecklistTab`, `VerificationTab`, `PrintPlanDocument`).
- `src/App.tsx` — Main responsive dashboard with mobile bottom navigation, local checklist persistence, and print/Markdown export.

## Local Development & Deployment

1. Install dependencies:
   ```bash
   npm install
   ```
2. Set `GEMINI_API_KEY` in `.env` (see `.env.example`). Never expose this key in client code.
3. Run development server (port 3000):
   ```bash
   npm run dev
   ```
4. Build and run in production:
   ```bash
   npm run build
   npm start
   ```
