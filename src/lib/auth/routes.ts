/**
 * Route access rules, kept free of framework imports so they can be unit
 * tested on their own (see routes.test.ts). The middleware and the server
 * helpers both use these functions, so there is a single definition of who
 * may open which URL.
 *
 * NOTE: these rules only decide where to send a visitor. The real security
 * boundary for data is Row Level Security in the database.
 */

export type Role = "admin" | "teacher" | "student";

export const ROLES: readonly Role[] = ["admin", "teacher", "student"];

export const LOGIN_PATH = "/login";

/** Reads the portal chosen on the login page (?portal=...). Defaults to student. */
export function parsePortal(value: string | null | undefined): Role {
  return (ROLES as readonly string[]).includes(value ?? "") ? (value as Role) : "student";
}

/** Which portal a `next` path points at, so the login page can preselect it. */
export function portalFromNext(next: string | null | undefined): Role | null {
  return next && next.startsWith("/") ? areaForPath(next) : null;
}

/** Landing page of each role's area. */
export const HOME_PATH: Record<Role, string> = {
  admin: "/admin",
  teacher: "/teacher",
  student: "/student",
};

/** The role area a pathname belongs to (`/admin`, `/admin/...`), or null for public pages. */
export function areaForPath(pathname: string): Role | null {
  for (const role of ROLES) {
    const base = `/${role}`;
    if (pathname === base || pathname.startsWith(`${base}/`)) return role;
  }
  return null;
}

const MAX_NEXT_LENGTH = 300;

/**
 * Validate the `?next=` value used to send a user back where they were going.
 * Only a path inside the user's OWN role area is accepted; anything else
 * (other sites, protocol-relative URLs, other roles' areas, junk) returns null.
 */
export function safeNextPath(
  next: string | null | undefined,
  role: Role,
): string | null {
  if (typeof next !== "string") return null;
  if (next.length === 0 || next.length > MAX_NEXT_LENGTH) return null;
  if (!next.startsWith("/") || next.startsWith("//")) return null;
  if (next.includes("\\") || /[\u0000-\u001f\u007f]/.test(next)) return null;

  let url: URL;
  try {
    url = new URL(next, "http://srms.invalid");
  } catch {
    return null;
  }
  if (url.origin !== "http://srms.invalid") return null;
  if (areaForPath(url.pathname) !== role) return null;

  return `${url.pathname}${url.search}`;
}

/** Where to send a user right after a successful sign-in. */
export function postLoginPath(role: Role, next: string | null | undefined): string {
  return safeNextPath(next, role) ?? HOME_PATH[role];
}

/** The slice of a profile that access decisions need. */
export interface AccessProfile {
  role: Role;
  is_active: boolean;
}

export interface AccessInput {
  pathname: string;
  /** Query string including the leading "?", or "". */
  search?: string;
  /** Supabase confirmed the session with the auth server. */
  authenticated: boolean;
  /** The signed-in user's profile row; null if there is none. */
  profile: AccessProfile | null;
  /** The profile lookup itself failed (database error), as opposed to "no row". */
  profileLookupFailed?: boolean;
}

export type AccessDecision =
  | { type: "allow" }
  /** Send to the sign-in page, remembering where the visitor was going. */
  | { type: "login"; next: string }
  /** Send to a dashboard (the user's own). */
  | { type: "home"; to: string }
  /** Signed in, but not allowed in at all. The session should be ended. */
  | { type: "deny"; reason: "inactive" | "no_profile" }
  /** The database could not be reached or queried. Do not end the session. */
  | { type: "unavailable" };

/** Pages for which the middleware needs to know the user's role. */
export function needsProfile(pathname: string): boolean {
  return pathname === "/" || pathname === LOGIN_PATH || areaForPath(pathname) !== null;
}

/** Decide what to do with a request. Pure function; no I/O. */
export function decideAccess(input: AccessInput): AccessDecision {
  const { pathname, search = "", authenticated, profile } = input;
  const area = areaForPath(pathname);
  const isEntryPage = pathname === "/" || pathname === LOGIN_PATH;

  if (area === null && !isEntryPage) return { type: "allow" };

  if (!authenticated) {
    if (area === null) return { type: "allow" };
    return { type: "login", next: `${pathname}${search}` };
  }

  if (input.profileLookupFailed) return { type: "unavailable" };
  if (!profile) return { type: "deny", reason: "no_profile" };
  if (!profile.is_active) return { type: "deny", reason: "inactive" };

  // Signed-in users do not need the sign-in page; send them to their dashboard.
  if (isEntryPage) return { type: "home", to: HOME_PATH[profile.role] };

  if (profile.role !== area) return { type: "home", to: HOME_PATH[profile.role] };
  return { type: "allow" };
}
