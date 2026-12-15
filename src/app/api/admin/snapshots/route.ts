import { handle, json } from "@/lib/schedule/server/api";
import { isAdmin, team } from "@/lib/team/server";

/** Admin only. No ?id: list every device copy. ?id=<deviceId>: that device's data, to view the person's app. */
export const GET = handle(async (req) => {
  if (!(await isAdmin(req))) return json({ error: "admin" }, 401);
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return json({ snapshots: await team().listSnapshots() });
  const s = await team().getSnapshot(id);
  if (!s) return json({ error: "missing", message: "No copy from that device yet." }, 404);
  return json(s);
});
