# SRMS — Student Result Management System

Final Year Project. This repository contains the **web application** (Next.js).
AI modules are developed separately and will integrate through APIs later.

## Status: Phase 2 (database) complete

- Phase 1: project setup, design system, layouts and page structure.
- Phase 2: Supabase schema, Row Level Security, typed clients and a service layer.
  Setup guide: [PHASE-2-SETUP.md](PHASE-2-SETUP.md).

Not built yet (no fake versions exist): authentication, route protection and real
data on the dashboards. Dashboards show empty states until Phase 3 and later.

## Tech stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 ·
Supabase (`@supabase/supabase-js`, `@supabase/ssr`) · PostgreSQL (via Supabase) ·
Lucide React · Recharts

## Run locally

Requires Node.js 20+ and npm.

```bash
npm install
cp .env.example .env.local   # fill in Supabase values (not needed to view the UI)
npm run dev                  # http://localhost:3000
```

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`, `npm run db:verify`
(checks your Supabase connection; see PHASE-2-SETUP.md).

## Routes

| Route | Page |
| --- | --- |
| `/login` | Sign-in (validation only; sign-in not connected) |
| `/admin`, `/teacher`, `/student` | Role dashboards (layout only) |
| `/admin/profile`, `/teacher/profile`, `/student/profile` | Profile |
| anything else | 404 page |

The dashboards are open to anyone until Phase 3 adds authentication.

## Structure

```
src/
  app/          Routes, layouts, global styles, fonts
  components/   Reusable UI (ui/), app frame (layout/), charts (charts/)
  features/     Feature modules (auth, admin, teacher, student, profile, dashboard)
  hooks/        Shared React hooks
  lib/          Utilities, constants, Supabase client helpers
  services/     Data-access layer (students, teachers, classes, subjects, exams, marks, results)
  types/        Shared TypeScript types
public/         Static assets
supabase/       SQL migrations and the RLS test
scripts/        Helper scripts (db:verify)
```

## Environment variables

See `.env.example`. Never commit `.env.local`. The service-role key, when
added, must stay server-side (no `NEXT_PUBLIC_` prefix).

## Fonts

Inter and Plus Jakarta Sans are self-hosted in `src/app/fonts` (SIL Open Font
License) so builds do not need network access to Google Fonts.


## Phase 3
Dashboards are protected by Supabase Auth and roles. See `PHASE-3-SETUP.md`. Scripts: `npm test`, `npm run type-check`.
