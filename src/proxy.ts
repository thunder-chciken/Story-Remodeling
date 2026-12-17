import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, isAdmin, memberFromRequest, SESSION_COOKIE_NAME } from "@/lib/team/server";

/**
 * The app is invite-only. Nothing opens without a signed-in account (or the admin passcode):
 *  - pages send you to /login
 *  - server routes answer 401
 * Open to everyone: the sign-in and invite pages, the admin page (it asks for the passcode),
 * the admin routes (each checks the passcode cookie itself), the alert timer (its own key) and
 * the sign-in check (ping).
 */
const OPEN_PAGES = ["/login", "/invite", "/admin"];
// /api/team/ping checks the sign-in itself, so it can tell "waiting for approval" apart from "signed out".
const OPEN_API = ["/api/auth/", "/api/admin/", "/api/schedule/cron", "/api/team/ping", "/api/version"];

const under = (p: string, base: string) => p === base.replace(/\/$/, "") || p.startsWith(base.endsWith("/") ? base : `${base}/`);

// The app's home is storyestimates.com. Pages opened at the old Vercel address go there, keeping the
// path (so old invite links still work). Server routes stay put, so the alert timer and devices still
// open at the old address keep working until they reload.
const OLD_HOST = "story-remodeling.vercel.app";
const HOME = "https://storyestimates.com";

export async function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname;

  if (req.headers.get("host") === OLD_HOST && !p.startsWith("/api/"))
    return NextResponse.redirect(new URL(p + req.nextUrl.search, HOME), 308);

  if (p.startsWith("/api/")) {
    if (OPEN_API.some((b) => under(p, b))) return NextResponse.next();
    try {
      if ((await memberFromRequest(req)) || (await isAdmin(req))) return NextResponse.next();
    } catch (e) {
      console.error("[proxy]", e);
      return NextResponse.json({ error: "server", message: "Couldn't check the sign-in. Try again." }, { status: 503 });
    }
    return NextResponse.json({ error: "signed-out", message: "Sign in first." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  if (OPEN_PAGES.some((b) => under(p, b))) return NextResponse.next();
  // Pages hold no data (estimates live on each device); the app double-checks the sign-in as it opens.
  if (req.cookies.has(SESSION_COOKIE_NAME) || req.cookies.has(ADMIN_COOKIE_NAME)) return NextResponse.next();
  const to = req.nextUrl.clone();
  to.pathname = "/login";
  to.search = "";
  return NextResponse.redirect(to);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|pwa-icon|.*\\.(?:svg|png|jpg|jpeg|ico|txt|webmanifest)$).*)"],
};
