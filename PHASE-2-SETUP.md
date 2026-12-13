# Phase 2 setup: database and Supabase

This guide connects SRMS to a Supabase project and creates the database.
Follow the steps in order. Nothing here needs you to share a key with anyone.

**Time needed:** about 15 minutes.
**You will need:** a free Supabase account and this project running locally.

> Phase 2 builds the database only. There is still no login and the dashboards
> are still open. Both are Phase 3.

---

## 1. Create a Supabase project

1. Go to <https://supabase.com/dashboard> and sign in (GitHub sign-in is fine).
2. Click **New project**. Pick an organization (create one if asked).
3. Fill in:
   - **Name:** `srms` (anything is fine).
   - **Database password:** click *Generate a password* and store it in a
     password manager. You rarely need it, but it cannot be shown again.
   - **Region:** the one closest to you.
4. Click **Create new project** and wait 1-2 minutes until it finishes setting up.

Free projects pause after about a week without activity. If `npm run db:verify`
later says it cannot connect, open the dashboard and click **Restore project**.

## 2. Find your Supabase URL and publishable key

Open your project, then click the **Connect** button at the top of the
dashboard. The dialog shows:

- **Project URL**, like `https://abcdefghijklmnop.supabase.co`
- **Publishable key**, starting with `sb_publishable_`

You can also find keys under **Project Settings -> API Keys**.

| Key | Looks like | Safe in this app? |
| --- | --- | --- |
| **Publishable** | `sb_publishable_...` | **Yes.** Designed for browsers; Row Level Security protects the data. |
| Legacy **anon** | long `eyJ...` text | Yes. Older name for the same thing. Works too. |
| **Secret** | `sb_secret_...` | **No, never.** Bypasses all security. Server-only. |
| Legacy **service_role** | long `eyJ...` text | **No, never.** Same as the secret key. |

Phase 2 uses only the URL and the publishable key. You do not need the secret
key yet. If you ever paste a secret key somewhere public by accident, rotate it
in the dashboard straight away.

([Supabase: API keys](https://supabase.com/docs/guides/api/API-keys))

## 3. Configure `.env.local`

In the project folder:

```bash
cp .env.example .env.local        # Windows (PowerShell): copy .env.example .env.local
```

Open `.env.local` in your editor and replace the two placeholders:

```
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxx
```

Rules:

- `.env.local` is git-ignored. Do not commit it or paste it into chats.
- No quotes and no spaces around `=`.
- Restart `npm run dev` after changing it.
- Only `NEXT_PUBLIC_` values reach the browser. Anything else stays on the server.

## 4. Run the SQL migrations

Run the two files **in this order**, each as its own query.

1. In the dashboard open **SQL Editor** and click **New query**.
2. Open `supabase/migrations/20261112000001_core_schema.sql` on your computer,
   copy **all** of it, paste it into the editor, and click **Run**.
   Expected: *Success. No rows returned.*
3. Click **New query** again. Do the same with
   `supabase/migrations/20261112000002_rls_policies.sql`.
   Expected: *Success. No rows returned.*

If a run fails, read the error. Do not run the file again until you understand it,
because some statements (such as `create table`) fail if repeated. If you need to
start over on a project with no data, the simplest route is **Project Settings ->
General -> Delete project** and creating a fresh one.

Neither file deletes anything or inserts sample data.

Then check: **Table Editor** should list 11 tables (`profiles`, `academic_years`,
`classes`, `sections`, `subjects`, `teacher_assignments`, `student_enrollments`,
`exams`, `exam_subjects`, `marks`, `results`), each with an **RLS enabled** badge.

## 5. Verify the database connection

```bash
npm run db:verify
```

Every line should say `PASS`. It checks that:

- `.env.local` is filled in and the URL is valid,
- you did not put a secret key in a public variable,
- the app can reach Supabase and the migrations are applied,
- signed-out visitors are blocked from all 11 tables.

If something fails, the line underneath tells you what to do.

Expected output when everything is right:

```
  PASS  Project URL looks valid (xxxx.supabase.co)
  PASS  Key is a publishable key
  PASS  Database reachable and migrations applied (server time ...)
  PASS  profiles: signed-out access is blocked
  ... (one PASS line for each of the 11 tables)

All checks passed. ...
```

## 6. Test the RLS policies

The test creates its own temporary users and data, checks what each role can
and cannot do, then **rolls everything back**. It needs no accounts and leaves
nothing behind.

1. **SQL Editor -> New query.**
2. Paste all of `supabase/tests/rls_verification.sql` and click **Run**.
3. Success: the result shows `RLS VERIFICATION PASSED: every check succeeded and all test data was rolled back`.
4. Failure: you get an error starting with `FAIL` that names the check. Nothing
   is saved in that case either.

It covers: signed-out visitors, student isolation, teacher access limited to
assigned classes/sections/subjects, teachers blocked from other sections and
subjects, locked exams, students unable to change marks or results, hidden
results until published, protection against students making themselves admin,
and deactivated users.

You can also open **Advisors -> Security** in the dashboard. It should report no
tables without RLS.

---

## Creating your first admin (optional now, needed in Phase 3)

Self-signup users are always created as **students**. The role can only be set
by someone with dashboard or server access. To make an admin:

1. **Authentication -> Users -> Add user -> Create new user.** Enter an email and
   password and tick *Auto Confirm User*.
2. **SQL Editor**, run this with your email:

```sql
update auth.users
   set raw_app_meta_data = raw_app_meta_data || '{"role": "admin"}'
 where email = 'you@example.com';

update public.profiles set role = 'admin' where email = 'you@example.com';
```

(Both lines are there on purpose. The first keeps the Auth record consistent,
the second changes the profile, which is what the app reads.)

---

## What Phase 2 contains

```
supabase/migrations/…0001_core_schema.sql   tables, constraints, indexes, triggers, helpers
supabase/migrations/…0002_rls_policies.sql  Row Level Security
supabase/tests/rls_verification.sql         RLS test (rolls back)
scripts/verify-db.mjs                       npm run db:verify
src/types/database.ts                       database types
src/lib/supabase/{config,client,server}.ts  typed browser and server clients
src/services/*.ts                           data-access functions
```

### Optional: regenerate types from your live database

`src/types/database.ts` is hand-written to match the SQL. To compare with
Supabase's own generator:

```bash
npx supabase login
npx supabase gen types typescript --project-id YOUR_PROJECT_REF > src/types/database.generated.ts
```

Your project reference is the first part of the project URL.

---

## Decisions I made that you should confirm

The brief did not settle these, so I chose the safest option. Each is easy to change.

1. **Classes and sections, not departments and semesters.** You listed
   `classes` and `sections`, which suits a school. The Phase 1 sidebar says
   "Departments", and a university usually has departments, programs and
   semesters. **Is SRMS for a school or a university?** If a university, the
   schema should change now, before more code depends on it.
2. **Students see marks and results only after the exam is published.** An admin
   switches `results_published` on per exam. Teachers cannot publish.
3. **Teachers have no access to the `results` table.** They see and enter marks
   only. Say so if teachers should see results of their own subject.
4. **Teachers can only enter marks while the exam is not locked.** An admin
   locks an exam with `marks_locked`. Admins can still edit locked marks.
5. **Teachers cannot delete marks,** only add or correct them. Admins can delete.
6. **A student takes every subject listed for their class's exam.** There is no
   per-student subject selection (electives).
7. **One enrollment per student per academic year.**
8. **Grades and GPA are not calculated yet.** The `results` table stores
   `grade` and `gpa` but nothing fills them. I need your grading scale (for
   example 90-100 = A+, 4.0) and your CGPA rule before Phase 6.
9. **Roles come from the server, never from the sign-up form.** Anyone can sign
   up as a student at most.
10. **Creating student and teacher accounts happens in Phase 3.** It needs the
    Supabase secret key on the server, which Phase 2 deliberately does not use.

---

## What was and was not tested

Tested (on PostgreSQL 18.6 via PGlite, with a minimal stand-in for Supabase's
`auth` schema and roles): both migrations apply cleanly, and all 83 RLS checks
pass. A deliberately weakened policy was caught by the tests. The migrations
use only features available in PostgreSQL 15+, which is what Supabase runs.

Not tested, because it needs your real Supabase project: running the SQL in the
dashboard's SQL Editor, `npm run db:verify` against a live project, and the
service functions against a live database (they are type-checked only). The
steps above exist so you can confirm those yourself. If anything behaves
differently on your project, send me the error message (never your keys).

## Troubleshooting

| Message | Meaning |
| --- | --- |
| `Supabase settings not found` | `.env.local` is missing or still has placeholders. |
| `Connected, but the SRMS migrations are not applied` | Run step 4. |
| `fetch failed` | Wrong URL, no internet, or the project is paused. |
| `permission denied for table …` inside the app | Expected for signed-out users. Real sign-in arrives in Phase 3. |
| `relation "…" already exists` | A migration was already run. Do not run it twice. |
