import { getStore, handle, json } from "@/lib/schedule/server/api";
import type { SchedCustomer } from "@/lib/schedule/types";

export const POST = handle(async (req) => {
  const c = (await req.json()) as SchedCustomer;
  if (!c?.id || !c.name?.trim())
    return json({ error: "A name is required" }, 400);
  c.log = (c.log ?? []).slice(0, 500);
  c.updatedAt = new Date().toISOString();
  await getStore().putCustomer(c);
  return json(c);
});
