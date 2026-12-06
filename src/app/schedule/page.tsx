"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CalendarClock,
  CalendarDays,
  CalendarRange,
  List,
  Loader2,
  Plus,
} from "lucide-react";
import {
  MonthView,
  WeekView,
  type CalendarProps,
} from "@/components/schedule/CalendarViews";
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

const VIEWS = [
  { id: "list", label: "List", Icon: List },
  { id: "week", label: "Week", Icon: CalendarRange },
  { id: "month", label: "Month", Icon: CalendarDays },
] as const;
type View = (typeof VIEWS)[number]["id"];

const VIEW_KEY = "schedule-view";
const VIEW_EVENT = "schedule-view-changed";
const readView = (): View => {
  const v = localStorage.getItem(VIEW_KEY);
  return v === "week" || v === "month" ? v : "list";
};
const subscribeView = (cb: () => void) => {
  window.addEventListener(VIEW_EVENT, cb);
  return () => window.removeEventListener(VIEW_EVENT, cb);
};

/** List, Week or Month, remembered on this device. */
function useView() {
  const view = useSyncExternalStore(
    subscribeView,
    readView,
    () => "list" as View,
  );
  const setView = (v: View) => {
    localStorage.setItem(VIEW_KEY, v);
    window.dispatchEvent(new Event(VIEW_EVENT));
  };
  return [view, setView] as const;
}

function CalendarView({
  kind,
  ...props
}: CalendarProps & { kind: "week" | "month" }) {
  return kind === "week" ? <WeekView {...props} /> : <MonthView {...props} />;
}

export default function SchedulePage() {
  useScheduleSync();
  const { status, data, error } = useSchedule();
  const now = useNow();
  const [sheet, setSheet] = useState<{
    open: boolean;
    item?: SchedItem | null;
    day?: Date;
  }>({ open: false });
  const [view, setView] = useView();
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

        {status === "ready" && data && (
          <div
            role="tablist"
            aria-label="Schedule view"
            className="grid grid-cols-3 rounded-xl bg-fill p-1 md:max-w-md"
          >
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="tab"
                aria-selected={view === v.id}
                onClick={() => setView(v.id)}
                className={`flex h-10 items-center justify-center gap-1.5 rounded-lg text-[15px] font-semibold ${view === v.id ? "bg-card text-label shadow-sm" : "text-label-2"}`}
              >
                <v.Icon size={17} /> {v.label}
              </button>
            ))}
          </div>
        )}

        {status === "ready" && data && view !== "list" && (
          <CalendarView
            kind={view}
            items={data.items}
            customers={custById}
            settings={data.settings}
            now={now}
            onOpen={(item) => setSheet({ open: true, item })}
            onNew={(day) => setSheet({ open: true, item: null, day })}
          />
        )}

        <div
          className={`overflow-hidden rounded-2xl bg-card ${status === "ready" && view !== "list" ? "hidden" : ""}`}
        >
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
        day={sheet.day}
        onClose={() => setSheet({ open: false })}
      />
    </main>
  );
}
