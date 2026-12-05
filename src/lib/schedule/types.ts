/**
 * Shapes shared with My Schedule Bot (github.com/thunder-chciken/My-Schedule-Bot, lib/types.ts).
 * Schedule Bot owns this data; the estimate app reads and edits it through /api/schedule/*.
 * Keep these in step with Schedule Bot so its alert engine keeps working on items saved here.
 */

export type Stage = "lead" | "estimate" | "active" | "done";
export type LogType = "call" | "text" | "email" | "note" | "visit";

export type LogEntry = { id: string; at: string; type: LogType; text?: string; missed?: boolean };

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
  /** Minutes before `at` that Schedule Bot sends a phone alert. */
  alerts: number[];
};

export type SchedSettings = {
  ownerName: string;
  timezone: string;
  warnHours: number;
  urgentMinutes: number;
  staleLeadDays: number;
  [k: string]: unknown;
};

export type SchedData = { customers: SchedCustomer[]; items: SchedItem[]; settings: SchedSettings };

export const KINDS: { id: ItemKind; label: string }[] = [
  { id: "callback", label: "Call Back" },
  { id: "appointment", label: "Appointment" },
  { id: "email", label: "Email" },
  { id: "task", label: "To-Do" },
];

/** Same defaults Schedule Bot uses, so phone alerts behave the same wherever an item is made. */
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

/** Green = plenty of time, orange = coming up soon, red = right now or overdue (Schedule Bot's colors). */
export function itemLevel(item: SchedItem, now: number, s: SchedSettings): Level {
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
  const t = d >= 1 ? `${d}d ${h}h` : h >= 1 ? `${h}h ${m}m` : `${Math.max(m, diff < 0 ? 1 : 0)}m`;
  return diff < 0 ? `${t} late` : `in ${t}`;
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
export const fromLocal = (date: string, time: string) => new Date(`${date}T${time || "09:00"}`).toISOString();
export const fmtTime = (d: Date | string) => new Date(d).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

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
          : d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  return `${day} · ${fmtTime(d)}`;
}

const at = (base: Date, days: number, h: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(h, 0, 0, 0);
  return d;
};
const roundUp = (t: number, mins = 5) => Math.ceil(t / (mins * MIN)) * mins * MIN;

/** Quick-pick times, as in Schedule Bot. */
export function quickTimes(now = new Date()) {
  const t = now.getTime();
  const list: { label: string; date: Date }[] = [
    { label: "In 1 hour", date: new Date(roundUp(t + HOUR)) },
    { label: "In 3 hours", date: new Date(roundUp(t + 3 * HOUR)) },
  ];
  if (now.getHours() < 17) list.push({ label: "Tonight 6 PM", date: at(now, 0, 18) });
  list.push({ label: "Tomorrow 9 AM", date: at(now, 1, 9) });
  list.push({ label: "In 3 days", date: at(now, 3, 9) });
  const toMonday = (8 - now.getDay()) % 7 || 7;
  list.push({ label: "Next Monday", date: at(now, toMonday, 9) });
  return list;
}

/** Schedule Bot ids are uuids without dashes. */
export const schedId = () =>
  (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, "");
