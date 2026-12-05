"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, Loader2, Plus } from "lucide-react";
import { useNow, useSchedule, useScheduleSync } from "@/lib/schedule/client";
import { dayKey, type SchedItem } from "@/lib/schedule/types";
import ScheduleItemSheet from "./ItemSheet";
import { ItemRow, OfflineCard } from "./parts";

type Group = { key: string; title: string; tone?: string; items: SchedItem[] };

/** Open items split into Overdue / Today / Tomorrow / Later (and Done today when asked). */
export function groupItems(
  items: SchedItem[],
  now: number,
  opts: { laterLimit?: number; includeDone?: boolean } = {},
): Group[] {
  const today = dayKey(now);
  const tomorrow = dayKey(now + 86_400_000);
  const open = items
    .filter((i) => !i.done)
    .sort((a, b) => a.at.localeCompare(b.at));
  const overdue = open.filter((i) => new Date(i.at).getTime() < now);
  const rest = open.filter((i) => new Date(i.at).getTime() >= now);
  const later = rest.filter((i) => dayKey(i.at) > tomorrow);
  const groups: Group[] = [
    { key: "overdue", title: "Overdue", tone: "text-red", items: overdue },
    {
      key: "today",
      title: "Today",
      items: rest.filter((i) => dayKey(i.at) === today),
    },
    {
      key: "tomorrow",
      title: "Tomorrow",
      items: rest.filter((i) => dayKey(i.at) === tomorrow),
    },
    {
      key: "later",
      title: "Coming up",
      items: opts.laterLimit ? later.slice(0, opts.laterLimit) : later,
    },
  ];
  if (opts.includeDone) {
    const done = items
      .filter(
        (i) =>
          i.done &&
          i.doneAt &&
          Date.now() - new Date(i.doneAt).getTime() < 7 * 86_400_000,
      )
      .sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
    groups.push({ key: "done", title: "Done this week", items: done });
  }
  return groups.filter((g) => g.items.length);
}

/** The dashboard's left column: what Jason has to do next. */
export default function SchedulePanel() {
  useScheduleSync();
  const { status, data, error } = useSchedule();
  const now = useNow();
  const [sheet, setSheet] = useState<{
    open: boolean;
    item?: SchedItem | null;
  }>({ open: false });

  const custById = useMemo(
    () => new Map((data?.customers ?? []).map((c) => [c.id, c])),
    [data],
  );
  const groups = useMemo(
    () => (data ? groupItems(data.items, now, { laterLimit: 4 }) : []),
    [data, now],
  );
  const counts = useMemo(() => {
    const open = (data?.items ?? []).filter((i) => !i.done);
    return {
      overdue: open.filter((i) => new Date(i.at).getTime() < now).length,
      today: open.filter(
        (i) => dayKey(i.at) === dayKey(now) && new Date(i.at).getTime() >= now,
      ).length,
    };
  }, [data, now]);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <Link href="/schedule" className="flex items-center gap-2">
          <h2 className="text-[22px] font-bold">Schedule</h2>
        </Link>
        {status === "ready" && (
          <button
            onClick={() => setSheet({ open: true, item: null })}
            className="tap flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-[14px] font-semibold text-white"
          >
            <Plus size={16} strokeWidth={2.5} /> New
          </button>
        )}
      </div>

      {status === "ready" && (counts.overdue > 0 || counts.today > 0) && (
        <div className="mb-2 flex gap-2 px-1 text-[13px] font-semibold">
          {counts.overdue > 0 && (
            <span className="rounded-full bg-red/10 px-2.5 py-1 text-red">
              {counts.overdue} overdue
            </span>
          )}
          {counts.today > 0 && (
            <span className="rounded-full bg-orange/10 px-2.5 py-1 text-[#b25e00]">
              {counts.today} today
            </span>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl bg-card">
        {(status === "idle" || status === "loading") && (
          <div className="grid place-items-center py-10 text-label-3">
            <Loader2 className="animate-spin" />
          </div>
        )}
        {status === "offline" && <OfflineCard message={error} />}
        {status === "ready" && data && (
          <>
            {groups.length === 0 && (
              <div className="px-4 py-8 text-center">
                <CalendarClock className="mx-auto mb-2 text-label-3" />
                <div className="text-[16px] font-semibold">All clear</div>
                <div className="text-[14px] text-label-2">
                  No callbacks or appointments coming up.
                </div>
              </div>
            )}
            {groups.map((g) => (
              <div key={g.key}>
                <div
                  className={`bg-fill/60 px-4 pt-2.5 pb-1 text-[12px] font-bold tracking-wide uppercase ${g.tone ?? "text-label-2"}`}
                >
                  {g.title} · {g.items.length}
                </div>
                {g.items.map((i) => (
                  <ItemRow
                    key={i.id}
                    item={i}
                    customer={
                      i.customerId ? custById.get(i.customerId) : undefined
                    }
                    settings={data.settings}
                    now={now}
                    onOpen={() => setSheet({ open: true, item: i })}
                  />
                ))}
              </div>
            ))}
            <Link
              href="/schedule"
              className="block border-t border-sep px-4 py-3 text-center text-[15px] font-semibold text-accent active:bg-fill"
            >
              Open full schedule
            </Link>
          </>
        )}
      </div>

      <ScheduleItemSheet
        open={sheet.open}
        item={sheet.item}
        onClose={() => setSheet({ open: false })}
      />
    </section>
  );
}
