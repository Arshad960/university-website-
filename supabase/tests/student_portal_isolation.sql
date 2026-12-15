-- =====================================================================
-- SRMS Phase 3 · Student portal isolation test
--
-- Replays the queries the student pages run (enrollment, subjects, exams,
-- marks, results, profile) as different students and checks that each student
-- sees ONLY their own records, and only published results.
--
-- Run AFTER both migrations, in the Supabase SQL Editor. It creates temporary
-- users and data and ROLLS BACK at the end, so nothing is left behind.
-- Success: the last result reads "STUDENT ISOLATION PASSED ...".
-- Failure: an error beginning "FAIL" names the check that did not hold.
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
-- Fixtures (temporary)
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  (rls_test.id('t1'), 't1@iso.test', '{"role":"teacher"}', '{"full_name":"Teacher One"}'),
  (rls_test.id('s1'), 's1@iso.test', '{}', '{"full_name":"Student One"}'),
  (rls_test.id('s2'), 's2@iso.test', '{}', '{"full_name":"Student Two"}'),
  (rls_test.id('s3'), 's3@iso.test', '{}', '{"full_name":"Student Three"}'),
  (rls_test.id('s4'), 's4@iso.test', '{}', '{"full_name":"Student Four (inactive)"}');

insert into public.academic_years (id, name, start_date, end_date, is_current)
  values (rls_test.id('year'), 'ISO-YEAR', '2026-01-01', '2026-12-31', false);
insert into public.classes (id, name) values
  (rls_test.id('c1'), 'ISO-Class-1'), (rls_test.id('c2'), 'ISO-Class-2');
insert into public.sections (id, class_id, name) values
  (rls_test.id('c1a'), rls_test.id('c1'), 'A'),
  (rls_test.id('c1b'), rls_test.id('c1'), 'B');
insert into public.subjects (id, code, name) values
  (rls_test.id('math'), 'ISO-MATH', 'Mathematics'),
  (rls_test.id('eng'),  'ISO-ENG',  'English');

-- s1: class 1 / A, s2: class 1 / B (same class!), s3: class 2, s4: class 1 but deactivated
insert into public.student_enrollments (student_id, academic_year_id, class_id, section_id, roll_no) values
  (rls_test.id('s1'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('c1a'), '1'),
  (rls_test.id('s2'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('c1b'), '2'),
  (rls_test.id('s3'), rls_test.id('year'), rls_test.id('c2'), null, '1'),
  (rls_test.id('s4'), rls_test.id('year'), rls_test.id('c1'), rls_test.id('c1a'), '3');

insert into public.teacher_assignments (teacher_id, academic_year_id, class_id, section_id, subject_id) values
  (rls_test.id('t1'), rls_test.id('year'), rls_test.id('c1'), null, rls_test.id('math'));

-- e1 published (class 1), e2 NOT published (class 1), e3 published (class 2)
insert into public.exams (id, name, exam_type, academic_year_id, class_id, results_published) values
  (rls_test.id('e1'), 'Midterm', 'midterm', rls_test.id('year'), rls_test.id('c1'), true),
  (rls_test.id('e2'), 'Final',   'final',   rls_test.id('year'), rls_test.id('c1'), false),
  (rls_test.id('e3'), 'Midterm', 'midterm', rls_test.id('year'), rls_test.id('c2'), true);
insert into public.exam_subjects (id, exam_id, subject_id, total_marks, passing_marks) values
  (rls_test.id('es1'), rls_test.id('e1'), rls_test.id('math'), 100, 40),
  (rls_test.id('es2'), rls_test.id('e1'), rls_test.id('eng'),  100, 40),
  (rls_test.id('es3'), rls_test.id('e2'), rls_test.id('math'), 100, 40),
  (rls_test.id('es4'), rls_test.id('e3'), rls_test.id('math'), 100, 40);

insert into public.marks (exam_subject_id, student_id, marks_obtained) values
  (rls_test.id('es1'), rls_test.id('s1'), 80),
  (rls_test.id('es2'), rls_test.id('s1'), 70),
  (rls_test.id('es3'), rls_test.id('s1'), 90),   -- unpublished exam
  (rls_test.id('es1'), rls_test.id('s2'), 60),
  (rls_test.id('es2'), rls_test.id('s2'), 50),
  (rls_test.id('es4'), rls_test.id('s3'), 77),
  (rls_test.id('es1'), rls_test.id('s4'), 55);
insert into public.results (exam_id, student_id, total_marks, obtained_marks, percentage, result_status) values
  (rls_test.id('e1'), rls_test.id('s1'), 200, 150, 75, 'pass'),
  (rls_test.id('e2'), rls_test.id('s1'), 100,  90, 90, 'pass'),   -- unpublished exam
  (rls_test.id('e1'), rls_test.id('s2'), 200, 110, 55, 'pass'),
  (rls_test.id('e3'), rls_test.id('s3'), 100,  77, 77, 'pass'),
  (rls_test.id('e1'), rls_test.id('s4'), 100,  55, 55, 'pass');
update public.profiles set registration_no = 'ISO-S1' where id = rls_test.id('s1');
update public.profiles set is_active = false where id = rls_test.id('s4');

-- =====================================================================
-- CHECKS: each block runs the same query shape a student page uses
-- =====================================================================

-- ---- Student 1 -------------------------------------------------------
select rls_test.as_user(rls_test.id('s1'));

-- getMyEnrollments(): student_enrollments where student_id = me
select rls_test.visible('s1 enrollment query returns own enrollment',
  $q$select 1 from public.student_enrollments where student_id = rls_test.id('s1')$q$, 1);
select rls_test.visible('s1 asking for s2''s enrollment gets nothing (same class!)',
  $q$select 1 from public.student_enrollments where student_id = rls_test.id('s2')$q$, 0);
select rls_test.visible('s1 asking for s3''s enrollment gets nothing',
  $q$select 1 from public.student_enrollments where student_id = rls_test.id('s3')$q$, 0);
select rls_test.visible('s1 unfiltered enrollment query still returns only own row',
  'select 1 from public.student_enrollments', 1);
select rls_test.visible('s1 can read class, section and academic year of own enrollment',
  $q$select 1 from public.student_enrollments se
       join public.classes c on c.id = se.class_id
       join public.sections s on s.id = se.section_id
       join public.academic_years y on y.id = se.academic_year_id
      where se.student_id = rls_test.id('s1')$q$, 1);

-- listMySubjects(): exam_subjects of own class + year
select rls_test.visible('s1 subject list covers own class exams only',
  $q$select 1 from public.exam_subjects es join public.exams e on e.id = es.exam_id
      where e.class_id = rls_test.id('c1') and e.academic_year_id = rls_test.id('year')$q$, 3);
select rls_test.visible('s1 cannot see another class''s exam subjects',
  $q$select 1 from public.exam_subjects where id = rls_test.id('es4')$q$, 0);
select rls_test.visible('s1 sees every subject row visible to them is in own class',
  'select 1 from public.exam_subjects', 3);

-- listMyResults(): exams, marks, results
select rls_test.visible('s1 sees published exam of own class',
  'select 1 from public.exams where results_published', 1);
select rls_test.visible('s1 does not see another class''s published exam',
  $q$select 1 from public.exams where id = rls_test.id('e3')$q$, 0);
select rls_test.visible('s1 marks query returns own PUBLISHED marks only',
  $q$select 1 from public.marks where student_id = rls_test.id('s1')$q$, 2);
select rls_test.visible('s1 cannot read s2''s marks (same class, same exam)',
  $q$select 1 from public.marks where student_id = rls_test.id('s2')$q$, 0);
select rls_test.visible('s1 unfiltered marks query returns only own marks',
  'select 1 from public.marks', 2);
select rls_test.visible('s1 unpublished marks stay hidden',
  $q$select 1 from public.marks where exam_subject_id = rls_test.id('es3')$q$, 0);
select rls_test.visible('s1 results query returns own PUBLISHED result only',
  $q$select 1 from public.results where student_id = rls_test.id('s1')$q$, 1);
select rls_test.visible('s1 cannot read s2''s result',
  $q$select 1 from public.results where student_id = rls_test.id('s2')$q$, 0);
select rls_test.visible('s1 unfiltered results query returns only own result',
  'select 1 from public.results', 1);

-- profile page
select rls_test.visible('s1 can read only own profile',
  'select 1 from public.profiles', 1);
select rls_test.affects('s1 can update own phone, date of birth and gender',
  $s$update public.profiles set phone = '+92 300 1234567', date_of_birth = '2010-05-01', gender = 'female'
      where id = rls_test.id('s1')$s$, 1);
select rls_test.affects('s1 cannot update another student''s profile',
  $s$update public.profiles set phone = '999' where id = rls_test.id('s2')$s$, 0);
select rls_test.rejected('s1 cannot change own role',
  $s$update public.profiles set role = 'admin' where id = rls_test.id('s1')$s$);
select rls_test.rejected('s1 cannot change own student ID',
  $s$update public.profiles set registration_no = 'HACK' where id = rls_test.id('s1')$s$);
select rls_test.rejected('s1 cannot change own email',
  $s$update public.profiles set email = 'x@evil.test' where id = rls_test.id('s1')$s$);
select rls_test.rejected('s1 cannot reactivate or deactivate self',
  $s$update public.profiles set is_active = false where id = rls_test.id('s1')$s$);

-- read-only everywhere else
select rls_test.rejected('s1 cannot insert marks',
  $s$insert into public.marks (exam_subject_id, student_id, marks_obtained)
     values (rls_test.id('es1'), rls_test.id('s1'), 100)$s$);
select rls_test.affects('s1 cannot edit own marks',
  $s$update public.marks set marks_obtained = 100 where student_id = rls_test.id('s1')$s$, 0);
select rls_test.affects('s1 cannot edit own results',
  $s$update public.results set percentage = 100 where student_id = rls_test.id('s1')$s$, 0);
select rls_test.affects('s1 cannot edit exams',
  $s$update public.exams set results_published = true$s$, 0);
select rls_test.affects('s1 cannot delete own enrollment',
  $s$delete from public.student_enrollments where student_id = rls_test.id('s1')$s$, 0);

-- documented limits: students cannot see teachers or assignments
select rls_test.visible('s1 cannot see teacher assignments (teacher names are not available)',
  'select 1 from public.teacher_assignments', 0);
select rls_test.visible('s1 cannot see teacher profiles',
  $q$select 1 from public.profiles where role = 'teacher'$q$, 0);

-- ---- Student 2: the same class, a different student -------------------
select rls_test.as_user(rls_test.id('s2'));
select rls_test.visible('s2 sees only own enrollment',
  'select 1 from public.student_enrollments', 1);
select rls_test.visible('s2 sees only own marks',
  'select 1 from public.marks', 2);
select rls_test.visible('s2 cannot read s1''s marks',
  $q$select 1 from public.marks where student_id = rls_test.id('s1')$q$, 0);
select rls_test.visible('s2 sees only own result',
  'select 1 from public.results', 1);
select rls_test.visible('s2 cannot read s1''s result',
  $q$select 1 from public.results where student_id = rls_test.id('s1')$q$, 0);

-- ---- Student 3: a different class -------------------------------------
select rls_test.as_user(rls_test.id('s3'));
select rls_test.visible('s3 sees only own enrollment', 'select 1 from public.student_enrollments', 1);
select rls_test.visible('s3 sees only own class exams', 'select 1 from public.exams', 1);
select rls_test.visible('s3 sees only own marks', 'select 1 from public.marks', 1);
select rls_test.visible('s3 sees only own result', 'select 1 from public.results', 1);
select rls_test.visible('s3 cannot see class 1 exam subjects',
  $q$select 1 from public.exam_subjects where exam_id = rls_test.id('e1')$q$, 0);

-- ---- Deactivated student: no access, even to own data -----------------
select rls_test.as_user(rls_test.id('s4'));
select rls_test.visible('deactivated student sees no enrollment', 'select 1 from public.student_enrollments', 0);
select rls_test.visible('deactivated student sees no marks', 'select 1 from public.marks', 0);
select rls_test.visible('deactivated student sees no results', 'select 1 from public.results', 0);
select rls_test.visible('deactivated student sees no exams', 'select 1 from public.exams', 0);
select rls_test.visible('deactivated student sees no subjects or classes', 'select 1 from public.classes', 0);

-- ---- Signed out -------------------------------------------------------
select rls_test.as_anon();
select rls_test.rejected('signed-out visitor cannot read marks', 'select * from public.marks');
select rls_test.rejected('signed-out visitor cannot read results', 'select * from public.results');
select rls_test.rejected('signed-out visitor cannot read enrollments', 'select * from public.student_enrollments');

-- ---------------------------------------------------------------------
select rls_test.as_postgres();
select current_setting('rls_test.passed') || ' student isolation checks passed (all changes rolled back)' as result;

rollback;

-- The SQL Editor shows only the LAST statement's result. This line is reached
-- only if every check above passed.
select 'STUDENT ISOLATION PASSED: every check succeeded and all test data was rolled back' as result;
