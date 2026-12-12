import type { Tables, TablesInsert } from "@/types/database";
import { assertOk, unwrap, type DbClient } from "./base";

export type Result = Tables<"results">;

export type ResultWithExam = Result & {
  exams: Pick<
    Tables<"exams">,
    "id" | "name" | "exam_type" | "academic_year_id" | "class_id" | "published_at"
  > | null;
};

/**
 * A student's results, newest first. Students see only their own and only for
 * published exams; admins can read anyone's. Teachers have no access.
 */
export async function listResultsForStudent(
  db: DbClient,
  studentId: string,
): Promise<ResultWithExam[]> {
  return unwrap(
    await db
      .from("results")
      .select("*, exams(id, name, exam_type, academic_year_id, class_id, published_at)")
      .eq("student_id", studentId)
      .order("generated_at", { ascending: false }),
  ) as ResultWithExam[];
}

/** All results for an exam (admin only in practice; RLS filters for others). */
export async function listResultsForExam(db: DbClient, examId: string): Promise<Result[]> {
  return unwrap(
    await db
      .from("results")
      .select("*")
      .eq("exam_id", examId)
      .order("percentage", { ascending: false }),
  );
}

/**
 * Admin only (enforced by RLS). Stores already-computed result rows; one per
 * student per exam, replacing any existing row.
 *
 * Phase 2 deliberately does NOT calculate grades, GPA or CGPA: the grading
 * scale has not been decided yet (see PHASE-2-SETUP.md). Calculation is
 * Phase 6.
 */
export async function saveResults(
  db: DbClient,
  rows: TablesInsert<"results">[],
): Promise<Result[]> {
  if (rows.length === 0) return [];
  return unwrap(
    await db.from("results").upsert(rows, { onConflict: "exam_id,student_id" }).select(),
  );
}

/** Admin only. */
export async function deleteResultsForExam(db: DbClient, examId: string): Promise<void> {
  assertOk(await db.from("results").delete().eq("exam_id", examId));
}
