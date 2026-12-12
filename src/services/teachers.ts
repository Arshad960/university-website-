import type { Tables, TablesInsert } from "@/types/database";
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

export type Teacher = Tables<"profiles">;
export type TeacherAssignment = Tables<"teacher_assignments">;

export type AssignmentDetail = TeacherAssignment & {
  classes: Pick<Tables<"classes">, "id" | "name"> | null;
  sections: Pick<Tables<"sections">, "id" | "name"> | null;
  subjects: Pick<Tables<"subjects">, "id" | "code" | "name"> | null;
  academic_years: Pick<Tables<"academic_years">, "id" | "name"> | null;
};

const ASSIGNMENT_SELECT =
  "*, classes(id, name), sections(id, name), subjects(id, code, name), academic_years(id, name)";

export interface ListTeachersOptions extends PageOptions {
  /** Matches name, employee number or email. */
  search?: string;
}

/**
 * Teachers visible to the signed-in user (admins see all; a teacher sees
 * only themselves). Creating a teacher account needs the Supabase Auth admin
 * API on the server, which arrives with Phase 3.
 */
export async function listTeachers(
  db: DbClient,
  options: ListTeachersOptions = {},
): Promise<Page<Teacher>> {
  const { from, to, page, pageSize } = toRange(options);

  let query = db
    .from("profiles")
    .select("*", { count: "exact" })
    .eq("role", "teacher");

  const term = options.search ? escapeSearch(options.search) : "";
  if (term) {
    query = query.or(
      `full_name.ilike.%${term}%,employee_no.ilike.%${term}%,email.ilike.%${term}%`,
    );
  }

  const { data, error, count } = await query.order("full_name").range(from, to);
  if (error) throw new ServiceError(error.message, error.code);

  return { rows: data ?? [], total: count ?? 0, page, pageSize };
}

export async function getTeacher(db: DbClient, id: string): Promise<Teacher | null> {
  return unwrapOrNull(
    await db.from("profiles").select("*").eq("id", id).eq("role", "teacher").maybeSingle(),
  );
}

// ---- Assignments ------------------------------------------------------

/**
 * A teacher's class/section/subject assignments. Teachers can only read their
 * own; admins can read anyone's. Pass `academicYearId` to limit to one year.
 */
export async function listTeacherAssignments(
  db: DbClient,
  teacherId: string,
  options: { academicYearId?: string } = {},
): Promise<AssignmentDetail[]> {
  let query = db
    .from("teacher_assignments")
    .select(ASSIGNMENT_SELECT)
    .eq("teacher_id", teacherId)
    .order("created_at", { ascending: false });

  if (options.academicYearId) query = query.eq("academic_year_id", options.academicYearId);

  return unwrap(await query) as AssignmentDetail[];
}

/** Everyone teaching a given class in a year (admin view). */
export async function listAssignmentsForClass(
  db: DbClient,
  params: { academicYearId: string; classId: string },
): Promise<(AssignmentDetail & { profiles: Pick<Teacher, "id" | "full_name"> | null })[]> {
  return unwrap(
    await db
      .from("teacher_assignments")
      .select(`${ASSIGNMENT_SELECT}, profiles!teacher_assignments_teacher_id_fkey(id, full_name)`)
      .eq("academic_year_id", params.academicYearId)
      .eq("class_id", params.classId),
  ) as (AssignmentDetail & { profiles: Pick<Teacher, "id" | "full_name"> | null })[];
}

/**
 * Admin only (enforced by RLS). Leave `section_id` out to assign the subject
 * to every section of the class.
 */
export async function createTeacherAssignment(
  db: DbClient,
  input: TablesInsert<"teacher_assignments">,
): Promise<TeacherAssignment> {
  return unwrap(await db.from("teacher_assignments").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function removeTeacherAssignment(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("teacher_assignments").delete().eq("id", id));
}
