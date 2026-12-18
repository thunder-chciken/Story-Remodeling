import { getStore, handle, json } from "@/lib/schedule/server/api";
import type { SchedItem } from "@/lib/schedule/types";

export const POST = handle(async (req) => {
  const text = await req.text();
  if (text.length > 20_000) return json({ error: "Too large" }, 413);
  const i = JSON.parse(text) as SchedItem;
  if (!i?.id || !i.title?.trim() || Number.isNaN(Date.parse(i.at)))
    return json({ error: "Title and time are required" }, 400);
  i.alerts = (i.alerts ?? [])
    .filter((n) => Number.isFinite(n) && n >= 0)
    .slice(0, 6);
  // Reminder emails go only to a few valid addresses.
  i.remindTo = Array.isArray(i.remindTo)
    ? [...new Set(i.remindTo.map((x) => String(x).trim().toLowerCase()))]
        .filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))
        .slice(0, 5)
    : undefined;
  if (!i.remindTo?.length) delete i.remindTo;
  i.updatedAt = new Date().toISOString();
  await getStore().putItem(i);
  return json(i);
});

export const DELETE = handle(async (req) => {
  const id = req.nextUrl.searchParams.get("id");
  if (!id || !/^[\w-]{6,64}$/.test(id))
    return json({ error: "id required" }, 400);
  await getStore().deleteItem(id);
  return json({ ok: true });
});
