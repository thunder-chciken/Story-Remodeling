import { getStore, handle, json } from "@/lib/schedule/server/api";
import { pushAll } from "@/lib/schedule/server/push";

/** Send a test alert to this device. */
export const POST = handle(async (req) => {
  const { endpoint } = (await req.json().catch(() => ({}))) as {
    endpoint?: string;
  };
  if (!endpoint)
    return json({ error: "This device is not getting alerts yet" }, 400);
  const r = await pushAll(
    getStore(),
    {
      title: "👋 Test alert from Story Remodeling",
      body: "If you can see this, alerts are working on this device.",
      url: "/schedule",
      tag: "test",
    },
    endpoint,
  );
  return json(r);
});
