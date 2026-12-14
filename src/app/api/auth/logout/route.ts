import { NextResponse } from "next/server";
import { handle } from "@/lib/schedule/server/api";
import { memberFromRequest, SESSION_COOKIE_NAME, team } from "@/lib/team/server";

/** Sign this device out. Always clears the cookie, even if the session was already ended. */
export const POST = handle(async (req) => {
  const me = await memberFromRequest(req);
  if (me) {
    await team().endSessions({ id: me.session.id }, "Signed out");
    await team().addActivity([{ userId: me.user.id, userName: me.user.name, sessionId: me.session.id, device: me.session.device, place: me.session.place, action: "Signed out", target: "", detail: "" }]);
  }
  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return res;
});
