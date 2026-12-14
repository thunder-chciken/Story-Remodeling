import { handle, json } from "@/lib/schedule/server/api";
import { deviceOf, isAdmin, memberFromRequest, placeOf, team } from "@/lib/team/server";
import type { ActivityEvent } from "@/lib/team/types";

const clip = (v: unknown, n: number) => String(v ?? "").slice(0, n);

/** Changes made in the app, from a signed-in device (or the admin using the app). */
export const POST = handle(async (req) => {
  const body = (await req.json()) as { events?: ActivityEvent[] };
  const events = Array.isArray(body.events) ? body.events.slice(0, 200) : [];
  const me = await memberFromRequest(req);
  if (!me && !(await isAdmin(req))) return json({ error: "signed-out" }, 401);
  const device = me?.session.device ?? deviceOf(req);
  const place = placeOf(req) || me?.session.place || "";
  await team().addActivity(
    events
      .filter((e) => e && e.action)
      .map((e) => {
        const at = Date.parse(e.at);
        return {
          at: Number.isFinite(at) && at <= Date.now() + 60_000 ? new Date(at).toISOString() : undefined,
          userId: me?.user.id ?? null,
          userName: me?.user.name ?? "Admin",
          sessionId: me?.session.id ?? null,
          device,
          place,
          action: clip(e.action, 80),
          target: clip(e.target, 160),
          detail: clip(e.detail, 300),
        };
      }),
  );
  return json({ ok: true, saved: events.length });
});
