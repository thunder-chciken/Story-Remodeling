import { handle, json } from "@/lib/schedule/server/api";
import { deviceOf, memberFromRequest, team } from "@/lib/team/server";

const MAX = 4_000_000; // Vercel accepts about 4.5 MB per request

/**
 * A signed-in device sends the latest copy of its app data (estimates, customers, price book,
 * settings): { deviceId, data }. The admin can then open that person's app, view only.
 */
export const POST = handle(async (req) => {
  const me = await memberFromRequest(req);
  if (!me) return json({ error: "signed-out" }, 401);
  const text = await req.text();
  if (text.length > MAX) return json({ error: "size", message: "Too much data to copy." }, 413);
  const body = JSON.parse(text) as { deviceId?: string; data?: Record<string, unknown> };
  const deviceId = String(body.deviceId ?? "");
  if (!/^[\w-]{10,60}$/.test(deviceId) || !body.data || typeof body.data !== "object" || !Array.isArray(body.data.estimates))
    return json({ error: "data" }, 400);
  // One device = one person: a device can't overwrite another person's copy.
  const existing = (await team().listSnapshots()).find((s) => s.deviceId === deviceId);
  if (existing && existing.userId !== me.user.id) return json({ error: "device" }, 409);
  await team().putSnapshot(
    { deviceId, userId: me.user.id, userName: me.user.name, device: deviceOf(req), updatedAt: new Date().toISOString(), size: text.length },
    body.data,
  );
  return json({ ok: true });
});
