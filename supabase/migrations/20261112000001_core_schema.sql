-- =====================================================================
-- SRMS Phase 2 · Migration 1 of 2 · Core schema
--
-- Creates: enum, tables, constraints, indexes, triggers, security
-- helper functions and the auth.users -> profiles link.
-- Row Level Security is enabled in migration 2.
--
-- Safe to read first: this file creates objects only; it contains no
-- DROP statements and inserts no sample data.
-- Requires PostgreSQL 15+ (Supabase default).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Schemas and enum
-- ---------------------------------------------------------------------

-- "private" holds security helper functions. It is not exposed through
-- the Supabase API (only the "public" schema is), so these functions
-- cannot be called remotely.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create type public.user_role as enum ('admin', 'teacher', 'student');

-- ---------------------------------------------------------------------
-- 1. Generic trigger: keep updated_at current
-- ---------------------------------------------------------------------

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------

-- profiles: one row per Supabase Auth user; holds the role.
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  role             public.user_role not null default 'student',
  full_name        text not null check (char_length(btrim(full_name)) > 0),
  email            text,
  phone            text,
  avatar_url       text,
  date_of_birth    date,
  gender           text check (gender in ('male', 'female', 'other')),
  registration_no  text unique,   -- students only
  employee_no      text unique,   -- teachers only
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint profiles_registration_no_students_only
    check (registration_no is null or role = 'student'),
  constraint profiles_employee_no_teachers_only
    check (employee_no is null or role = 'teacher')
);

create table public.academic_years (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,              -- e.g. '2026-2027'
  start_date  date not null,
  end_date    date not null,
  is_current  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint academic_years_dates_valid check (end_date > start_date)
);

-- Only one academic year may be flagged current.
create unique index academic_years_one_current
  on public.academic_years (is_current) where is_current;

create table public.classes (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique,             -- e.g. 'Grade 10'
  description  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint classes_name_not_blank check (char_length(btrim(name)) > 0)
);

create table public.sections (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete restrict,
  name        text not null,                     -- e.g. 'A'
  capacity    integer check (capacity > 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint sections_name_not_blank check (char_length(btrim(name)) > 0),
  constraint sections_class_name_unique unique (class_id, name),
  -- Lets other tables prove "this section belongs to this class".
  constraint sections_id_class_unique unique (id, class_id)
);

create table public.subjects (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,            -- e.g. 'MATH101'
  name          text not null,
  description   text,
  credit_hours  numeric(3, 1) check (credit_hours > 0),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint subjects_code_not_blank check (char_length(btrim(code)) > 0),
  constraint subjects_name_not_blank check (char_length(btrim(name)) > 0)
);

-- Which teacher teaches which subject to which class (and section).
-- section_id NULL means "all sections of the class".
create table public.teacher_assignments (
  id                uuid primary key default gen_random_uuid(),
  teacher_id        uuid not null references public.profiles (id) on delete cascade,
  academic_year_id  uuid not null references public.academic_years (id) on delete restrict,
  class_id          uuid not null references public.classes (id) on delete restrict,
  section_id        uuid,
  subject_id        uuid not null references public.subjects (id) on delete restrict,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint teacher_assignments_section_fk
    foreign key (section_id, class_id)
    references public.sections (id, class_id) on delete restrict,
  constraint teacher_assignments_unique
    unique nulls not distinct
    (teacher_id, academic_year_id, class_id, section_id, subject_id)
);

-- Which class/section a student belongs to in a given academic year.
create table public.student_enrollments (
  id                uuid primary key default gen_random_uuid(),
  student_id        uuid not null references public.profiles (id) on delete restrict,
  academic_year_id  uuid not null references public.academic_years (id) on delete restrict,
  class_id          uuid not null references public.classes (id) on delete restrict,
  section_id        uuid,
  roll_no           text,
  status            text not null default 'active'
                    check (status in ('active', 'promoted', 'withdrawn', 'graduated')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint student_enrollments_section_fk
    foreign key (section_id, class_id)
    references public.sections (id, class_id) on delete restrict,
  -- A student is enrolled in at most one class per academic year.
  constraint student_enrollments_student_year_unique
    unique (student_id, academic_year_id)
);

-- Roll numbers are unique within a class/section/year.
create unique index student_enrollments_roll_no_unique
  on public.student_enrollments (academic_year_id, class_id, section_id, roll_no)
  nulls not distinct
  where roll_no is not null;

create table public.exams (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,              -- e.g. 'Midterm'
  exam_type          text not null default 'other'
                     check (exam_type in ('midterm', 'final', 'quiz', 'assignment', 'practical', 'other')),
  academic_year_id   uuid not null references public.academic_years (id) on delete restrict,
  class_id           uuid not null references public.classes (id) on delete restrict,
  start_date         date,
  end_date           date,
  marks_locked       boolean not null default false,   -- teachers cannot edit marks when true
  results_published  boolean not null default false,   -- students can see marks/results when true
  published_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint exams_name_not_blank check (char_length(btrim(name)) > 0),
  constraint exams_dates_valid check (end_date is null or start_date is null or end_date >= start_date),
  constraint exams_unique_name unique (academic_year_id, class_id, name)
);

-- Which subjects an exam covers, with their maximum and passing marks.
create table public.exam_subjects (
  id             uuid primary key default gen_random_uuid(),
  exam_id        uuid not null references public.exams (id) on delete cascade,
  subject_id     uuid not null references public.subjects (id) on delete restrict,
  total_marks    numeric(6, 2) not null check (total_marks > 0),
  passing_marks  numeric(6, 2) not null check (passing_marks >= 0),
  exam_date      date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint exam_subjects_unique unique (exam_id, subject_id),
  constraint exam_subjects_passing_within_total check (passing_marks <= total_marks)
);

-- One row per student per exam subject.
create table public.marks (
  id               uuid primary key default gen_random_uuid(),
  exam_subject_id  uuid not null references public.exam_subjects (id) on delete restrict,
  student_id       uuid not null references public.profiles (id) on delete restrict,
  marks_obtained   numeric(6, 2) check (marks_obtained >= 0),
  is_absent        boolean not null default false,
  remarks          text,
  entered_by       uuid references public.profiles (id) on delete set null,
  updated_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint marks_unique unique (exam_subject_id, student_id),
  constraint marks_absent_has_no_marks check (not (is_absent and marks_obtained is not null))
);

-- Aggregated result per student per exam. Filled in by Phase 6 logic.
-- The grading scale is not decided yet, so grade/gpa are free values.
create table public.results (
  id                uuid primary key default gen_random_uuid(),
  exam_id           uuid not null references public.exams (id) on delete restrict,
  student_id        uuid not null references public.profiles (id) on delete restrict,
  total_marks       numeric(8, 2) not null check (total_marks >= 0),
  obtained_marks    numeric(8, 2) not null check (obtained_marks >= 0),
  percentage        numeric(5, 2) not null check (percentage between 0 and 100),
  grade             text,
  gpa               numeric(4, 2) check (gpa >= 0),
  result_status     text not null default 'incomplete'
                    check (result_status in ('pass', 'fail', 'withheld', 'incomplete')),
  remarks           text,
  generated_at      timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint results_unique unique (exam_id, student_id),
  constraint results_obtained_within_total check (obtained_marks <= total_marks)
);

-- ---------------------------------------------------------------------
-- 3. Indexes (foreign keys and common filters)
-- ---------------------------------------------------------------------

create index profiles_role_idx                  on public.profiles (role);
create index profiles_email_idx                 on public.profiles (lower(email));
create index teacher_assignments_teacher_idx    on public.teacher_assignments (teacher_id);
create index teacher_assignments_class_idx      on public.teacher_assignments (class_id, academic_year_id);
create index teacher_assignments_section_idx    on public.teacher_assignments (section_id);
create index teacher_assignments_subject_idx    on public.teacher_assignments (subject_id);
create index teacher_assignments_year_idx       on public.teacher_assignments (academic_year_id);
create index student_enrollments_class_idx      on public.student_enrollments (class_id, academic_year_id);
create index student_enrollments_section_idx    on public.student_enrollments (section_id);
create index student_enrollments_year_idx       on public.student_enrollments (academic_year_id);
create index exams_class_idx                    on public.exams (class_id, academic_year_id);
create index exams_year_idx                     on public.exams (academic_year_id);
create index exam_subjects_subject_idx          on public.exam_subjects (subject_id);
create index marks_student_idx                  on public.marks (student_id);
create index marks_entered_by_idx               on public.marks (entered_by);
create index results_student_idx                on public.results (student_id);

-- ---------------------------------------------------------------------
-- 4. Security helper functions (used by RLS policies and triggers)
--    These run as their owner so they can read profiles/assignments
--    without recursing into RLS. They only ever answer questions about
--    the *calling* user (auth.uid()).
-- ---------------------------------------------------------------------

-- Role of the signed-in user, or NULL when signed out or deactivated.
create function private.user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.is_active
$$;

create function private.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$ select coalesce((select private.user_role()) = 'admin', false) $$;

create function private.is_teacher()
returns boolean
language sql
stable
set search_path = ''
as $$ select coalesce((select private.user_role()) = 'teacher', false) $$;

create function private.is_student()
returns boolean
language sql
stable
set search_path = ''
as $$ select coalesce((select private.user_role()) = 'student', false) $$;

-- Teacher is assigned (any subject/section) to this class in this year.
create function private.teacher_assigned_to_class(
  p_academic_year_id uuid,
  p_class_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_teacher() and exists (
    select 1
    from public.teacher_assignments ta
    where ta.teacher_id = (select auth.uid())
      and ta.academic_year_id = p_academic_year_id
      and ta.class_id = p_class_id
  )
$$;

-- Teacher is assigned to the class/section an enrollment belongs to.
create function private.teacher_assigned_to_enrollment(
  p_academic_year_id uuid,
  p_class_id uuid,
  p_section_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_teacher() and exists (
    select 1
    from public.teacher_assignments ta
    where ta.teacher_id = (select auth.uid())
      and ta.academic_year_id = p_academic_year_id
      and ta.class_id = p_class_id
      and (ta.section_id is null or ta.section_id = p_section_id)
  )
$$;

-- Teacher teaches at least one class/section this student is enrolled in.
create function private.teacher_has_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_teacher() and exists (
    select 1
    from public.student_enrollments se
    join public.teacher_assignments ta
      on ta.academic_year_id = se.academic_year_id
     and ta.class_id = se.class_id
     and (ta.section_id is null or ta.section_id = se.section_id)
    where se.student_id = p_student_id
      and ta.teacher_id = (select auth.uid())
  )
$$;

-- Teacher is assigned this subject for the exam's class and year.
create function private.teacher_teaches_exam_subject(
  p_exam_id uuid,
  p_subject_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_teacher() and exists (
    select 1
    from public.exams ex
    join public.teacher_assignments ta
      on ta.academic_year_id = ex.academic_year_id
     and ta.class_id = ex.class_id
     and ta.subject_id = p_subject_id
    where ex.id = p_exam_id
      and ta.teacher_id = (select auth.uid())
  )
$$;

-- Teacher may READ this student's mark: they teach the exam's subject to
-- the student's class/section.
create function private.teacher_can_read_mark(
  p_exam_subject_id uuid,
  p_student_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_teacher() and exists (
    select 1
    from public.exam_subjects es
    join public.exams ex on ex.id = es.exam_id
    join public.student_enrollments se
      on se.student_id = p_student_id
     and se.academic_year_id = ex.academic_year_id
     and se.class_id = ex.class_id
    join public.teacher_assignments ta
      on ta.academic_year_id = ex.academic_year_id
     and ta.class_id = ex.class_id
     and ta.subject_id = es.subject_id
     and (ta.section_id is null or ta.section_id = se.section_id)
    where es.id = p_exam_subject_id
      and ta.teacher_id = (select auth.uid())
  )
$$;

-- Same as above, and the exam's marks must not be locked.
create function private.teacher_can_write_mark(
  p_exam_subject_id uuid,
  p_student_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.teacher_can_read_mark(p_exam_subject_id, p_student_id)
     and exists (
       select 1
       from public.exam_subjects es
       join public.exams ex on ex.id = es.exam_id
       where es.id = p_exam_subject_id
         and not ex.marks_locked
     )
$$;

-- Student is enrolled in this class/year.
create function private.student_in_class(
  p_academic_year_id uuid,
  p_class_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_student() and exists (
    select 1
    from public.student_enrollments se
    where se.student_id = (select auth.uid())
      and se.academic_year_id = p_academic_year_id
      and se.class_id = p_class_id
  )
$$;

-- Student is enrolled in the class this exam belongs to.
create function private.student_in_exam(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_student() and exists (
    select 1
    from public.exams ex
    join public.student_enrollments se
      on se.academic_year_id = ex.academic_year_id
     and se.class_id = ex.class_id
    where ex.id = p_exam_id
      and se.student_id = (select auth.uid())
  )
$$;

create function private.exam_is_published(p_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select ex.results_published from public.exams ex where ex.id = p_exam_id),
    false
  )
$$;

create function private.exam_subject_is_published(p_exam_subject_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select ex.results_published
     from public.exam_subjects es
     join public.exams ex on ex.id = es.exam_id
     where es.id = p_exam_subject_id),
    false
  )
$$;

-- ---------------------------------------------------------------------
-- 5. Integrity triggers
-- ---------------------------------------------------------------------

-- A column must point at a profile with a specific role.
-- Usage: execute function private.require_profile_role('teacher_id', 'teacher')
create function private.require_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_column text := tg_argv[0];
  v_role   public.user_role := tg_argv[1]::public.user_role;
  v_id     uuid := (to_jsonb(new) ->> v_column)::uuid;
begin
  if not exists (
    select 1 from public.profiles p where p.id = v_id and p.role = v_role
  ) then
    raise exception '% must reference a profile with role "%"', v_column, v_role
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

-- Marks: the value must fit the exam subject, the student must be
-- enrolled in the exam's class, and who-entered-it is recorded.
create function private.marks_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total_marks numeric;
  v_year        uuid;
  v_class       uuid;
begin
  select es.total_marks, ex.academic_year_id, ex.class_id
    into v_total_marks, v_year, v_class
  from public.exam_subjects es
  join public.exams ex on ex.id = es.exam_id
  where es.id = new.exam_subject_id;

  if new.marks_obtained is not null and new.marks_obtained > v_total_marks then
    raise exception 'marks_obtained (%) exceeds total marks (%)',
      new.marks_obtained, v_total_marks
      using errcode = 'check_violation';
  end if;

  if not exists (
    select 1 from public.student_enrollments se
    where se.student_id = new.student_id
      and se.academic_year_id = v_year
      and se.class_id = v_class
  ) then
    raise exception 'student is not enrolled in the class this exam belongs to'
      using errcode = 'check_violation';
  end if;

  if tg_op = 'INSERT' then
    new.entered_by := coalesce((select auth.uid()), new.entered_by);
    new.updated_by := null;
  else
    new.entered_by := old.entered_by;
    new.updated_by := (select auth.uid());
  end if;

  return new;
end;
$$;

-- Exams: keep published_at in step with results_published.
create function private.exams_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.results_published then
    if tg_op = 'INSERT' or not old.results_published then
      new.published_at := now();
    end if;
  else
    new.published_at := null;
  end if;
  return new;
end;
$$;

-- Profiles: only admins (or trusted backend code with no signed-in user,
-- such as the SQL editor) may change role, status, identifiers or email.
create function private.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not (select private.is_admin()) then
    if new.id is distinct from old.id
       or new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.registration_no is distinct from old.registration_no
       or new.employee_no is distinct from old.employee_no
       or new.email is distinct from old.email then
      raise exception 'you are not allowed to change protected profile fields'
        using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end;
$$;

-- updated_at on every table that has it
create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.academic_years
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.classes
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.sections
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.subjects
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.teacher_assignments
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.student_enrollments
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.exams
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.exam_subjects
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.marks
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.results
  for each row execute function private.set_updated_at();

-- role guards
create trigger require_teacher_role
  before insert or update of teacher_id on public.teacher_assignments
  for each row execute function private.require_profile_role('teacher_id', 'teacher');
create trigger require_student_role
  before insert or update of student_id on public.student_enrollments
  for each row execute function private.require_profile_role('student_id', 'student');
create trigger require_student_role
  before insert or update of student_id on public.marks
  for each row execute function private.require_profile_role('student_id', 'student');
create trigger require_student_role
  before insert or update of student_id on public.results
  for each row execute function private.require_profile_role('student_id', 'student');

-- data guards
create trigger marks_before_write
  before insert or update on public.marks
  for each row execute function private.marks_before_write();
create trigger exams_before_write
  before insert or update on public.exams
  for each row execute function private.exams_before_write();
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function private.protect_profile_columns();

-- ---------------------------------------------------------------------
-- 6. Link Supabase Auth users to profiles
-- ---------------------------------------------------------------------

-- Every new auth user gets a profile.
-- The role comes from raw_app_meta_data, which only trusted server code
-- (service role / dashboard) can set. raw_user_meta_data is writable by
-- the user at sign-up, so it is NEVER used for the role.
-- Anything unrecognised becomes 'student'.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name, email)
  values (
    new.id,
    case
      when new.raw_app_meta_data ->> 'role' in ('admin', 'teacher', 'student')
        then (new.raw_app_meta_data ->> 'role')::public.user_role
      else 'student'::public.user_role
    end,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Unnamed user'
    ),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep profiles.email in step when the auth email changes.
create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- Create profiles for auth users that already existed before this
-- migration (real accounts only; nothing is invented). Everyone starts
-- as a student unless raw_app_meta_data says otherwise; promote your
-- first admin as described in PHASE-2-SETUP.md.
insert into public.profiles (id, role, full_name, email)
select
  u.id,
  case
    when u.raw_app_meta_data ->> 'role' in ('admin', 'teacher', 'student')
      then (u.raw_app_meta_data ->> 'role')::public.user_role
    else 'student'::public.user_role
  end,
  coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Unnamed user'
  ),
  u.email
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 7. Connection check (exposes nothing)
-- ---------------------------------------------------------------------

create function public.srms_health()
returns jsonb
language sql
stable
set search_path = ''
as $$ select jsonb_build_object('status', 'ok', 'checked_at', now()) $$;

revoke all on function public.srms_health() from public;
grant execute on function public.srms_health() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. Function permissions
-- ---------------------------------------------------------------------

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
