-- =====================================================================
-- SRMS Phase 2 · Migration 2 of 2 · Row Level Security
--
-- Run AFTER 20261112000001_core_schema.sql.
--
-- Model
--   * The database decides who can do what. Client-side role checks in
--     the UI are for convenience only and are never relied upon.
--   * Role is read from public.profiles via auth.uid(); deactivated
--     users have no role and therefore no access.
--   * Anonymous (signed-out) users get no table access at all.
--   * Every table has RLS enabled. A table with RLS on and no matching
--     policy denies the operation.
--
-- Summary
--   admin    full access to every table
--   teacher  read reference data; read own assignments; read the
--            enrollments, student profiles, exams and exam subjects of
--            classes/sections they are assigned; read and write marks
--            only for their own subject + class/section while the exam
--            is not locked. No access to results.
--   student  read reference data; read own profile (update contact
--            details only), own enrollments, exams of their class;
--            read own marks and results only after the exam's results
--            are published. Never any write access to academic data.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Table privileges (RLS then narrows these per row)
-- ---------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------
-- 2. Enable RLS on every table
-- ---------------------------------------------------------------------

alter table public.profiles            enable row level security;
alter table public.academic_years      enable row level security;
alter table public.classes             enable row level security;
alter table public.sections            enable row level security;
alter table public.subjects            enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.student_enrollments enable row level security;
alter table public.exams               enable row level security;
alter table public.exam_subjects       enable row level security;
alter table public.marks               enable row level security;
alter table public.results             enable row level security;

-- ---------------------------------------------------------------------
-- 3. profiles
-- ---------------------------------------------------------------------

create policy "profiles: admin full access"
  on public.profiles for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Own row; a teacher also sees the students they teach.
create policy "profiles: read own, or taught students"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or private.teacher_has_student(id)
  );

-- Own row only. Role, status, identifiers and email are protected by the
-- protect_profile_columns trigger.
create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 4. Reference data: academic_years, classes, sections, subjects
--    Readable by any active signed-in user; only admins can change it.
-- ---------------------------------------------------------------------

create policy "academic_years: admin full access"
  on public.academic_years for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "academic_years: active users read"
  on public.academic_years for select to authenticated
  using ((select private.user_role()) is not null);

create policy "classes: admin full access"
  on public.classes for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "classes: active users read"
  on public.classes for select to authenticated
  using ((select private.user_role()) is not null);

create policy "sections: admin full access"
  on public.sections for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "sections: active users read"
  on public.sections for select to authenticated
  using ((select private.user_role()) is not null);

create policy "subjects: admin full access"
  on public.subjects for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "subjects: active users read"
  on public.subjects for select to authenticated
  using ((select private.user_role()) is not null);

-- ---------------------------------------------------------------------
-- 5. teacher_assignments
-- ---------------------------------------------------------------------

create policy "teacher_assignments: admin full access"
  on public.teacher_assignments for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "teacher_assignments: teacher reads own"
  on public.teacher_assignments for select to authenticated
  using (teacher_id = (select auth.uid()) and (select private.is_teacher()));

-- ---------------------------------------------------------------------
-- 6. student_enrollments
-- ---------------------------------------------------------------------

create policy "student_enrollments: admin full access"
  on public.student_enrollments for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "student_enrollments: student reads own"
  on public.student_enrollments for select to authenticated
  using (student_id = (select auth.uid()) and (select private.is_student()));

create policy "student_enrollments: teacher reads assigned classes"
  on public.student_enrollments for select to authenticated
  using (private.teacher_assigned_to_enrollment(academic_year_id, class_id, section_id));

-- ---------------------------------------------------------------------
-- 7. exams and exam_subjects
-- ---------------------------------------------------------------------

create policy "exams: admin full access"
  on public.exams for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "exams: teacher reads assigned classes"
  on public.exams for select to authenticated
  using (private.teacher_assigned_to_class(academic_year_id, class_id));

create policy "exams: student reads own class"
  on public.exams for select to authenticated
  using (private.student_in_class(academic_year_id, class_id));

create policy "exam_subjects: admin full access"
  on public.exam_subjects for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "exam_subjects: teacher reads own subjects"
  on public.exam_subjects for select to authenticated
  using (private.teacher_teaches_exam_subject(exam_id, subject_id));

create policy "exam_subjects: student reads own class"
  on public.exam_subjects for select to authenticated
  using (private.student_in_exam(exam_id));

-- ---------------------------------------------------------------------
-- 8. marks
-- ---------------------------------------------------------------------

create policy "marks: admin full access"
  on public.marks for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "marks: teacher reads authorized"
  on public.marks for select to authenticated
  using (private.teacher_can_read_mark(exam_subject_id, student_id));

create policy "marks: teacher inserts authorized"
  on public.marks for insert to authenticated
  with check (private.teacher_can_write_mark(exam_subject_id, student_id));

create policy "marks: teacher updates authorized"
  on public.marks for update to authenticated
  using (private.teacher_can_write_mark(exam_subject_id, student_id))
  with check (private.teacher_can_write_mark(exam_subject_id, student_id));

-- Students: read-only, own marks, only once published.
create policy "marks: student reads own published"
  on public.marks for select to authenticated
  using (
    student_id = (select auth.uid())
    and (select private.is_student())
    and private.exam_subject_is_published(exam_subject_id)
  );

-- ---------------------------------------------------------------------
-- 9. results
--    Teachers deliberately have no access (see PHASE-2-SETUP.md).
-- ---------------------------------------------------------------------

create policy "results: admin full access"
  on public.results for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "results: student reads own published"
  on public.results for select to authenticated
  using (
    student_id = (select auth.uid())
    and (select private.is_student())
    and private.exam_is_published(exam_id)
  );
