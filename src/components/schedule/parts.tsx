"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CalendarDays,
  Check,
  ListTodo,
  Loader2,
  Mail,
  Phone,
  WifiOff,
} from "lucide-react";
import {
  disablePush,
  enablePush,
  getPushState,
  testPush,
  type PushState,
} from "@/lib/schedule/push-client";
import { useSchedule } from "@/lib/schedule/client";
import {
  countdown,
  fmtWhen,
  itemLevel,
  type ItemKind,
  type Level,
  type SchedCustomer,
  type SchedItem,
  type SchedSettings,
} from "@/lib/schedule/types";

export const LEVEL_COLOR: Record<Level, string> = {
  red: "#ff3b30",
  orange: "#ff9500",
  green: "#34c759",
  done: "#a1a1a6",
};

export const KindIcon = ({
  kind,
  size = 18,
}: {
  kind: ItemKind;
  size?: number;
}) =>
  kind === "appointment" ? (
    <CalendarDays size={size} />
  ) : kind === "callback" ? (
    <Phone size={size} />
  ) : kind === "email" ? (
    <Mail size={size} />
  ) : (
    <ListTodo size={size} />
  );

/** One reminder: color bar by urgency, live countdown, and a Done button. */
export function ItemRow({
  item,
  customer,
  settings,
  now,
  onOpen,
}: {
  item: SchedItem;
  customer?: SchedCustomer;
  settings: SchedSettings;
  now: number;
  onOpen: () => void;
}) {
  const toggleDone = useSchedule((s) => s.toggleDone);
  const lvl = itemLevel(item, now, settings);
  const color = LEVEL_COLOR[lvl];
  const late = !item.done && new Date(item.at).getTime() < now;
  return (
    <div className="relative flex items-stretch gap-3 pr-3 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep last:after:hidden">
      <span
        className={`w-1.5 shrink-0 rounded-r-full ${late ? "animate-pulse" : ""}`}
        style={{ background: color }}
        aria-hidden
      />
      <button
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left"
      >
        <span
          className="grid size-9 shrink-0 place-items-center rounded-xl"
          style={{ background: `${color}1f`, color }}
        >
          <KindIcon kind={item.kind} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={`block text-[16px] leading-snug font-semibold ${item.done ? "text-label-3 line-through" : ""}`}
          >
            {item.title}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-label-2">
            {!item.done && (
              <span
                className="rounded-full px-2 py-px text-[12px] font-bold tabular-nums"
                style={{
                  background: `${color}1f`,
                  color:
                    lvl === "orange"
                      ? "#b25e00"
                      : lvl === "green"
                        ? "#248a3d"
                        : color,
                }}
              >
                {countdown(item.at, now)}
              </span>
            )}
            <span>{fmtWhen(item.at, now)}</span>
            {customer && <span className="truncate">· {customer.name}</span>}
          </span>
        </span>
      </button>
      {customer?.phone && !item.done && (
        <a
          href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}
          className="tap my-auto grid size-10 shrink-0 place-items-center rounded-full bg-fill text-accent"
          aria-label={`Call ${customer.name}`}
        >
          <Phone size={18} />
        </a>
      )}
      <button
        onClick={() => toggleDone(item)}
        className={`tap my-auto grid size-10 shrink-0 place-items-center rounded-full border-2 ${item.done ? "border-green bg-green text-white" : "border-sep text-transparent hover:text-label-3"}`}
        aria-label={
          item.done ? `Mark ${item.title} not done` : `Mark ${item.title} done`
        }
      >
        <Check size={20} strokeWidth={3} />
      </button>
    </div>
  );
}

/** Turn phone alerts on for this device, and send a test. */
export function AlertsCard() {
  const vapidKey = useSchedule((s) => s.vapidKey);
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    getPushState().then(setState);
  }, []);
  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg("");
    try {
      setMsg(await fn());
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Something went wrong");
    }
    setState(await getPushState());
    setBusy(false);
  };
  if (!state || state === "unsupported") return null;
  const on = state === "on";
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-full ${on ? "bg-green/15 text-green" : "bg-fill text-label-2"}`}
      >
        {on ? <Bell size={20} /> : <BellOff size={20} />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[16px] font-semibold">
          {on ? "Alerts are on for this device" : "Phone alerts"}
        </div>
        <div className="text-[14px] text-label-2">
          {state === "needs-install"
            ? "On iPhone or iPad: tap Share, then Add to Home Screen. Open the app from there to turn alerts on."
            : state === "blocked"
              ? "Notifications are blocked. Allow them for this site in the device settings."
              : on
                ? "Reminders buzz this device before they're due."
                : "Get a buzz before callbacks and appointments."}
        </div>
        {msg && (
          <div className="mt-1 text-[14px] font-medium text-accent">{msg}</div>
        )}
      </div>
      {state === "off" && (
        <button
          disabled={busy || !vapidKey}
          onClick={() =>
            run(async () => (await enablePush(vapidKey), "Alerts turned on."))
          }
          className="tap h-10 rounded-full bg-accent px-4 text-[15px] font-semibold text-white disabled:opacity-40"
        >
          {busy ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            "Turn On Alerts"
          )}
        </button>
      )}
      {on && (
        <span className="flex gap-2">
          <button
            disabled={busy}
            onClick={() =>
              run(async () =>
                (await testPush()).sent
                  ? "Test sent. It should pop up in a few seconds."
                  : "Couldn't reach this device. Turn alerts off and on again.",
              )
            }
            className="tap h-10 rounded-full bg-fill px-4 text-[15px] font-semibold text-accent disabled:opacity-40"
          >
            Send Test
          </button>
          <button
            disabled={busy}
            onClick={() =>
              run(
                async () => (
                  await disablePush(),
                  "Alerts turned off on this device."
                ),
              )
            }
            className="tap h-10 rounded-full px-3 text-[15px] font-semibold text-label-2 disabled:opacity-40"
          >
            Turn Off
          </button>
        </span>
      )}
    </div>
  );
}

export function OfflineCard({ message }: { message: string }) {
  const load = useSchedule((s) => s.load);
  return (
    <div className="flex items-center gap-3 px-4 py-4 text-[15px] text-label-2">
      <WifiOff size={20} className="shrink-0" />
      <span className="flex-1">{message || "The schedule isn't loading."}</span>
      <button onClick={() => load()} className="font-semibold text-accent">
        Retry
      </button>
    </div>
  );
}
