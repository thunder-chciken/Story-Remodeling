import { NextResponse } from "next/server";
import { handle, json } from "@/lib/schedule/server/api";
import { checkSecret, clearIp, clearTries, clientIp, normEmail, SESSION_COOKIE_NAME, sessionCookieOptions, startSession, team, tooManyTries } from "@/lib/team/server";

// Checked when no account matches, so a wrong email takes as long as a wrong password.
const DUMMY = "00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000";

/** Sign in with email + password. Only people the admin invited have an account. */
export const POST = handle(async (req) => {
  const { email, password } = (await req.json()) as { email?: string; password?: string };
  const e = normEmail(email);
  if (await tooManyTries(`login-ip:${clientIp(req)}`, 20)) return json({ error: "locked", message: "Too many tries. Wait 15 minutes and try again." }, 429);
  if (await tooManyTries(`login:${e}`)) return json({ error: "locked", message: "Too many wrong passwords. Wait 15 minutes and try again." }, 429);
  const user = e ? (await team().listUsers()).find((u) => u.email === e && u.passwordHash) : undefined;
  const good = typeof password === "string" && password.length <= 200 && checkSecret(password, user?.passwordHash ?? DUMMY);
  if (!user || !good) return json({ error: "login", message: "Wrong email or password." }, 401);
  await clearTries(`login:${e}`);
  await clearIp(req);

  const token = await startSession(req, user, "Signed in");
  const res = NextResponse.json({ user: { id: user.id, name: user.name }, pending: !user.approvedAt }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
  return res;
});
