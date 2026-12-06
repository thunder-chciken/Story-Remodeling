"use client";

import { useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { useSchedule } from "@/lib/schedule/client";
import { useStore } from "@/lib/store";
import {
  ALERT_OPTIONS,
  DEFAULT_ALERTS,
  KINDS,
  dayKey,
  fromLocal,
  quickTimes,
  schedId,
  timeValue,
  type ItemKind,
  type SchedCustomer,
  type SchedItem,
} from "@/lib/schedule/types";
import { Button, Sheet, TextArea } from "@/components/ui";
import { KindIcon } from "./parts";

/** Add or edit a callback / appointment / email / to-do. */
export default function ScheduleItemSheet({
  open,
  onClose,
  item,
  day,
}: {
  open: boolean;
  onClose: () => void;
  item?: SchedItem | null;
  /** For a new reminder: the calendar day it starts on. */
  day?: Date;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={item ? "Edit" : "New Reminder"}
      tall
    >
      {open && (
        <ItemForm
          key={item?.id ?? "new"}
          item={item ?? undefined}
          day={day}
          onDone={onClose}
        />
      )}
    </Sheet>
  );
}

function ItemForm({
  item,
  day,
  onDone,
}: {
  item?: SchedItem;
  day?: Date;
  onDone: () => void;
}) {
  const data = useSchedule((s) => s.data);
  const { saveItem, deleteItem } = useSchedule.getState();
  // New reminder on a future calendar day starts at 9 AM; otherwise the first quick time.
  const [start] = useState(() =>
    item
      ? new Date(item.at)
      : day && dayKey(day) !== dayKey(Date.now())
        ? new Date(new Date(day).setHours(9, 0, 0, 0))
        : quickTimes()[0].date,
  );

  const [kind, setKind] = useState<ItemKind>(item?.kind ?? "callback");
  const [title, setTitle] = useState(item?.title ?? "");
  const [customerId, setCustomerId] = useState(item?.customerId ?? "");
  const [date, setDate] = useState(dayKey(start));
  const [time, setTime] = useState(timeValue(start));
  const [duration, setDuration] = useState(String(item?.durationMin ?? 60));
  const [location, setLocation] = useState(item?.location ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [alerts, setAlerts] = useState<number[]>(
    item?.alerts ?? DEFAULT_ALERTS[item?.kind ?? "callback"],
  );
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  // One customer list: the schedule's own customers plus everyone from estimates.
  const estCustomers = useStore((s) => s.customers);
  const customers = useMemo(() => {
    const list: SchedCustomer[] = [...(data?.customers ?? [])];
    const seen = new Set(list.map((c) => c.id));
    const names = new Set(list.map((c) => c.name.trim().toLowerCase()));
    for (const c of estCustomers) {
      if (seen.has(c.id) || names.has(c.name.trim().toLowerCase())) continue;
      list.push({
        id: c.id,
        name: c.name,
        phone: c.phone || undefined,
        email: c.email || undefined,
        address: c.address || undefined,
        stage: "estimate",
        createdAt: c.createdAt,
        updatedAt: c.createdAt,
        log: [],
      });
    }
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [data, estCustomers]);
  const customer = customers.find((c) => c.id === customerId);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(t) ||
          (c.phone ?? "")
            .replace(/\D/g, "")
            .includes(t.replace(/\D/g, "") || "~"),
      )
      .slice(0, 6);
  }, [q, customers]);

  const pickKind = (k: ItemKind) => {
    // Switch to the new type's alerts unless they were changed by hand .
    const untouched =
      [...alerts].sort().join() === [...DEFAULT_ALERTS[kind]].sort().join();
    if (!item || untouched) setAlerts(DEFAULT_ALERTS[k]);
    setKind(k);
  };

  const autoTitle = () => {
    const name = customer?.name;
    if (title.trim()) return title.trim();
    const verb = {
      callback: "Call back",
      appointment: "Meet",
      email: "Email",
      task: "To-do",
    }[kind];
    return name ? `${verb} ${name}` : "";
  };

  const save = async () => {
    const t = autoTitle();
    if (!t) return setErr("Add a title or pick a customer.");
    setBusy(true);
    const now = new Date().toISOString();
    // A customer from estimates gets added to the schedule's list so alerts can show their name and number.
    if (customer && !data?.customers.some((c) => c.id === customer.id)) {
      const added = await useSchedule.getState().saveCustomer(customer);
      if (!added) {
        setBusy(false);
        return setErr("Couldn't save. Try again.");
      }
    }
    const ok = await saveItem({
      ...(item ?? {}),
      id: item?.id ?? schedId(),
      kind,
      title: t,
      customerId: customerId || undefined,
      at: fromLocal(date, time),
      durationMin:
        kind === "appointment"
          ? Math.max(5, parseInt(duration, 10) || 60)
          : undefined,
      location:
        kind === "appointment"
          ? location.trim() || customer?.address || undefined
          : undefined,
      notes: notes.trim() || undefined,
      done: item?.done ?? false,
      doneAt: item?.doneAt,
      createdAt: item?.createdAt ?? now,
      updatedAt: now,
      alerts,
    });
    setBusy(false);
    if (ok) onDone();
    else setErr(useSchedule.getState().error || "Couldn't save. Try again.");
  };

  return (
    <div className="px-4 pb-4 md:px-8">
      {/* Type */}
      <div className="mb-4 grid grid-cols-4 gap-2">
        {KINDS.map((k) => (
          <button
            key={k.id}
            onClick={() => pickKind(k.id)}
            className={`tap flex flex-col items-center gap-1 rounded-2xl py-3 text-[13px] font-semibold ${kind === k.id ? "bg-accent text-white" : "bg-card text-label-2"}`}
          >
            <KindIcon kind={k.id} size={20} />
            {k.label}
          </button>
        ))}
      </div>

      {/* Customer */}
      <div className="mb-4 overflow-visible rounded-2xl bg-card">
        <div className="px-4 pt-3 text-[13px] font-semibold tracking-wide text-label-2 uppercase">
          Customer
        </div>
        {customer ? (
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-semibold">
                {customer.name}
              </span>
              <span className="block truncate text-[13px] text-label-2">
                {[customer.phone, customer.address].filter(Boolean).join(" · ")}
              </span>
            </span>
            <button
              onClick={() => setCustomerId("")}
              className="grid size-9 place-items-center rounded-full bg-fill text-label-2"
              aria-label="Remove customer"
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <div className="relative px-4 py-3">
            <Search
              size={17}
              className="pointer-events-none absolute top-1/2 left-7 -translate-y-1/2 text-label-2"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search customers (optional)"
              className="h-11 w-full rounded-xl bg-fill pr-3 pl-10 text-[16px] outline-none"
            />
            {matches.length > 0 && (
              <div className="absolute inset-x-4 top-[3.6rem] z-10 overflow-hidden rounded-xl bg-card shadow-xl ring-1 ring-sep">
                {matches.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setCustomerId(c.id);
                      setQ("");
                    }}
                    className="block w-full border-b border-sep px-4 py-2.5 text-left last:border-0 active:bg-fill"
                  >
                    <span className="block text-[16px]">{c.name}</span>
                    <span className="block text-[13px] text-label-2">
                      {c.phone || c.address}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* What */}
      <div className="mb-4 rounded-2xl bg-card px-4 py-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            customer
              ? `e.g. ${({ callback: "Call back", appointment: "Meet", email: "Email", task: "To-do" } as const)[kind]} ${customer.name}`
              : "What is it? e.g. Call back about tile"
          }
          className="h-11 w-full bg-transparent text-[18px] font-semibold outline-none placeholder:font-normal placeholder:text-label-3"
          aria-label="Title"
        />
      </div>

      {/* When */}
      <div className="mb-4 rounded-2xl bg-card p-4">
        <div className="mb-2 text-[13px] font-semibold tracking-wide text-label-2 uppercase">
          When
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          {quickTimes().map((qt) => {
            const on = dayKey(qt.date) === date && timeValue(qt.date) === time;
            return (
              <button
                key={qt.label}
                onClick={() => {
                  setDate(dayKey(qt.date));
                  setTime(timeValue(qt.date));
                }}
                className={`tap rounded-full px-3 py-1.5 text-[14px] font-semibold ${on ? "bg-accent text-white" : "bg-fill text-accent"}`}
              >
                {qt.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-11 rounded-xl bg-fill px-3 text-[17px] outline-none"
            aria-label="Date"
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="h-11 rounded-xl bg-fill px-3 text-[17px] outline-none"
            aria-label="Time"
          />
          {kind === "appointment" && (
            <label className="flex h-11 items-center gap-2 rounded-xl bg-fill px-3 text-[15px] text-label-2">
              <input
                inputMode="numeric"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-12 bg-transparent text-right text-[17px] text-label outline-none"
                aria-label="Length in minutes"
              />
              min
            </label>
          )}
        </div>
        {kind === "appointment" && (
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={
              customer?.address
                ? `Location (default: ${customer.address})`
                : "Location"
            }
            className="mt-3 h-11 w-full rounded-xl bg-fill px-3 text-[16px] outline-none"
            aria-label="Location"
          />
        )}
      </div>

      {/* Alerts */}
      <div className="mb-4 rounded-2xl bg-card p-4">
        <div className="mb-2 text-[13px] font-semibold tracking-wide text-label-2 uppercase">
          Phone alerts
        </div>
        <div className="flex flex-wrap gap-2">
          {ALERT_OPTIONS.map((o) => {
            const on = alerts.includes(o.min);
            return (
              <button
                key={o.min}
                onClick={() =>
                  setAlerts(
                    on ? alerts.filter((m) => m !== o.min) : [...alerts, o.min],
                  )
                }
                className={`tap rounded-full px-3 py-1.5 text-[14px] font-semibold ${on ? "bg-accent text-white" : "bg-fill text-label-2"}`}
              >
                {on ? "✓ " : ""}
                {o.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-4 overflow-hidden rounded-2xl bg-card">
        <TextArea
          value={notes}
          onChange={setNotes}
          placeholder="Notes"
          rows={3}
        />
      </div>

      {err && (
        <p className="mb-3 text-center text-[15px] font-medium text-red">
          {err}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Button onClick={save} disabled={busy}>
          {busy ? <Loader2 size={20} className="animate-spin" /> : null} Save
        </Button>
        {item &&
          (confirmDelete ? (
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setConfirmDelete(false)}
              >
                Keep it
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={async () => {
                  if (await deleteItem(item.id)) onDone();
                }}
              >
                Delete for good
              </Button>
            </div>
          ) : (
            <Button
              variant="plain"
              className="text-red!"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </Button>
          ))}
      </div>
    </div>
  );
}
