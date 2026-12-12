import type { Tables, TablesInsert, TablesUpdate } from "@/types/database";
import { assertOk, unwrap, unwrapOrNull, type DbClient } from "./base";

export type SchoolClass = Tables<"classes">;
export type Section = Tables<"sections">;
export type ClassWithSections = SchoolClass & { sections: Section[] };

// ---- Classes ----------------------------------------------------------

export async function listClasses(db: DbClient): Promise<ClassWithSections[]> {
  return unwrap(
    await db
      .from("classes")
      .select("*, sections(*)")
      .order("name")
      .order("name", { referencedTable: "sections" }),
  ) as ClassWithSections[];
}

export async function getClass(db: DbClient, id: string): Promise<ClassWithSections | null> {
  return unwrapOrNull(
    await db.from("classes").select("*, sections(*)").eq("id", id).maybeSingle(),
  ) as ClassWithSections | null;
}

/** Admin only (enforced by RLS). */
export async function createClass(
  db: DbClient,
  input: TablesInsert<"classes">,
): Promise<SchoolClass> {
  return unwrap(await db.from("classes").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function updateClass(
  db: DbClient,
  id: string,
  changes: TablesUpdate<"classes">,
): Promise<SchoolClass> {
  return unwrap(await db.from("classes").update(changes).eq("id", id).select().single());
}

/**
 * Admin only. Fails with a foreign-key error while sections, enrollments or
 * exams still use the class.
 */
export async function deleteClass(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("classes").delete().eq("id", id));
}

// ---- Sections ---------------------------------------------------------

export async function listSections(db: DbClient, classId: string): Promise<Section[]> {
  return unwrap(
    await db.from("sections").select("*").eq("class_id", classId).order("name"),
  );
}

/** Admin only (enforced by RLS). */
export async function createSection(
  db: DbClient,
  input: TablesInsert<"sections">,
): Promise<Section> {
  return unwrap(await db.from("sections").insert(input).select().single());
}

/** Admin only (enforced by RLS). */
export async function updateSection(
  db: DbClient,
  id: string,
  changes: Pick<TablesUpdate<"sections">, "name" | "capacity">,
): Promise<Section> {
  return unwrap(await db.from("sections").update(changes).eq("id", id).select().single());
}

/** Admin only. Fails while enrollments or assignments still use the section. */
export async function deleteSection(db: DbClient, id: string): Promise<void> {
  assertOk(await db.from("sections").delete().eq("id", id));
}
