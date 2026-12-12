import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Every service function takes the Supabase client as its first argument.
 * Pass the server client (`@/lib/supabase/server`) from Server Components and
 * Server Actions, or the browser client (`@/lib/supabase/client`) from Client
 * Components. Either way the signed-in user's Row Level Security applies.
 */
export type DbClient = SupabaseClient<Database>;

/** Thrown by every service function when a query fails. */
export class ServiceError extends Error {
  readonly code: string | undefined;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "ServiceError";
    this.code = code;
  }

  /** Row Level Security or a missing privilege rejected the request. */
  get isPermissionDenied() {
    return this.code === "42501";
  }

  /** A unique constraint was violated (duplicate). */
  get isDuplicate() {
    return this.code === "23505";
  }

  /** A foreign key was violated (missing parent, or row still in use). */
  get isForeignKeyViolation() {
    return this.code === "23503";
  }

  /** A CHECK constraint or integrity trigger rejected the data. */
  get isInvalidData() {
    return this.code === "23514";
  }
}

/** Return `data`, or throw a ServiceError if the query failed. */
export function unwrap<T>(result: {
  data: T | null;
  error: PostgrestError | null;
}): T {
  if (result.error) {
    throw new ServiceError(result.error.message, result.error.code);
  }
  if (result.data === null) {
    throw new ServiceError("The query returned no data.");
  }
  return result.data;
}

/** Like unwrap, but a missing row (single-row lookups) returns null. */
export function unwrapOrNull<T>(result: {
  data: T | null;
  error: PostgrestError | null;
}): T | null {
  if (result.error) {
    throw new ServiceError(result.error.message, result.error.code);
  }
  return result.data;
}

/** Throw if a mutation that returns nothing failed. */
export function assertOk(result: { error: PostgrestError | null }): void {
  if (result.error) {
    throw new ServiceError(result.error.message, result.error.code);
  }
}

export interface PageOptions {
  /** 1-based page number. Default 1. */
  page?: number;
  /** Rows per page. Default 25, capped at 100. */
  pageSize?: number;
}

export interface Page<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** Inclusive row range for Supabase `.range()` plus the normalised numbers. */
export function toRange({ page = 1, pageSize = 25 }: PageOptions = {}) {
  const safeSize = Math.min(Math.max(Math.trunc(pageSize), 1), 100);
  const safePage = Math.max(Math.trunc(page), 1);
  const from = (safePage - 1) * safeSize;
  return { from, to: from + safeSize - 1, page: safePage, pageSize: safeSize };
}

/**
 * Escape user text for use inside a PostgREST `.or()` / `ilike` filter so
 * characters with special meaning cannot change the query.
 */
export function escapeSearch(term: string): string {
  return term
    .trim()
    .replace(/[\\%_]/g, (c) => `\\${c}`) // LIKE wildcards
    .replace(/[,()"]/g, " "); // PostgREST filter syntax
}
