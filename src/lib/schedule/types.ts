/**
 * The schedule: callbacks, appointments, emails and to-dos, with phone alerts.
 * Stored in this app's own Supabase database (supabase/schema.sql).
 */

export type Stage = "lead" | "estimate" | "active" | "done";
export type LogType = "call" | "text" | "email" | "note" | "visit";

export type LogEntry = {
  id: string;
  at: string;
  type: LogType;
  text?: string;
  missed?: boolean;
};

export type SchedCustomer = {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  stage: Stage;
  createdAt: string;
  updatedAt: string;
  lastContactAt?: string;
  log: LogEntry[];
};

export type ItemKind = "appointment" | "callback" | "email" | "task";

export type SchedItem = {
  id: string;
  kind: ItemKind;
  title: string;
  customerId?: string;
  /** When it is due / starts (ISO) */
  at: string;
  durationMin?: number;
  location?: string;
  notes?: string;
  done: boolean;
  doneAt?: string;
  createdAt: string;
  updatedAt: string;
  /** Minutes before `at` to send a phone alert. 0 = right on time. */
  alerts: number[];
  /** Set on the follow-up made when an estimate is emailed. */
  estimateId?: string;
  /** Who gets a reminder email when this comes due (estimate follow-ups). */
  remindTo?: string[];
};

export type SchedSettings = {
  ownerName: string;
  timezone: string;
  /** Turn orange when something is due within this many hours */
  warnHours: number;
  /** Turn red when something is due within this many minutes */
  urgentMinutes: number;
  /** Warn about leads/estimates not contacted in this many days */
  staleLeadDays: number;
  /** Re-alert about overdue callbacks every N hours (0 = never) */
  nagHours: number;
  morningBriefing: boolean;
  briefingHour: number;
  /** No nagging between these hours (appointment alerts still come through) */
  quietStart: number;
  quietEnd: number;
};

export const DEFAULT_SETTINGS: SchedSettings = {
  ownerName: "Jason",
  timezone: "America/Chicago",
  warnHours: 24,
  urgentMinutes: 60,
  staleLeadDays: 3,
  nagHours: 3,
  morningBriefing: true,
  briefingHour: 7,
  quietStart: 21,
  quietEnd: 7,
};

export type SchedData = {
  customers: SchedCustomer[];
  items: SchedItem[];
  settings: SchedSettings;
};

/** A phone/tablet/computer that gets alerts. */
export type PushSub = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  device?: string;
  createdAt: string;
  lastSentAt?: string;
  lastAckAt?: string;
  confirmedAt?: string;
};

// Short names the server code uses.
export type Customer = SchedCustomer;
export type Item = SchedItem;
export type Settings = SchedSettings;
export type AppData = SchedData;

export const KINDS: { id: ItemKind; label: string }[] = [
  { id: "callback", label: "Call Back" },
  { id: "appointment", label: "Appointment" },
  { id: "email", label: "Email" },
  { id: "task", label: "To-Do" },
];

/** Default alerts for each kind of reminder. */
export const DEFAULT_ALERTS: Record<ItemKind, number[]> = {
  appointment: [1440, 60, 15],
  callback: [0],
  email: [0],
  task: [0],
};

export const ALERT_OPTIONS = [
  { min: 0, label: "On time" },
  { min: 15, label: "15 min before" },
  { min: 60, label: "1 hour before" },
  { min: 120, label: "2 hours before" },
  { min: 1440, label: "1 day before" },
];

export type Level = "green" | "orange" | "red" | "done";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Green = plenty of time, orange = coming up soon, red = right now or overdue. */
export function itemLevel(
  item: SchedItem,
  now: number,
  s: SchedSettings,
): Level {
  if (item.done) return "done";
  const left = new Date(item.at).getTime() - now;
  if (left <= (s.urgentMinutes ?? 60) * MIN) return "red";
  if (left <= (s.warnHours ?? 24) * HOUR) return "orange";
  return "green";
}

/** "in 2d 4h", "in 14m", "3h late" */
export function countdown(iso: string, now: number): string {
  const diff = new Date(iso).getTime() - now;
  const ms = Math.abs(diff);
  const d = Math.floor(ms / DAY);
  const h = Math.floor((ms % DAY) / HOUR);
  const m = Math.floor((ms % HOUR) / MIN);
  const t =
    d >= 1
      ? `${d}d ${h}h`
      : h >= 1
        ? `${h}h ${m}m`
        : `${Math.max(m, diff < 0 ? 1 : 0)}m`;
  return diff < 0 ? `${t} late` : `in ${t}`;
}

/** Leads and estimates go stale if he has not talked to them in a while. */
export function staleLevel(
  c: SchedCustomer,
  now: number,
  s: SchedSettings,
): Level | "none" {
  if (c.stage !== "lead" && c.stage !== "estimate") return "none";
  const since = c.lastContactAt ?? c.createdAt;
  const days = since ? (now - new Date(since).getTime()) / DAY : Infinity;
  if (days >= s.staleLeadDays) return "red";
  if (days >= Math.max(1, s.staleLeadDays - 1)) return "orange";
  return "green";
}

const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date | number | string) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
export const timeValue = (d: Date | string) => {
  const x = new Date(d);
  return `${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
export const fromLocal = (date: string, time: string) =>
  new Date(`${date}T${time || "09:00"}`).toISOString();
export const fmtTime = (d: Date | string) =>
  new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function fmtWhen(iso: string, now = Date.now()) {
  const d = new Date(iso);
  const k = dayKey(d);
  const day =
    k === dayKey(now)
      ? "Today"
      : k === dayKey(now + DAY)
        ? "Tomorrow"
        : k === dayKey(now - DAY)
          ? "Yesterday"
          : d.toLocaleDateString([], {
              weekday: "short",
              month: "short",
              day: "numeric",
            });
  return `${day} · ${fmtTime(d)}`;
}

const at = (base: Date, days: number, h: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(h, 0, 0, 0);
  return d;
};
const roundUp = (t: number, mins = 5) =>
  Math.ceil(t / (mins * MIN)) * mins * MIN;

/** Quick-pick times. */
export function quickTimes(now = new Date()) {
  const t = now.getTime();
  const list: { label: string; date: Date }[] = [
    { label: "In 1 hour", date: new Date(roundUp(t + HOUR)) },
    { label: "In 3 hours", date: new Date(roundUp(t + 3 * HOUR)) },
  ];
  if (now.getHours() < 17)
    list.push({ label: "Tonight 6 PM", date: at(now, 0, 18) });
  list.push({ label: "Tomorrow 9 AM", date: at(now, 1, 9) });
  list.push({ label: "In 3 days", date: at(now, 3, 9) });
  const toMonday = (8 - now.getDay()) % 7 || 7;
  list.push({ label: "Next Monday", date: at(now, toMonday, 9) });
  return list;
}

/** Ids are uuids without dashes. */
export const schedId = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
  ).replace(/-/g, "");
