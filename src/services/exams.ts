import type { Tables, TablesInsert, TablesUpdate } from "@/types/database";
import { assertOk, unwrap, unwrapOrNull, type DbClient } from "./base";

export type Exam = Tables<"exams">;
export type ExamSubject = Tables<"exam_subjects">;

export type ExamWithClass = Exam & {
  classes: Pick<Tables<"classes">, "id" | "name"> | null;
  academic_years: Pick<Tables<"academic_years">, "id" | "name"> | null;
};

export type ExamSubjectWithSubject = ExamSubject & {
  subjects: Pick<Tables<"subjects">, "id" | "code" | "name"> | null;
};

export type ExamDetail = ExamWithClass & { exam_subjects: ExamSubjectWithSubject[] };

export interface ListExamsOptions {
  academicYearId?: string;
  classId?: string;
  /** Only exams whose results are (or are not) published. */
  published?: boolean;
}

/**
 * Exams visible to the signed-in user: all for admins, those of assigned
 * classes for teachers, those of their own class for students.
 */
export async function listExams(
  db: DbClient,
  options: ListExamsOptions = {},
): Promise<ExamWithClass[]> {
  let query = db
    .from("exams")
    .select("*, classes(id, name), academic_years(id, name)")
    .order("start_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (options.academicYearId) query = query.eq("academic_year_id", options.academicYearId);
  if (options.classId) query = query.eq("class_id", options.classId);
  if (options.published !== undefined) query = query.eq("results_published", options.published);

  return unwrap(await query) as ExamWithClass[];
}

/** One exam with its subjects (teachers only see the subjects they teach). */
export async function getExam(db: DbClient, id: string): Promise<ExamDetail | null> {
  return unwrapOrNull(
    await db
      .from("exams")
      .select(
        "*, classes(id, name), academic_years(id, name), exam_subjects(*, subjects(id, code, name))",
      )
      .eq("id", id)
      .maybeSingle(),
  ) as ExamDetail | null;
}

/** Admin only (enforced by RLS). */
export async function createExam(
  db: DbClient,
  input: TablesInsert<"exams">,
): Promise<Exam> {
  return unwrap(await db.from("exams").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function updateExam(
  db: DbClient,
  id: string,
  changes: TablesUpdate<"exams">,
): Promise<Exam> {
  return unwrap(await db.from("exams").update(changes).eq("id", id).select().single());
}

/**
 * Admin only. Students can see their marks and results only while this is on.
 * (The database records `published_at` itself.)
 */
export async function setResultsPublished(
  db: DbClient,
  id: string,
  published: boolean,
): Promise<Exam> {
  return updateExam(db, id, { results_published: published });
}

/** Admin only. While locked, teachers cannot add or change marks. */
export async function setMarksLocked(
  db: DbClient,
  id: string,
  locked: boolean,
): Promise<Exam> {
  return updateExam(db, id, { marks_locked: locked });
}

/** Admin only. Fails while marks or results still reference the exam. */
export async function deleteExam(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("exams").delete().eq("id", id));
}

// ---- Exam subjects ----------------------------------------------------

/** Admin only (enforced by RLS). Defines max and passing marks for a subject. */
export async function addExamSubject(
  db: DbClient,
  input: TablesInsert<"exam_subjects">,
): Promise<ExamSubject> {
  return unwrap(await db.from("exam_subjects").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function updateExamSubject(
  db: DbClient,
  id: string,
  changes: Pick<TablesUpdate<"exam_subjects">, "total_marks" | "passing_marks" | "exam_date">,
): Promise<ExamSubject> {
  return unwrap(
    await db.from("exam_subjects").update(changes).eq("id", id).select().single(),
  );
}

/** Admin only. Fails while marks have been entered for it. */
export async function removeExamSubject(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("exam_subjects").delete().eq("id", id));
}
