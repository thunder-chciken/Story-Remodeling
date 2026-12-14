import type { NextRequest } from "next/server";
import { handle, json } from "@/lib/schedule/server/api";
import { emailOk, isAdmin, newId, newToken, normEmail, sha256, team, type UserRow } from "@/lib/team/server";
import { INVITE_DAYS } from "@/lib/team/types";

const log = (action: string, target: string, detail = "") =>
  team().addActivity([{ userId: null, userName: "Admin", sessionId: null, device: "Admin dashboard", place: "", action, target, detail }]);

const publicUser = (u: UserRow) => ({
  id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, joinedAt: u.joinedAt ?? null,
  invitedAt: u.invitedAt ?? null, inviteExpiresAt: u.inviteExpiresAt ?? null, approvedAt: u.approvedAt ?? null, deletedAt: u.deletedAt ?? null,
});

/** A fresh one-time link for this person; it replaces any earlier link. */
async function newLink(req: NextRequest, u: UserRow) {
  const token = newToken();
  const now = Date.now();
  const user = { ...u, inviteHash: sha256(token), invitedAt: new Date(now).toISOString(), inviteExpiresAt: new Date(now + INVITE_DAYS * 86_400_000).toISOString() };
  await team().putUser(user);
  return { user, link: `${req.nextUrl.origin}/invite?t=${token}` };
}

/** Invite someone: { name, email }. Returns their one-time sign-up link for the admin to email. */
export const POST = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const body = (await req.json()) as { name?: string; email?: string };
  const name = String(body.name ?? "").trim().slice(0, 60);
  const email = normEmail(body.email);
  if (!name) return json({ error: "name", message: "Type a name." }, 400);
  if (!emailOk(email)) return json({ error: "email", message: "Type a valid email address." }, 400);
  if ((await team().listUsers()).some((u) => u.email === email))
    return json({ error: "email", message: "Someone already has that email. Use New link on their row instead." }, 409);
  const { user, link } = await newLink(req, { id: newId(), name, email, createdAt: new Date().toISOString() });
  await log("Invited", name, email);
  return json({ user: publicUser(user), link });
});

/**
 * { id, action: "approve" } lets someone in after they used their link.
 * { id } makes a new link: a fresh invite, or a way to set a new password.
 */
export const PATCH = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const { id, action } = (await req.json()) as { id?: string; action?: string };
  const u = id ? await team().getUser(id) : null;
  if (!u || u.deletedAt) return json({ error: "user", message: "User not found." }, 404);
  if (action === "approve") {
    if (!u.passwordHash) return json({ error: "user", message: `${u.name} hasn't used their link yet.` }, 409);
    const user = { ...u, approvedAt: new Date().toISOString() };
    await team().putUser(user);
    await log("Approved", u.name, u.email);
    return json({ user: publicUser(user) });
  }
  const { user, link } = await newLink(req, u);
  await log(u.joinedAt ? "Made a new-password link" : "Made a new invite link", u.name, u.email);
  return json({ user: publicUser(user), link });
});

/** Delete a user (?id=): signed out on every device, their links stop working. Their changes stay in the log. */
export const DELETE = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const id = req.nextUrl.searchParams.get("id");
  const u = id ? await team().getUser(id) : null;
  if (!u || u.deletedAt) return json({ error: "user", message: "User not found." }, 404);
  await team().putUser({ ...u, deletedAt: new Date().toISOString(), inviteHash: null, inviteExpiresAt: null });
  await team().endSessions({ userId: u.id }, "User deleted by admin");
  await log("Deleted user", u.name, u.email);
  return json({ ok: true });
});
