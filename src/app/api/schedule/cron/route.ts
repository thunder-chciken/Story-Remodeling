import type { NextRequest } from "next/server";
import { getStore, json } from "@/lib/schedule/server/api";
import { runReminders } from "@/lib/schedule/server/engine";

export const maxDuration = 30;

// Called every minute by Supabase pg_cron (supabase/cron.sql) with ?key=<cron_token from the database>.
export async function GET(req: NextRequest) {
  const given =
    req.headers.get("authorization")?.replace("Bearer ", "") ??
    req.nextUrl.searchParams.get("key");
  if (!given) return json({ error: "unauthorized" }, 401);
  const store = getStore();
  const token =
    process.env.CRON_SECRET === given
      ? given
      : await store.getConfig<string>("cron_token");
  if (!token || token !== given) return json({ error: "unauthorized" }, 401);
  const result = await runReminders(store);
  console.log("[cron] reminder check", result);
  return json(result);
}
