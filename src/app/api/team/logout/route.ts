import { handle, json } from "@/lib/schedule/server/api";
import { team, userFromRequest } from "@/lib/team/server";

export const POST = handle(async (req) => {
  const me = await userFromRequest(req);
  if (me) {
    await team().endSessions({ id: me.session.id }, "Signed out");
    await team().addActivity([{ userId: me.user.id, userName: me.user.name, sessionId: me.session.id, device: me.session.device, place: me.session.place, action: "Signed out", target: "", detail: "" }]);
  }
  return json({ ok: true });
});
