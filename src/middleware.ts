import { NextResponse, type NextRequest } from "next/server";
import {
  areaForPath,
  decideAccess,
  LOGIN_PATH,
  needsProfile,
  type AccessProfile,
} from "@/lib/auth/routes";
import { createMiddlewareClient } from "@/lib/supabase/middleware";

/**
 * Runs before every page request.
 *  1. Refreshes the Supabase session cookie.
 *  2. Confirms the session with Supabase (getUser, not just the cookie).
 *  3. Applies the route rules in lib/auth/routes.ts.
 *
 * This is a convenience layer that sends people to the right place. The
 * role/layout checks (lib/auth/session.ts) and Row Level Security in the
 * database enforce access independently.
 */
export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const client = createMiddlewareClient(request);

  // Without Supabase settings nobody can be signed in, so keep protected areas closed.
  if (!client) {
    if (areaForPath(pathname) !== null) {
      return redirectTo(request, LOGIN_PATH, { error: "config" });
    }
    return NextResponse.next();
  }

  const { supabase, getResponse } = client;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: AccessProfile | null = null;
  let profileLookupFailed = false;

  if (user && needsProfile(pathname)) {
    const { data, error } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();
    if (error) profileLookupFailed = true;
    else profile = data;
  }

  const decision = decideAccess({
    pathname,
    search,
    authenticated: user !== null,
    profile,
    profileLookupFailed,
  });

  switch (decision.type) {
    case "login":
      return withCookies(
        redirectTo(request, LOGIN_PATH, { next: decision.next }),
        getResponse(),
      );

    case "home":
      return withCookies(redirectTo(request, decision.to), getResponse());

    case "unavailable":
      return withCookies(
        redirectTo(request, LOGIN_PATH, { error: "unavailable" }),
        getResponse(),
      );

    case "deny": {
      // End the session so the user is not stuck in a redirect loop.
      await supabase.auth.signOut();
      return withCookies(
        redirectTo(request, LOGIN_PATH, { error: decision.reason }),
        getResponse(),
      );
    }

    case "allow": {
      const response = getResponse();
      if (areaForPath(pathname) !== null) {
        // Signed-in pages must never be served from a shared or back/forward cache.
        response.headers.set("Cache-Control", "private, no-store");
      }
      return response;
    }
  }
}

function redirectTo(
  request: NextRequest,
  path: string,
  params: Record<string, string> = {},
) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = "";
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url);
}

/** Carry refreshed or cleared auth cookies over onto a redirect response. */
function withCookies(redirect: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  // Everything except static assets and Next.js internals.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2)$).*)",
  ],
};
