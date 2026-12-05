"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, Loader2, Plus } from "lucide-react";
import { useNow, useSchedule, useScheduleSync } from "@/lib/schedule/client";
import type { SchedItem } from "@/lib/schedule/types";
import { Button, LargeHeader } from "@/components/ui";
import ScheduleItemSheet from "@/components/schedule/ItemSheet";
import { groupItems } from "@/components/schedule/SchedulePanel";
import { AlertsCard, ItemRow, OfflineCard } from "@/components/schedule/parts";

/** Opens the reminder a tapped phone alert points at (/schedule?item=<id>). */
function OpenFromAlert({ onOpen }: { onOpen: (item: SchedItem) => void }) {
  const params = useSearchParams();
  const router = useRouter();
  const data = useSchedule((s) => s.data);
  const id = params.get("item");
  useEffect(() => {
    const item = id && data?.items.find((i) => i.id === id);
    if (!item) return;
    onOpen(item);
    router.replace("/schedule");
  }, [id, data, onOpen, router]);
  return null;
}

export default function SchedulePage() {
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
    () => (data ? groupItems(data.items, now, { includeDone: true }) : []),
    [data, now],
  );

  // A tapped alert while the app is already open arrives as a message from the service worker.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type !== "open") return;
      const id = new URL(e.data.url, location.origin).searchParams.get("item");
      const item =
        id && useSchedule.getState().data?.items.find((i) => i.id === id);
      if (item) setSheet({ open: true, item });
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, []);

  return (
    <main className="pb-16">
      <Suspense>
        <OpenFromAlert onOpen={(item) => setSheet({ open: true, item })} />
      </Suspense>
      <LargeHeader
        title="Schedule"
        subtitle="Callbacks, appointments and to-dos"
        right={
          status === "ready" ? (
            <Button
              onClick={() => setSheet({ open: true, item: null })}
              className="min-h-[40px]! rounded-full! px-4! text-[15px]!"
            >
              <Plus size={18} /> New
            </Button>
          ) : null
        }
      />

      <div className="mx-4 space-y-4 md:mx-8">
        <div className="overflow-hidden rounded-2xl bg-card">
          <AlertsCard />
        </div>

        <div className="overflow-hidden rounded-2xl bg-card">
          {(status === "idle" || status === "loading") && (
            <div className="grid place-items-center py-14 text-label-3">
              <Loader2 className="animate-spin" />
            </div>
          )}
          {status === "offline" && <OfflineCard message={error} />}
          {status === "ready" && data && groups.length === 0 && (
            <div className="px-4 py-12 text-center">
              <CalendarClock className="mx-auto mb-2 text-label-3" size={30} />
              <div className="text-[18px] font-semibold">All clear</div>
              <div className="text-[15px] text-label-2">
                Nothing scheduled. Tap New to add a callback or appointment.
              </div>
            </div>
          )}
          {status === "ready" &&
            data &&
            groups.map((g) => (
              <div key={g.key}>
                <div
                  className={`bg-fill/60 px-4 pt-3 pb-1.5 text-[13px] font-bold tracking-wide uppercase ${g.tone ?? "text-label-2"}`}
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
        </div>
      </div>

      <ScheduleItemSheet
        open={sheet.open}
        item={sheet.item}
        onClose={() => setSheet({ open: false })}
      />
    </main>
  );
}
