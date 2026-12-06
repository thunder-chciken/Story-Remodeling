"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  dayKey,
  fmtTime,
  itemLevel,
  type SchedCustomer,
  type SchedItem,
  type SchedSettings,
} from "@/lib/schedule/types";
import { ItemRow, KindIcon, LEVEL_COLOR } from "./parts";

export type CalendarProps = {
  items: SchedItem[];
  customers: Map<string, SchedCustomer>;
  settings: SchedSettings;
  now: number;
  onOpen: (item: SchedItem) => void;
  onNew: (day: Date) => void;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d: Date) => addDays(startOfDay(d), -d.getDay());

/** Items grouped by local day ("2026-12-05"), each day sorted by time. */
function byDay(items: SchedItem[]) {
  const map = new Map<string, SchedItem[]>();
  for (const i of [...items].sort((a, b) => a.at.localeCompare(b.at))) {
    const k = dayKey(i.at);
    map.set(k, [...(map.get(k) ?? []), i]);
  }
  return map;
}

/** Prev / title / next, plus a "Today" jump. */
function NavBar({
  title,
  onPrev,
  onNext,
  onToday,
  todayLabel,
}: {
  title: string;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  todayLabel: string;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-3">
      <button
        onClick={onPrev}
        className="tap grid size-10 place-items-center rounded-full bg-fill text-accent"
        aria-label="Previous"
      >
        <ChevronLeft size={22} />
      </button>
      <div className="min-w-0 flex-1 text-center text-[18px] font-bold">
        {title}
      </div>
      <button
        onClick={onNext}
        className="tap grid size-10 place-items-center rounded-full bg-fill text-accent"
        aria-label="Next"
      >
        <ChevronRight size={22} />
      </button>
      <button
        onClick={onToday}
        className="tap h-10 rounded-full bg-fill px-4 text-[15px] font-semibold text-accent"
      >
        {todayLabel}
      </button>
    </div>
  );
}

/** A small colored chip for one reminder inside a calendar cell. */
function Chip({
  item,
  settings,
  now,
  onOpen,
  showTime = true,
}: {
  item: SchedItem;
  settings: SchedSettings;
  now: number;
  onOpen: () => void;
  showTime?: boolean;
}) {
  const color = LEVEL_COLOR[itemLevel(item, now, settings)];
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className={`flex w-full min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-left text-[12px] leading-tight font-semibold ${item.done ? "text-label-3 line-through" : ""}`}
      style={{
        background: `${color}1f`,
        color: item.done
          ? undefined
          : color === LEVEL_COLOR.orange
            ? "#b25e00"
            : color === LEVEL_COLOR.green
              ? "#248a3d"
              : color,
      }}
    >
      {showTime && (
        <span className="shrink-0 tabular-nums">
          {fmtTime(item.at).replace(":00", "").replace(" ", "").toLowerCase()}
        </span>
      )}
      <span className="truncate">{item.title}</span>
    </button>
  );
}

/** Month grid. Tap a day to see its reminders below; tap a reminder to edit it. */
export function MonthView({
  items,
  customers,
  settings,
  now,
  onOpen,
  onNew,
}: CalendarProps) {
  const [cursor, setCursor] = useState(
    () => new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1),
  );
  const [selected, setSelected] = useState(() => startOfDay(new Date(now)));
  const days = useMemo(() => byDay(items), [items]);

  const gridStart = startOfWeek(cursor);
  const weeks = Math.ceil(
    (cursor.getDay() +
      new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) /
      7,
  );
  const cells = Array.from({ length: weeks * 7 }, (_, i) =>
    addDays(gridStart, i),
  );
  const today = dayKey(now);
  const selKey = dayKey(selected);
  const selItems = days.get(selKey) ?? [];

  const go = (n: number) =>
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));

  return (
    <div>
      <div className="overflow-hidden rounded-2xl bg-card">
        <NavBar
          title={cursor.toLocaleDateString([], {
            month: "long",
            year: "numeric",
          })}
          onPrev={() => go(-1)}
          onNext={() => go(1)}
          onToday={() => {
            const t = new Date(now);
            setCursor(new Date(t.getFullYear(), t.getMonth(), 1));
            setSelected(startOfDay(t));
          }}
          todayLabel="Today"
        />
        <div className="grid grid-cols-7 border-b border-sep px-1 pb-1.5 text-center text-[12px] font-semibold text-label-2 uppercase">
          {WEEKDAYS.map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d) => {
            const k = dayKey(d);
            const list = days.get(k) ?? [];
            const inMonth = d.getMonth() === cursor.getMonth();
            const isToday = k === today;
            const isSel = k === selKey;
            return (
              <div
                key={k}
                role="button"
                tabIndex={0}
                onClick={() => setSelected(d)}
                onKeyDown={(e) => e.key === "Enter" && setSelected(d)}
                className={`flex min-h-[64px] cursor-pointer flex-col gap-0.5 border-r border-b border-sep p-1 text-left last:border-r-0 md:min-h-[104px] ${isSel ? "bg-accent/8" : "active:bg-fill"} ${inMonth ? "" : "bg-fill/50"}`}
                aria-label={`${d.toDateString()}, ${list.length} reminders`}
              >
                <span
                  className={`grid size-7 place-items-center self-center rounded-full text-[15px] font-semibold tabular-nums md:self-start ${isToday ? "bg-accent text-white" : isSel ? "text-accent" : inMonth ? "" : "text-label-3"}`}
                >
                  {d.getDate()}
                </span>
                {/* Tablet and up: chips with time and title. Phone: colored dots. */}
                <div className="hidden min-w-0 flex-col gap-0.5 md:flex">
                  {list.slice(0, 3).map((i) => (
                    <Chip
                      key={i.id}
                      item={i}
                      settings={settings}
                      now={now}
                      onOpen={() => onOpen(i)}
                    />
                  ))}
                  {list.length > 3 && (
                    <span className="px-1.5 text-[12px] font-semibold text-label-2">
                      +{list.length - 3} more
                    </span>
                  )}
                </div>
                {list.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-0.5 md:hidden">
                    {list.slice(0, 4).map((i) => (
                      <span
                        key={i.id}
                        className="size-1.5 rounded-full"
                        style={{
                          background: LEVEL_COLOR[itemLevel(i, now, settings)],
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* The picked day's reminders */}
      <div className="mt-4 overflow-hidden rounded-2xl bg-card">
        <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1.5">
          <div className="text-[13px] font-bold tracking-wide text-label-2 uppercase">
            {selected.toLocaleDateString([], {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}{" "}
            · {selItems.length}
          </div>
          <button
            onClick={() => onNew(selected)}
            className="tap flex items-center gap-1 rounded-full bg-fill px-3 py-1.5 text-[14px] font-semibold text-accent"
          >
            <Plus size={16} strokeWidth={2.5} /> Add
          </button>
        </div>
        {selItems.length === 0 ? (
          <div className="px-4 pt-2 pb-5 text-[15px] text-label-2">
            Nothing on this day.
          </div>
        ) : (
          selItems.map((i) => (
            <ItemRow
              key={i.id}
              item={i}
              customer={i.customerId ? customers.get(i.customerId) : undefined}
              settings={settings}
              now={now}
              onOpen={() => onOpen(i)}
            />
          ))
        )}
      </div>
    </div>
  );
}

/** Seven days side by side on a tablet (stacked on a phone), each listing its reminders by time. */
export function WeekView({
  items,
  customers,
  settings,
  now,
  onOpen,
  onNew,
}: CalendarProps) {
  const [start, setStart] = useState(() => startOfWeek(new Date(now)));
  const days = useMemo(() => byDay(items), [items]);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const today = dayKey(now);
  const end = week[6];
  const title =
    start.getMonth() === end.getMonth()
      ? `${start.toLocaleDateString([], { month: "short", day: "numeric" })} – ${end.getDate()}, ${end.getFullYear()}`
      : `${start.toLocaleDateString([], { month: "short", day: "numeric" })} – ${end.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="overflow-hidden rounded-2xl bg-card">
      <NavBar
        title={title}
        onPrev={() => setStart(addDays(start, -7))}
        onNext={() => setStart(addDays(start, 7))}
        onToday={() => setStart(startOfWeek(new Date(now)))}
        todayLabel="This week"
      />
      <div className="grid border-t border-sep md:grid-cols-7">
        {week.map((d) => {
          const k = dayKey(d);
          const list = days.get(k) ?? [];
          const isToday = k === today;
          return (
            <div
              key={k}
              className={`flex min-w-0 flex-col border-b border-sep md:min-h-[420px] md:border-r md:border-b-0 md:last:border-r-0 ${isToday ? "bg-accent/5" : ""}`}
            >
              <div className="flex items-center gap-2 px-3 pt-2.5 pb-2 md:flex-col md:gap-0.5 md:px-1 md:text-center">
                <span
                  className={`text-[12px] font-bold uppercase ${isToday ? "text-accent" : "text-label-2"}`}
                >
                  {WEEKDAYS[d.getDay()]}
                </span>
                <span
                  className={`grid size-8 place-items-center rounded-full text-[17px] font-bold tabular-nums ${isToday ? "bg-accent text-white" : ""}`}
                >
                  {d.getDate()}
                </span>
                <span className="flex-1 md:hidden" />
                <button
                  onClick={() => onNew(d)}
                  className="tap grid size-8 place-items-center rounded-full text-accent md:hidden"
                  aria-label={`Add on ${d.toDateString()}`}
                >
                  <Plus size={18} />
                </button>
              </div>
              <div className="flex flex-1 flex-col gap-1.5 px-2 pb-2">
                {list.map((i) => {
                  const color = LEVEL_COLOR[itemLevel(i, now, settings)];
                  const c = i.customerId
                    ? customers.get(i.customerId)
                    : undefined;
                  return (
                    <button
                      key={i.id}
                      onClick={() => onOpen(i)}
                      className="tap flex w-full min-w-0 gap-2 rounded-xl border-l-4 bg-fill/70 px-2 py-1.5 text-left md:flex-col md:gap-0.5"
                      style={{ borderColor: color }}
                    >
                      <span
                        className="flex shrink-0 items-center gap-1 text-[12px] font-bold tabular-nums"
                        style={{
                          color:
                            color === LEVEL_COLOR.orange
                              ? "#b25e00"
                              : color === LEVEL_COLOR.green
                                ? "#248a3d"
                                : color,
                        }}
                      >
                        <KindIcon kind={i.kind} size={13} />
                        {fmtTime(i.at)}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block text-[14px] leading-snug font-semibold break-words ${i.done ? "text-label-3 line-through" : ""}`}
                        >
                          {i.title}
                        </span>
                        {c && (
                          <span className="block truncate text-[12px] text-label-2">
                            {c.name}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
                {list.length === 0 && (
                  <span className="px-1 text-[13px] text-label-3 md:hidden">
                    Nothing
                  </span>
                )}
                <button
                  onClick={() => onNew(d)}
                  className="tap mt-auto hidden h-9 place-items-center rounded-xl text-label-3 hover:bg-fill hover:text-accent md:grid"
                  aria-label={`Add on ${d.toDateString()}`}
                >
                  <Plus size={18} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
