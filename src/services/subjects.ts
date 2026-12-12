import type { Tables, TablesInsert, TablesUpdate } from "@/types/database";
import { assertOk, unwrap, unwrapOrNull, type DbClient } from "./base";

export type Subject = Tables<"subjects">;

export async function listSubjects(
  db: DbClient,
  options: { activeOnly?: boolean } = {},
): Promise<Subject[]> {
  let query = db.from("subjects").select("*").order("code");
  if (options.activeOnly) query = query.eq("is_active", true);
  return unwrap(await query);
}

export async function getSubject(db: DbClient, id: string): Promise<Subject | null> {
  return unwrapOrNull(await db.from("subjects").select("*").eq("id", id).maybeSingle());
}

/** Admin only (enforced by RLS). */
export async function createSubject(
  db: DbClient,
  input: TablesInsert<"subjects">,
): Promise<Subject> {
  return unwrap(await db.from("subjects").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function updateSubject(
  db: DbClient,
  id: string,
  changes: TablesUpdate<"subjects">,
): Promise<Subject> {
  return unwrap(await db.from("subjects").update(changes).eq("id", id).select().single());
}

/**
 * Admin only. Fails while exams or assignments still use the subject;
 * prefer `updateSubject(db, id, { is_active: false })` in that case.
 */
export async function deleteSubject(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("subjects").delete().eq("id", id));
}
