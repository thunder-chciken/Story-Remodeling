"use client";

import { useMemo, useState } from "react";
import { CalendarClock, ExternalLink, Loader2, Plus } from "lucide-react";
import { useNow, useSchedule, useScheduleSync } from "@/lib/schedule/client";
import type { SchedItem } from "@/lib/schedule/types";
import { Button, LargeHeader } from "@/components/ui";
import ScheduleItemSheet from "@/components/schedule/ItemSheet";
import { groupItems } from "@/components/schedule/SchedulePanel";
import { ItemRow, OfflineCard, PasscodeCard } from "@/components/schedule/parts";

const SCHEDULE_BOT = "https://my-schedule-bot.vercel.app";

export default function SchedulePage() {
  useScheduleSync();
  const { status, data, error, logout } = useSchedule();
  const now = useNow();
  const [sheet, setSheet] = useState<{ open: boolean; item?: SchedItem | null }>({ open: false });
  const custById = useMemo(() => new Map((data?.customers ?? []).map((c) => [c.id, c])), [data]);
  const groups = useMemo(() => (data ? groupItems(data.items, now, { includeDone: true }) : []), [data, now]);

  return (
    <main className="pb-16">
      <LargeHeader
        title="Schedule"
        subtitle="Callbacks, appointments and to-dos from My Schedule Bot"
        right={
          status === "ready" ? (
            <Button onClick={() => setSheet({ open: true, item: null })} className="min-h-[40px]! rounded-full! px-4! text-[15px]!">
              <Plus size={18} /> New
            </Button>
          ) : null
        }
      />

      <div className="mx-4 md:mx-8">
        <div className="overflow-hidden rounded-2xl bg-card">
          {(status === "idle" || status === "loading") && (
            <div className="grid place-items-center py-14 text-label-3">
              <Loader2 className="animate-spin" />
            </div>
          )}
          {status === "locked" && <PasscodeCard />}
          {status === "offline" && <OfflineCard message={error} />}
          {status === "ready" && data && groups.length === 0 && (
            <div className="px-4 py-12 text-center">
              <CalendarClock className="mx-auto mb-2 text-label-3" size={30} />
              <div className="text-[18px] font-semibold">All clear</div>
              <div className="text-[15px] text-label-2">Nothing scheduled. Tap New to add a callback or appointment.</div>
            </div>
          )}
          {status === "ready" &&
            data &&
            groups.map((g) => (
              <div key={g.key}>
                <div className={`bg-fill/60 px-4 pt-3 pb-1.5 text-[13px] font-bold tracking-wide uppercase ${g.tone ?? "text-label-2"}`}>
                  {g.title} · {g.items.length}
                </div>
                {g.items.map((i) => (
                  <ItemRow key={i.id} item={i} customer={i.customerId ? custById.get(i.customerId) : undefined} settings={data.settings} now={now} onOpen={() => setSheet({ open: true, item: i })} />
                ))}
              </div>
            ))}
        </div>

        {status === "ready" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1 text-[14px] text-label-2">
            <span>Changes save straight to My Schedule Bot. Phone alerts still come from Schedule Bot.</span>
            <span className="flex gap-4">
              <a href={SCHEDULE_BOT} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold text-accent">
                Open Schedule Bot <ExternalLink size={14} />
              </a>
              <button onClick={() => logout()} className="font-semibold text-label-2">
                Disconnect this device
              </button>
            </span>
          </div>
        )}
      </div>

      <ScheduleItemSheet open={sheet.open} item={sheet.item} onClose={() => setSheet({ open: false })} />
    </main>
  );
}
