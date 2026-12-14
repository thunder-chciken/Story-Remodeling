import { handle, json } from "@/lib/schedule/server/api";
import { hashSecret, isAdmin, newId, team } from "@/lib/team/server";
import { PIN_LENGTH } from "@/lib/team/types";

const pinOk = (p: unknown): p is string => typeof p === "string" && new RegExp(`^\\d{${PIN_LENGTH}}$`).test(p);
const log = (action: string, target: string, detail = "") =>
  team().addActivity([{ userId: null, userName: "Admin", sessionId: null, device: "Admin dashboard", place: "", action, target, detail }]);

/** Add a user: { name, pin } */
export const POST = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const { name, pin } = (await req.json()) as { name?: string; pin?: string };
  const n = String(name ?? "").trim().slice(0, 60);
  if (!n) return json({ error: "name", message: "Type a name." }, 400);
  if (!pinOk(pin)) return json({ error: "pin", message: `PIN must be ${PIN_LENGTH} digits.` }, 400);
  if ((await team().listUsers()).some((u) => u.name.toLowerCase() === n.toLowerCase()))
    return json({ error: "name", message: "Someone already has that name." }, 409);
  const user = { id: newId(), name: n, pinHash: hashSecret(pin), createdAt: new Date().toISOString() };
  await team().putUser(user);
  await log("Added user", n);
  return json({ user: { id: user.id, name: user.name, createdAt: user.createdAt } });
});

/** Change a user's PIN or name: { id, pin?, name? }. A new PIN signs them out everywhere. */
export const PATCH = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const { id, pin, name } = (await req.json()) as { id?: string; pin?: string; name?: string };
  const u = id ? await team().getUser(id) : null;
  if (!u || u.deletedAt) return json({ error: "user", message: "User not found." }, 404);
  if (pin !== undefined && !pinOk(pin)) return json({ error: "pin", message: `PIN must be ${PIN_LENGTH} digits.` }, 400);
  const newName = name !== undefined ? String(name).trim().slice(0, 60) : u.name;
  if (!newName) return json({ error: "name", message: "Type a name." }, 400);
  await team().putUser({ ...u, name: newName, pinHash: pin ? hashSecret(pin) : u.pinHash });
  if (pin) await team().endSessions({ userId: u.id }, "PIN changed by admin");
  await log(pin ? "Changed PIN" : "Renamed user", newName, name !== undefined && newName !== u.name ? `was ${u.name}` : "");
  return json({ ok: true });
});

/** Delete a user (?id=): they're signed out on every device and can't sign in again. Their changes stay in the log. */
export const DELETE = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const id = req.nextUrl.searchParams.get("id");
  const u = id ? await team().getUser(id) : null;
  if (!u || u.deletedAt) return json({ error: "user", message: "User not found." }, 404);
  await team().putUser({ ...u, deletedAt: new Date().toISOString() });
  await team().endSessions({ userId: u.id }, "User deleted by admin");
  await log("Deleted user", u.name);
  return json({ ok: true });
});
