import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/**
 * Connection diagnostic for sign-in problems. Returns NO secrets: only the
 * project reference (already public in the browser bundle), the KIND of key
 * (never the key itself) and whether Supabase Auth accepts that key.
 * Compare `projectRef` with the one in your Supabase dashboard URL.
 */
export async function GET() {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json({ configured: false, problem: "URL or key missing on the server" });
  }

  let host = "";
  try {
    host = new URL(config.url).hostname;
  } catch {
    return NextResponse.json({ configured: true, problem: "NEXT_PUBLIC_SUPABASE_URL is not a valid URL" });
  }

  const keyKind = config.key.startsWith("sb_publishable_")
    ? "publishable"
    : config.key.startsWith("sb_secret_")
      ? "SECRET (wrong! use the publishable key)"
      : config.key.split(".").length === 3
        ? "legacy JWT (anon or service_role)"
        : "unknown format";

  let authStatus: number | string;
  try {
    const res = await fetch(`${config.url.replace(/\/$/, "")}/auth/v1/settings`, {
      headers: { apikey: config.key },
      cache: "no-store",
    });
    authStatus = res.status;
  } catch {
    authStatus = "unreachable";
  }

  return NextResponse.json({
    configured: true,
    projectRef: host.split(".")[0],
    urlHost: host,
    keyKind,
    authSettingsStatus: authStatus, // 200 = key accepted by this project
    hint:
      authStatus === "unreachable"
        ? "The server could not reach Supabase at all (network or wrong URL)."
        : authStatus === 200
        ? "URL and key match. If sign-in still fails, the user does not exist in THIS project or the password differs."
        : "Supabase rejected the key for this URL. URL and key probably belong to different projects.",
  });
}
