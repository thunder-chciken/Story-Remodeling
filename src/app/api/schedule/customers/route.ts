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

/** Removes a customer and their reminders, so nothing nags about a deleted person. */
export const DELETE = handle(async (req) => {
  const id = req.nextUrl.searchParams.get("id");
  if (!id || !/^[\w-]{2,64}$/.test(id))
    return json({ error: "id required" }, 400);
  const store = getStore();
  const { items } = await store.getAll();
  await Promise.all(
    items.filter((i) => i.customerId === id).map((i) => store.deleteItem(i.id)),
  );
  await store.deleteCustomer(id);
  return json({ ok: true });
});
