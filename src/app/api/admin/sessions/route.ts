import { handle, json } from "@/lib/schedule/server/api";
import { isAdmin, team } from "@/lib/team/server";

/** Sign one device out (?id=). */
export const DELETE = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return json({ error: "id" }, 400);
  const s = (await team().listSessions(true)).find((x) => x.id === id);
  await team().endSessions({ id }, "Signed out by admin");
  if (s) {
    const u = await team().getUser(s.userId);
    await team().addActivity([{ userId: null, userName: "Admin", sessionId: null, device: "Admin dashboard", place: "", action: "Signed out a device", target: u?.name ?? "", detail: [s.device, s.place].filter(Boolean).join(" · ") }]);
  }
  return json({ ok: true });
});
