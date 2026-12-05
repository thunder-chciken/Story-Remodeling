import { getStore, handle, json } from "@/lib/schedule/server/api";
import { DEFAULT_SETTINGS, type SchedSettings } from "@/lib/schedule/types";

export const POST = handle(async (req) => {
  const s = {
    ...DEFAULT_SETTINGS,
    ...((await req.json()) as Partial<SchedSettings>),
  };
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: s.timezone });
  } catch {
    s.timezone = DEFAULT_SETTINGS.timezone;
  }
  await getStore().putSettings(s);
  return json(s);
});
