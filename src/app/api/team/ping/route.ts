import { handle, json } from "@/lib/schedule/server/api";
import { touchSession, userFromRequest } from "@/lib/team/server";

/** "Still here": keeps the device listed as signed in. 401 means the user was signed out or deleted. */
export const POST = handle(async (req) => {
  const me = await userFromRequest(req);
  if (!me) return json({ error: "signed-out" }, 401);
  await touchSession(req, me.session);
  return json({ user: { id: me.user.id, name: me.user.name } });
});
