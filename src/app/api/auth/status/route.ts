import { handle, json } from "@/lib/schedule/server/api";
import { sessionFromRequest } from "@/lib/team/server";

/** For the sign-in page: is this device signed in, waiting for approval, or signed out? */
export const GET = handle(async (req) => {
  const me = await sessionFromRequest(req);
  if (!me) return json({ state: "out" });
  return json({ state: me.user.approvedAt ? "ok" : "pending", name: me.user.name });
});
