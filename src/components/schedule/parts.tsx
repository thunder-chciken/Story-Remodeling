"use client";

import { useState } from "react";
import { CalendarDays, Check, ListTodo, Loader2, Lock, Mail, Phone, WifiOff } from "lucide-react";
import { useSchedule } from "@/lib/schedule/client";
import { countdown, fmtWhen, itemLevel, type ItemKind, type Level, type SchedCustomer, type SchedItem, type SchedSettings } from "@/lib/schedule/types";

export const LEVEL_COLOR: Record<Level, string> = { red: "#ff3b30", orange: "#ff9500", green: "#34c759", done: "#a1a1a6" };

export const KindIcon = ({ kind, size = 18 }: { kind: ItemKind; size?: number }) =>
  kind === "appointment" ? <CalendarDays size={size} /> : kind === "callback" ? <Phone size={size} /> : kind === "email" ? <Mail size={size} /> : <ListTodo size={size} />;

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
      <span className={`w-1.5 shrink-0 rounded-r-full ${late ? "animate-pulse" : ""}`} style={{ background: color }} aria-hidden />
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: `${color}1f`, color }}>
          <KindIcon kind={item.kind} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-[16px] leading-snug font-semibold ${item.done ? "text-label-3 line-through" : ""}`}>{item.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-label-2">
            {!item.done && (
              <span className="rounded-full px-2 py-px text-[12px] font-bold tabular-nums" style={{ background: `${color}1f`, color: lvl === "orange" ? "#b25e00" : lvl === "green" ? "#248a3d" : color }}>
                {countdown(item.at, now)}
              </span>
            )}
            <span>{fmtWhen(item.at, now)}</span>
            {customer && <span className="truncate">· {customer.name}</span>}
          </span>
        </span>
      </button>
      {customer?.phone && !item.done && (
        <a href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`} className="tap my-auto grid size-10 shrink-0 place-items-center rounded-full bg-fill text-accent" aria-label={`Call ${customer.name}`}>
          <Phone size={18} />
        </a>
      )}
      <button
        onClick={() => toggleDone(item)}
        className={`tap my-auto grid size-10 shrink-0 place-items-center rounded-full border-2 ${item.done ? "border-green bg-green text-white" : "border-sep text-transparent hover:text-label-3"}`}
        aria-label={item.done ? `Mark ${item.title} not done` : `Mark ${item.title} done`}
      >
        <Check size={20} strokeWidth={3} />
      </button>
    </div>
  );
}

/** Shown until this device has signed in to Schedule Bot once. */
export function PasscodeCard() {
  const login = useSchedule((s) => s.login);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!code) return;
    setBusy(true);
    setErr("");
    const e = await login(code);
    setBusy(false);
    if (e) setErr(e);
    else setCode("");
  };
  return (
    <div className="px-4 py-5 text-center">
      <span className="mx-auto mb-2 grid size-11 place-items-center rounded-full bg-fill text-label-2">
        <Lock size={20} />
      </span>
      <div className="text-[17px] font-semibold">Connect My Schedule Bot</div>
      <p className="mx-auto mt-1 mb-3 max-w-xs text-[14px] text-label-2">Enter the Schedule Bot passcode once on this device to see callbacks and appointments here.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="mx-auto flex max-w-[260px] gap-2"
      >
        <input
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Passcode"
          className="h-11 min-w-0 flex-1 rounded-xl bg-fill px-3 text-center text-[17px] tracking-widest outline-none focus:ring-2 focus:ring-accent"
          aria-label="Schedule Bot passcode"
        />
        <button type="submit" disabled={!code || busy} className="tap h-11 rounded-xl bg-accent px-4 font-semibold text-white disabled:opacity-40">
          {busy ? <Loader2 size={18} className="animate-spin" /> : "Unlock"}
        </button>
      </form>
      {err && <p className="mt-2 text-[14px] font-medium text-red">{err}</p>}
    </div>
  );
}

export function OfflineCard({ message }: { message: string }) {
  const load = useSchedule((s) => s.load);
  return (
    <div className="flex items-center gap-3 px-4 py-4 text-[15px] text-label-2">
      <WifiOff size={20} className="shrink-0" />
      <span className="flex-1">{message || "Schedule Bot isn't answering."}</span>
      <button onClick={() => load()} className="font-semibold text-accent">
        Retry
      </button>
    </div>
  );
}
