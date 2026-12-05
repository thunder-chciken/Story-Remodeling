import { getStore, handle, json } from "@/lib/schedule/server/api";
import { runReminders } from "@/lib/schedule/server/engine";

// While the app is open on any device it nudges the reminder check every minute.
export const POST = handle(async () => json(await runReminders(getStore())));
