import { NextResponse } from "next/server";
import { handle, json } from "@/lib/schedule/server/api";
import { hashSecret, isAdmin, SESSION_COOKIE_NAME, sessionCookieOptions, startSession, team, userByInvite } from "@/lib/team/server";
import { PASSWORD_MIN } from "@/lib/team/types";

const GONE = { error: "invite", message: "This link has expired or was already used. Ask for a new invite." };

/** What the invite page shows: whose invite this is (?t=). */
export const GET = handle(async (req) => {
  const u = await userByInvite(req.nextUrl.searchParams.get("t"));
  if (!u) return json(GONE, 410);
  return json({ name: u.name, email: u.email, reset: !!u.joinedAt });
});

/**
 * Create the account (or a new password) from the link: { t, password }. A new person can't get in
 * until the admin approves them. Someone the admin already approved stays approved when they set a
 * new password, so a new-password link lets its holder straight in: send it only to their own email.
 * (Used on a device already unlocked with the admin passcode, any link counts as approved.)
 */
export const POST = handle(async (req) => {
  const { t, password } = (await req.json()) as { t?: string; password?: string };
  const u = await userByInvite(t);
  if (!u) return json(GONE, 410);
  if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > 200)
    return json({ error: "password", message: `Use at least ${PASSWORD_MIN} characters.` }, 400);

  const reset = !!u.joinedAt;
  const now = new Date().toISOString();
  const approvedAt = (await isAdmin(req)) ? now : reset ? (u.approvedAt ?? null) : null;
  const user = { ...u, passwordHash: hashSecret(password), inviteHash: null, inviteExpiresAt: null, joinedAt: u.joinedAt ?? now, approvedAt };
  await team().putUser(user);
  // A new password signs out every other device that used the old one.
  await team().endSessions({ userId: u.id }, "New password set");
  const action = reset ? "Set a new password" : "Joined";
  const token = await startSession(req, user, approvedAt ? action : `${action}, waiting for approval`);
  const res = NextResponse.json({ user: { id: user.id, name: user.name }, pending: !approvedAt }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
  return res;
});
