import { getStore, handle, json } from "@/lib/schedule/server/api";

/** The service worker calls this when an alert lands, so we know alerts are still arriving. */
export const POST = handle(async (req) => {
  const { endpoint } = (await req.json()) as { endpoint?: string };
  if (!endpoint || endpoint.length > 1000) return json({ ok: false }, 400);
  const store = getStore();
  const sub = (await store.listSubs()).find((s) => s.endpoint === endpoint);
  if (!sub) return json({ ok: false }, 404);
  await store.putSub({ ...sub, lastAckAt: new Date().toISOString() });
  return json({ ok: true });
});
