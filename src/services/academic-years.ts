import type { Tables, TablesInsert, TablesUpdate } from "@/types/database";
import { assertOk, unwrap, unwrapOrNull, type DbClient } from "./base";

export type AcademicYear = Tables<"academic_years">;

export async function listAcademicYears(db: DbClient): Promise<AcademicYear[]> {
  return unwrap(
    await db.from("academic_years").select("*").order("start_date", { ascending: false }),
  );
}

/** The year flagged current, or null when none is set. */
export async function getCurrentAcademicYear(db: DbClient): Promise<AcademicYear | null> {
  return unwrapOrNull(
    await db.from("academic_years").select("*").eq("is_current", true).maybeSingle(),
  );
}

/** Admin only (enforced by RLS). */
export async function createAcademicYear(
  db: DbClient,
  input: TablesInsert<"academic_years">,
): Promise<AcademicYear> {
  return unwrap(await db.from("academic_years").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function updateAcademicYear(
  db: DbClient,
  id: string,
  changes: TablesUpdate<"academic_years">,
): Promise<AcademicYear> {
  return unwrap(
    await db.from("academic_years").update(changes).eq("id", id).select().single(),
  );
}

/**
 * Make one year the current one. Two steps because only one row may be
 * current at a time. Admin only (enforced by RLS).
 */
export async function setCurrentAcademicYear(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("academic_years").update({ is_current: false }).eq("is_current", true));
  assertOk(await db.from("academic_years").update({ is_current: true }).eq("id", id));
}
