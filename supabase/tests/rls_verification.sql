-- =====================================================================
-- SRMS Phase 2 · RLS verification
--
-- Run AFTER both migrations, in the Supabase SQL Editor (or psql as the
-- postgres user). It:
--   1. starts a transaction,
--   2. creates temporary test users and academic data,
--   3. impersonates each role and checks what it can and cannot do,
--   4. ROLLS BACK, so nothing is left in your database.
--
-- Success: the script finishes without an error (the SQL Editor may not
--   show the NOTICE lines; "Success" is enough).
-- Failure: it stops with a message beginning "FAIL" that names the
--   check that did not behave as expected.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Helpers (live in a throwaway schema that the rollback removes)
-- ---------------------------------------------------------------------
create schema rls_test;
grant usage on schema rls_test to anon, authenticated;

-- Deterministic UUID per name, so the script stays readable.
create function rls_test.id(p_name text) returns uuid
language sql immutable
as $$ select md5('srms-rls-test:' || p_name)::uuid $$;

create function rls_test.pass(p_label text) returns void
language plpgsql as $$
begin
  perform set_config(
    'rls_test.passed',
    (coalesce(nullif(current_setting('rls_test.passed', true), ''), '0')::int + 1)::text,
    true);
  raise notice 'PASS  %', p_label;
end $$;

create function rls_test.as_postgres() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
end $$;

create function rls_test.as_user(p_user uuid) returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

create function rls_test.as_anon() returns void
language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  execute 'set local role anon';
end $$;

-- The query returns exactly p_expected rows.
create function rls_test.visible(p_label text, p_query text, p_expected bigint) returns void
language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) q', p_query) into n;
  if n is distinct from p_expected then
    raise exception 'FAIL  %: expected % row(s), saw %', p_label, p_expected, n;
  end if;
  perform rls_test.pass(p_label);
end $$;

-- The statement runs and changes exactly p_expected rows.
create function rls_test.affects(p_label text, p_stmt text, p_expected bigint) returns void
language plpgsql as $$
declare n bigint;
begin
  execute p_stmt;
  get diagnostics n = row_count;
  if n is distinct from p_expected then
    raise exception 'FAIL  %: expected % row(s) changed, got %', p_label, p_expected, n;
  end if;
  perform rls_test.pass(p_label);
end $$;

-- The statement is rejected with the given SQLSTATE
-- (42501 = permission denied / RLS violation, 23514 = check violation).
create function rls_test.rejected(p_label text, p_stmt text, p_sqlstate text default '42501')
returns void
language plpgsql as $$
begin
  begin
    execute p_stmt;
  exception when others then
    if sqlstate = p_sqlstate then
      perform rls_test.pass(p_label);
      return;
    end if;
    raise exception 'FAIL  %: expected SQLSTATE %, got % (%)', p_label, p_sqlstate, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL  %: the statement was allowed', p_label;
end $$;

-- ---------------------------------------------------------------------
-- Fixtures (temporary; rolled back at the end)
-- ---------------------------------------------------------------------
-- Users. Roles come from raw_app_meta_data. 'evil' tries to make itself
-- admin through raw_user_meta_data, which must be ignored.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  (rls_test.id('admin'), 'admin@rls.test', '{"role":"admin"}',   '{"full_name":"Test Admin"}'),
  (rls_test.id('t1'),    't1@rls.test',    '{"role":"teacher"}', '{"full_name":"Teacher One"}'),
  (rls_test.id('t2'),    't2@rls.test',    '{"role":"teacher"}', '{"full_name":"Teacher Two"}'),
  (rls_test.id('s1'),    's1@rls.test',    '{}',                 '{"full_name":"Student One"}'),
  (rls_test.id('s2'),    's2@rls.test',    '{}',                 '{"full_name":"Student Two"}'),
  (rls_test.id('s3'),    's3@rls.test',    '{}',                 '{"full_name":"Student Three"}'),
  (rls_test.id('evil'),  'evil@rls.test',  '{}',                 '{"role":"admin"}');

update public.profiles set registration_no = 'RLS-S1' where id = rls_test.id('s1');
update public.profiles set registration_no = 'RLS-S2' where id = rls_test.id('s2');
update public.profiles set registration_no = 'RLS-S3' where id = rls_test.id('s3');
update public.profiles set employee_no = 'RLS-T1' where id = rls_test.id('t1');

insert into public.academic_years (id, name, start_date, end_date, is_current)
  values (rls_test.id('year'), 'RLS-TEST-YEAR', '2026-01-01', '2026-12-31', false);
insert into public.classes (id, name) values
  (rls_test.id('c1'), 'RLS-Class-1'), (rls_test.id('c2'), 'RLS-Class-2');
insert into public.sections (id, class_id, name) values
  (rls_test.id('c1a'), rls_test.id('c1'), 'A'),
  (rls_test.id('c1b'), rls_test.id('c1'), 'B');
insert into public.subjects (id, code, name) values
  (rls_test.id('math'), 'RLS-MATH', 'Mathematics'),
  (rls_test.id('eng'),  'RLS-ENG',  'English');

-- s1: class 1 / section A, s2: class 1 / section B, s3: class 2 (no section)
insert into public.student_enrollments (student_id, academic_year_id, class_id, section_id, roll_no) values
  (rls_test.id('s1'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('c1a'), '1'),
  (rls_test.id('s2'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('c1b'), '2'),
  (rls_test.id('s3'), rls_test.id('year'), rls_test.id('c2'), null, '1');

-- t1 teaches Maths to class 1 section A only; t2 teaches English to all of class 1
insert into public.teacher_assignments (teacher_id, academic_year_id, class_id, section_id, subject_id) values
  (rls_test.id('t1'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('c1a'), rls_test.id('math')),
  (rls_test.id('t2'), rls_test.id('year'), rls_test.id('c1'), null,               rls_test.id('eng'));

-- e1 unpublished, e2 published (both class 1), e3 class 2
insert into public.exams (id, name, exam_type, academic_year_id, class_id, results_published) values
  (rls_test.id('e1'), 'Midterm', 'midterm', rls_test.id('year'), rls_test.id('c1'), false),
  (rls_test.id('e2'), 'Quiz 1',  'quiz',    rls_test.id('year'), rls_test.id('c1'), true),
  (rls_test.id('e3'), 'Midterm', 'midterm', rls_test.id('year'), rls_test.id('c2'), false);

insert into public.exam_subjects (id, exam_id, subject_id, total_marks, passing_marks) values
  (rls_test.id('es1'), rls_test.id('e1'), rls_test.id('math'), 100, 40),
  (rls_test.id('es2'), rls_test.id('e1'), rls_test.id('eng'),  100, 40),
  (rls_test.id('es3'), rls_test.id('e2'), rls_test.id('math'),  20,  8),
  (rls_test.id('es4'), rls_test.id('e3'), rls_test.id('math'), 100, 40);

insert into public.marks (exam_subject_id, student_id, marks_obtained) values
  (rls_test.id('es3'), rls_test.id('s1'), 15),   -- maths, published exam, section A
  (rls_test.id('es3'), rls_test.id('s2'), 12),   -- maths, published exam, section B
  (rls_test.id('es2'), rls_test.id('s1'), 70);   -- english, unpublished exam

-- =====================================================================
-- CHECKS
-- =====================================================================

-- ---- Auth -> profile link --------------------------------------------
select rls_test.visible('app_meta role "admin" is honoured',
  $q$select 1 from public.profiles where id = rls_test.id('admin') and role = 'admin'$q$, 1);
select rls_test.visible('app_meta role "teacher" is honoured',
  $q$select 1 from public.profiles where id = rls_test.id('t1') and role = 'teacher'$q$, 1);
select rls_test.visible('user_meta role claim is ignored (becomes student)',
  $q$select 1 from public.profiles where id = rls_test.id('evil') and role = 'student'$q$, 1);

-- ---- Anonymous --------------------------------------------------------
select rls_test.as_anon();
select rls_test.rejected('anon cannot read profiles',  'select * from public.profiles');
select rls_test.rejected('anon cannot read marks',     'select * from public.marks');
select rls_test.rejected('anon cannot read results',   'select * from public.results');
select rls_test.rejected('anon cannot read classes',   'select * from public.classes');
select rls_test.visible('anon can call the health check',
  $q$select public.srms_health()$q$, 1);

-- ---- Student s1 (class 1, section A) ----------------------------------
select rls_test.as_user(rls_test.id('s1'));
select rls_test.visible('student sees only own profile',
  'select 1 from public.profiles', 1);
select rls_test.affects('student can update own phone',
  $s$update public.profiles set phone = '111' where id = rls_test.id('s1')$s$, 1);
select rls_test.rejected('student cannot promote self to admin',
  $s$update public.profiles set role = 'admin' where id = rls_test.id('s1')$s$);
select rls_test.rejected('student cannot change own registration number',
  $s$update public.profiles set registration_no = 'HACK' where id = rls_test.id('s1')$s$);
select rls_test.affects('student cannot update another profile',
  $s$update public.profiles set phone = '999' where id = rls_test.id('s2')$s$, 0);
select rls_test.visible('student can read reference data',
  'select 1 from public.classes', 2);
select rls_test.rejected('student cannot create a class',
  $s$insert into public.classes (name) values ('Hacked')$s$);
select rls_test.affects('student cannot edit a class',
  $s$update public.classes set name = 'Hacked'$s$, 0);
select rls_test.visible('student sees only own enrollment',
  'select 1 from public.student_enrollments', 1);
select rls_test.visible('student sees no teacher assignments',
  'select 1 from public.teacher_assignments', 0);
select rls_test.visible('student sees exams of own class only',
  'select 1 from public.exams', 2);
select rls_test.visible('student sees exam subjects of own class only',
  'select 1 from public.exam_subjects', 3);
select rls_test.affects('student cannot publish an exam',
  $s$update public.exams set results_published = true$s$, 0);
select rls_test.visible('student sees own marks of PUBLISHED exams only',
  'select 1 from public.marks', 1);
select rls_test.visible('student cannot see another student''s marks',
  $q$select 1 from public.marks where student_id = rls_test.id('s2')$q$, 0);
select rls_test.rejected('student cannot insert marks',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s1'), 99)$s$);
select rls_test.affects('student cannot change own marks',
  $s$update public.marks set marks_obtained = 100$s$, 0);
select rls_test.affects('student cannot delete marks',
  $s$delete from public.marks$s$, 0);
select rls_test.rejected('student cannot insert results',
  $s$insert into public.results (exam_id, student_id, total_marks, obtained_marks, percentage)
     values (rls_test.id('e1'), rls_test.id('s1'), 100, 100, 100)$s$);

-- ---- Student s3 (class 2) --------------------------------------------
select rls_test.as_user(rls_test.id('s3'));
select rls_test.visible('other-class student sees only own class exams',
  'select 1 from public.exams', 1);
select rls_test.visible('other-class student sees only own class exam subjects',
  'select 1 from public.exam_subjects', 1);
select rls_test.rejected('student cannot enter marks for self',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es4'), rls_test.id('s3'), 100)$s$);

-- ---- Teacher t1 (Maths, class 1 section A) ----------------------------
select rls_test.as_user(rls_test.id('t1'));
select rls_test.visible('teacher sees self + students of own section only',
  'select 1 from public.profiles', 2);
select rls_test.affects('teacher cannot edit a student profile',
  $s$update public.profiles set phone = '999' where id = rls_test.id('s1')$s$, 0);
select rls_test.rejected('teacher cannot change own role',
  $s$update public.profiles set role = 'admin' where id = rls_test.id('t1')$s$);
select rls_test.visible('teacher sees only own assignments',
  'select 1 from public.teacher_assignments', 1);
select rls_test.rejected('teacher cannot create an assignment',
  $s$insert into public.teacher_assignments (teacher_id, academic_year_id, class_id, subject_id)
     values (rls_test.id('t1'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('eng'))$s$);
select rls_test.visible('teacher sees only enrollments of assigned section',
  'select 1 from public.student_enrollments', 1);
select rls_test.visible('teacher sees exams of assigned class only',
  'select 1 from public.exams', 2);
select rls_test.visible('teacher sees only own subject''s exam subjects',
  'select 1 from public.exam_subjects', 2);
select rls_test.affects('teacher cannot publish an exam',
  $s$update public.exams set results_published = true$s$, 0);
select rls_test.visible('teacher sees only authorised marks',
  'select 1 from public.marks', 1);
-- The app saves marks with an upsert (INSERT ... ON CONFLICT DO UPDATE).
select rls_test.affects('teacher can enter marks for own subject + section (upsert: new row)',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s1'), 80)
     on conflict (exam_subject_id, student_id)
     do update set marks_obtained = excluded.marks_obtained$s$, 1);
select rls_test.affects('teacher can correct a mark (upsert: existing row)',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s1'), 81)
     on conflict (exam_subject_id, student_id)
     do update set marks_obtained = excluded.marks_obtained$s$, 1);
select rls_test.rejected('teacher cannot upsert a mark for another section',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s2'), 55)
     on conflict (exam_subject_id, student_id)
     do update set marks_obtained = excluded.marks_obtained$s$);
select rls_test.rejected('teacher cannot enter marks for another section',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s2'), 55)$s$);
select rls_test.rejected('teacher cannot enter marks for an unassigned subject',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es2'), rls_test.id('s1'), 55)$s$);
select rls_test.rejected('teacher cannot enter marks for an unassigned class',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es4'), rls_test.id('s3'), 55)$s$);
select rls_test.affects('teacher can update own authorised mark',
  $s$update public.marks set marks_obtained = 82
     where exam_subject_id = rls_test.id('es1') and student_id = rls_test.id('s1')$s$, 1);
select rls_test.rejected('teacher cannot move a mark to an unauthorised student',
  $s$update public.marks set student_id = rls_test.id('s2')
     where exam_subject_id = rls_test.id('es1') and student_id = rls_test.id('s1')$s$);
select rls_test.affects('teacher cannot delete marks',
  $s$delete from public.marks$s$, 0);
select rls_test.visible('teacher has no access to results',
  'select 1 from public.results', 0);

-- ---- Teacher t2 (English, all of class 1) -----------------------------
select rls_test.as_user(rls_test.id('t2'));
select rls_test.visible('whole-class teacher sees self + both class-1 students',
  'select 1 from public.profiles', 3);
select rls_test.visible('whole-class teacher sees enrollments of both sections',
  'select 1 from public.student_enrollments', 2);
select rls_test.visible('whole-class teacher sees only English exam subjects',
  'select 1 from public.exam_subjects', 1);
select rls_test.visible('whole-class teacher sees only English marks',
  'select 1 from public.marks', 1);
select rls_test.affects('whole-class teacher can enter marks for any section',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es2'), rls_test.id('s2'), 65)$s$, 1);
select rls_test.rejected('whole-class teacher cannot enter Maths marks',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s2'), 65)$s$);

-- ---- Admin ------------------------------------------------------------
select rls_test.as_user(rls_test.id('admin'));
select rls_test.visible('admin sees every profile',
  'select 1 from public.profiles where email like ''%@rls.test''', 7);
select rls_test.affects('admin can create a class',
  $s$insert into public.classes (name) values ('RLS-Admin-Class')$s$, 1);
select rls_test.affects('admin can change a user''s phone',
  $s$update public.profiles set phone = '555' where id = rls_test.id('evil')$s$, 1);
select rls_test.visible('admin sees all marks',
  'select 1 from public.marks', 5);
select rls_test.rejected('marks above the exam total are refused',
  $s$update public.marks set marks_obtained = 150
     where exam_subject_id = rls_test.id('es1') and student_id = rls_test.id('s1')$s$, '23514');
select rls_test.rejected('marks for a student not in the exam''s class are refused',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es4'), rls_test.id('s1'), 10)$s$, '23514');
select rls_test.rejected('absent student cannot also have marks',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained, is_absent)
     values (rls_test.id('es4'), rls_test.id('s3'), 10, true)$s$, '23514');
select rls_test.rejected('a teacher assignment must point at a teacher',
  $s$insert into public.teacher_assignments (teacher_id, academic_year_id, class_id, subject_id)
     values (rls_test.id('s1'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('eng'))$s$, '23514');
select rls_test.rejected('an enrollment must point at a student',
  $s$insert into public.student_enrollments (student_id, academic_year_id, class_id)
     values (rls_test.id('t1'), rls_test.id('year'), rls_test.id('c1'))$s$, '23514');
select rls_test.rejected('a section must belong to the assignment''s class',
  $s$insert into public.teacher_assignments (teacher_id, academic_year_id, class_id, section_id, subject_id)
     values (rls_test.id('t1'), rls_test.id('year'), rls_test.id('c2'), rls_test.id('c1a'), rls_test.id('eng'))$s$, '23503');
select rls_test.affects('admin can create results',
  $s$insert into public.results (exam_id, student_id, total_marks, obtained_marks, percentage, result_status) values
     (rls_test.id('e1'), rls_test.id('s1'), 100, 82, 82, 'pass'),
     (rls_test.id('e2'), rls_test.id('s1'),  20, 15, 75, 'pass')$s$, 2);

-- Audit columns are filled in by the database, not the client.
select rls_test.as_postgres();
select rls_test.visible('mark records who entered it',
  $q$select 1 from public.marks
     where exam_subject_id = rls_test.id('es1') and student_id = rls_test.id('s1')
       and entered_by = rls_test.id('t1') and updated_by = rls_test.id('t1')$q$, 1);

-- ---- Results visibility ----------------------------------------------
select rls_test.as_user(rls_test.id('s1'));
select rls_test.visible('student sees own result only for published exam',
  'select 1 from public.results', 1);
select rls_test.affects('student cannot edit results',
  $s$update public.results set percentage = 100$s$, 0);
select rls_test.as_user(rls_test.id('s2'));
select rls_test.visible('student without a result sees none',
  'select 1 from public.results', 0);
select rls_test.as_user(rls_test.id('t1'));
select rls_test.visible('teacher still sees no results',
  'select 1 from public.results', 0);

-- ---- Publishing and locking ------------------------------------------
select rls_test.as_user(rls_test.id('admin'));
select rls_test.affects('admin can publish an exam',
  $s$update public.exams set results_published = true where id = rls_test.id('e1')$s$, 1);
select rls_test.visible('publishing stamps published_at',
  $q$select 1 from public.exams where id = rls_test.id('e1') and published_at is not null$q$, 1);
select rls_test.as_user(rls_test.id('s1'));
select rls_test.visible('student now sees results of the newly published exam',
  'select 1 from public.results', 2);
select rls_test.visible('student now sees marks of the newly published exam',
  'select 1 from public.marks', 3);

select rls_test.as_user(rls_test.id('admin'));
select rls_test.affects('admin can lock marks entry',
  $s$update public.exams set marks_locked = true where id = rls_test.id('e1')$s$, 1);
select rls_test.as_user(rls_test.id('t1'));
select rls_test.affects('teacher cannot edit marks once the exam is locked',
  $s$update public.marks set marks_obtained = 90
     where exam_subject_id = rls_test.id('es1') and student_id = rls_test.id('s1')$s$, 0);
select rls_test.rejected('teacher cannot add marks once the exam is locked',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s1'), 91)$s$);
select rls_test.as_user(rls_test.id('admin'));
select rls_test.affects('admin can still edit marks of a locked exam',
  $s$update public.marks set marks_obtained = 83
     where exam_subject_id = rls_test.id('es1') and student_id = rls_test.id('s1')$s$, 1);

-- ---- Deactivated user -------------------------------------------------
select rls_test.as_postgres();
update public.profiles set is_active = false where id = rls_test.id('t1');
select rls_test.as_user(rls_test.id('t1'));
select rls_test.visible('deactivated teacher sees no assignments',
  'select 1 from public.teacher_assignments', 0);
select rls_test.visible('deactivated teacher sees no reference data',
  'select 1 from public.classes', 0);
select rls_test.visible('deactivated teacher sees no marks',
  'select 1 from public.marks', 0);

-- ---------------------------------------------------------------------
-- Done. Report how many checks ran, then discard everything.
-- ---------------------------------------------------------------------
select rls_test.as_postgres();
select current_setting('rls_test.passed') || ' RLS checks passed (all changes rolled back)' as result;

rollback;

-- The Supabase SQL Editor shows only the LAST statement's result, so end with
-- a visible message. It is reached only if every check above passed: a failed
-- check raises an error and stops the script before this line.
select 'RLS VERIFICATION PASSED: every check succeeded and all test data was rolled back' as result;
