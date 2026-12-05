import "server-only";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Server-side bridge to My Schedule Bot. The estimate app never holds Schedule Bot's
 * database keys: it signs in with Jason's Schedule Bot passcode, keeps Schedule Bot's
 * session in its own private cookie, and forwards only the data and item calls.
 */
export const SCHEDULE_BOT_URL = (process.env.SCHEDULE_BOT_URL || "https://my-schedule-bot.vercel.app").replace(/\/$/, "");
export const COOKIE = "sched_session";
export const MAX_AGE = 60 * 60 * 24 * 180; // matches Schedule Bot: 6 months per device

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

const clientIp = (req: NextRequest) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();

/** Call a Schedule Bot API path with this device's saved session. */
export async function forward(req: NextRequest, path: string, init: { method: string; body?: string }) {
  const session = req.cookies.get(COOKIE)?.value;
  if (!session) return json({ error: "locked" }, 401);
  try {
    const res = await fetch(`${SCHEDULE_BOT_URL}${path}`, {
      method: init.method,
      body: init.body,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Cookie: `sb_session=${session}`,
        ...(clientIp(req) ? { "X-Forwarded-For": clientIp(req) } : {}),
      },
    });
    const body = await res.json().catch(() => ({ error: "Schedule Bot sent an unexpected reply" }));
    const out = json(body, res.status);
    if (res.status === 401) out.cookies.delete(COOKIE); // session expired or passcode changed
    return out;
  } catch {
    return json({ error: "offline", message: "Can't reach Schedule Bot right now." }, 502);
  }
}

/** Sign in to Schedule Bot with its passcode and keep its session for this device. */
export async function login(req: NextRequest) {
  const { passcode } = (await req.json().catch(() => ({}))) as { passcode?: string };
  if (!passcode) return json({ error: "Enter the passcode" }, 400);
  let res: Response;
  try {
    res = await fetch(`${SCHEDULE_BOT_URL}/api/login`, {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...(clientIp(req) ? { "X-Forwarded-For": clientIp(req) } : {}) },
      body: JSON.stringify({ passcode: String(passcode) }),
    });
  } catch {
    return json({ error: "Can't reach Schedule Bot right now." }, 502);
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) return json({ error: body.error ?? "Sign-in failed" }, res.status);
  const session = (res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""])
    .map((c) => /(?:^|;\s*)sb_session=([^;]+)/.exec(c)?.[1])
    .find(Boolean);
  if (!session) return json({ error: "Schedule Bot did not return a session" }, 502);
  const out = json({ ok: true });
  out.cookies.set(COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
  return out;
}
