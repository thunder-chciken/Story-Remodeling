import { handle, json } from "@/lib/schedule/server/api";
import { isAdmin, sessionFromRequest, touchSession } from "@/lib/team/server";

/** "Still here": keeps the device listed as signed in. 401 means it was signed out or the user deleted. */
export const POST = handle(async (req) => {
  const me = await sessionFromRequest(req);
  if (me && !me.user.approvedAt) return json({ error: "pending" }, 403);
  if (me) {
    await touchSession(req, me.session);
    return json({ user: { id: me.user.id, name: me.user.name } });
  }
  if (await isAdmin(req)) return json({ user: { id: "admin", name: "Admin" } });
  return json({ error: "signed-out" }, 401);
});
