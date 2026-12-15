# Phase 3 — Authentication & Student Module: setup and testing

## 1. One-time Supabase settings
1. **Authentication → Providers → Email → turn OFF "Allow new users to sign up".**
   The signup trigger creates students by default, so open sign-up would let anyone get a student account.
2. Create users in **Authentication → Users → Add user** (tick *Auto Confirm*).
3. A new user becomes a `student`. To make an admin or teacher, run in the SQL Editor
   (replace the email and role):
   ```sql
   update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"teacher"}' where email = 'teacher@example.com';
   update public.profiles set role = 'teacher' where email = 'teacher@example.com';
   ```
4. For a student to see data, add a row in `student_enrollments` (class, section, academic year, roll no.),
   and publish an exam (`exams.results_published = true`) with `exam_subjects`, `marks`, `results`.

## 2. Automated checks (run locally)
```
npm run type-check
npm run lint
npm test                      # route/redirect rules
npm run build
```
Database isolation test: paste `supabase/tests/student_portal_isolation.sql` into the SQL Editor
(after the two migrations). It rolls back; success reads `STUDENT ISOLATION PASSED`.

## 3. Manual checklist
- Signed out: `/admin`, `/teacher`, `/student/*` redirect to `/login`.
- Wrong password shows "Invalid email or password."
- Student login lands on `/student`; opening `/admin` or `/teacher` sends you back to `/student`.
- Sign out, then press Back: protected pages redirect to login.
- Deactivated user (`profiles.is_active = false`) is rejected.
- Profile: only phone, date of birth and gender can be saved.
- Results show only published exams; Attendance shows an empty state (no attendance table yet).

## 4. Known limits
- No grading scale is defined: GPA shows only a stored `results.gpa`; CGPA is not calculated.
- No attendance table exists, so attendance is not shown.
- Students cannot read teachers, so teacher names are not on the courses page.
- No self sign-up, password reset or admin account creation in this phase.
