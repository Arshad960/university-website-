import type { Tables, TablesInsert, TablesUpdate } from "@/types/database";
import {
  assertOk,
  escapeSearch,
  toRange,
  unwrap,
  unwrapOrNull,
  ServiceError,
  type DbClient,
  type Page,
  type PageOptions,
} from "./base";

export type Student = Tables<"profiles">;
export type StudentEnrollment = Tables<"student_enrollments">;

export type EnrollmentWithClass = StudentEnrollment & {
  classes: Pick<Tables<"classes">, "id" | "name"> | null;
  sections: Pick<Tables<"sections">, "id" | "name"> | null;
  academic_years: Pick<Tables<"academic_years">, "id" | "name"> | null;
};

export interface ListStudentsOptions extends PageOptions {
  /** Matches name, registration number or email. */
  search?: string;
  /** Only students enrolled in this class... */
  classId?: string;
  /** ...in this section... */
  sectionId?: string;
  /** ...in this academic year. */
  academicYearId?: string;
}

/**
 * Students visible to the signed-in user: everyone for admins, only the
 * students of their assigned classes for teachers, only themselves for
 * students (Row Level Security decides).
 *
 * Creating a student account needs the Supabase Auth admin API, which must
 * run on the server with a secret key; that arrives with Phase 3.
 */
export async function listStudents(
  db: DbClient,
  options: ListStudentsOptions = {},
): Promise<Page<Student>> {
  const { from, to, page, pageSize } = toRange(options);
  const term = options.search ? escapeSearch(options.search) : "";
  const filterByEnrollment = Boolean(
    options.classId || options.sectionId || options.academicYearId,
  );

  if (!filterByEnrollment) {
    const { data, error, count } = await withSearch(
      db.from("profiles").select("*", { count: "exact" }).eq("role", "student"),
      term,
    )
      .order("full_name")
      .range(from, to);

    if (error) throw new ServiceError(error.message, error.code);
    return { rows: data ?? [], total: count ?? 0, page, pageSize };
  }

  // `!inner` keeps only students that have a matching enrollment row.
  let query = db
    .from("profiles")
    .select("*, student_enrollments!inner(id)", { count: "exact" })
    .eq("role", "student");

  if (options.classId) query = query.eq("student_enrollments.class_id", options.classId);
  if (options.sectionId) query = query.eq("student_enrollments.section_id", options.sectionId);
  if (options.academicYearId) {
    query = query.eq("student_enrollments.academic_year_id", options.academicYearId);
  }

  const { data, error, count } = await withSearch(query, term)
    .order("full_name")
    .range(from, to);

  if (error) throw new ServiceError(error.message, error.code);

  // Drop the helper join column so callers always get plain profile rows.
  const rows = (data ?? []).map((row) => {
    const profile: Record<string, unknown> = { ...row };
    delete profile.student_enrollments;
    return profile as Student;
  });

  return { rows, total: count ?? 0, page, pageSize };
}

/** Narrow a query to students matching name, registration number or email. */
function withSearch<Q extends { or: (filters: string) => Q }>(query: Q, term: string): Q {
  if (!term) return query;
  return query.or(
    `full_name.ilike.%${term}%,registration_no.ilike.%${term}%,email.ilike.%${term}%`,
  );
}

export async function getStudent(db: DbClient, id: string): Promise<Student | null> {
  return unwrapOrNull(
    await db.from("profiles").select("*").eq("id", id).eq("role", "student").maybeSingle(),
  );
}

/**
 * Update a student's profile. Admins can change anything except the id;
 * students can only change their own contact details (the database blocks
 * role, status and identifier changes for non-admins).
 */
export async function updateStudentProfile(
  db: DbClient,
  id: string,
  changes: TablesUpdate<"profiles">,
): Promise<Student> {
  return unwrap(
    await db
      .from("profiles")
      .update(changes)
      .eq("id", id)
      .eq("role", "student")
      .select()
      .single(),
  );
}

// ---- Enrollments ------------------------------------------------------

/** A student's class history, newest year first. */
export async function listStudentEnrollments(
  db: DbClient,
  studentId: string,
): Promise<EnrollmentWithClass[]> {
  return unwrap(
    await db
      .from("student_enrollments")
      .select("*, classes(id, name), sections(id, name), academic_years(id, name, start_date)")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false }),
  ) as EnrollmentWithClass[];
}

export interface ClassRosterEntry extends StudentEnrollment {
  profiles: Pick<Tables<"profiles">, "id" | "full_name" | "registration_no" | "email"> | null;
}

/** Students enrolled in a class (optionally one section) for a year. */
export async function listClassRoster(
  db: DbClient,
  params: { academicYearId: string; classId: string; sectionId?: string },
): Promise<ClassRosterEntry[]> {
  let query = db
    .from("student_enrollments")
    .select("*, profiles!student_enrollments_student_id_fkey(id, full_name, registration_no, email)")
    .eq("academic_year_id", params.academicYearId)
    .eq("class_id", params.classId)
    .order("roll_no", { nullsFirst: false });

  if (params.sectionId) query = query.eq("section_id", params.sectionId);

  return unwrap(await query) as ClassRosterEntry[];
}

/** Admin only (enforced by RLS). A student has one enrollment per year. */
export async function enrollStudent(
  db: DbClient,
  input: TablesInsert<"student_enrollments">,
): Promise<StudentEnrollment> {
  return unwrap(await db.from("student_enrollments").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function updateEnrollment(
  db: DbClient,
  id: string,
  changes: Pick<TablesUpdate<"student_enrollments">, "section_id" | "roll_no" | "status">,
): Promise<StudentEnrollment> {
  return unwrap(
    await db.from("student_enrollments").update(changes).eq("id", id).select().single(),
  );
}

/** Admin only. Prefer status "withdrawn" over deleting once marks exist. */
export async function removeEnrollment(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("student_enrollments").delete().eq("id", id));
}
