# SRMS — Student Result Management System

Final Year Project. This repository contains the **web application** (Next.js).
AI modules are developed separately and will integrate through APIs later.

## Status: Phase 1 (UI foundation)

Built and verified: project setup, design system, layouts, and page structure.

Not built yet (no fake versions exist): authentication, database, real data,
role enforcement. Dashboards show empty states until Supabase is connected.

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

Other scripts: `npm run build`, `npm run lint`, `npm run typecheck`.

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
  services/     Data-access layer (empty until Phase 2)
  types/        Shared TypeScript types
public/         Static assets
```

## Environment variables

See `.env.example`. Never commit `.env.local`. The service-role key, when
added, must stay server-side (no `NEXT_PUBLIC_` prefix).

## Fonts

Inter and Plus Jakarta Sans are self-hosted in `src/app/fonts` (SIL Open Font
License) so builds do not need network access to Google Fonts.
