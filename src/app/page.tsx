"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Clock,
  FilePen,
  Plus,
  Send,
  CheckCircle2,
  UserRound,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { estimateTotals, money0 } from "@/lib/calc";
import NewEstimateSheet from "@/components/NewEstimate";
import SchedulePanel from "@/components/schedule/SchedulePanel";
import { StatusPill } from "@/components/ui";

export default function Dashboard() {
  const router = useRouter();
  const estimates = useStore((s) => s.estimates);
  const customers = useStore((s) => s.customers);
  const settings = useStore((s) => s.settings);
  const [open, setOpen] = useState(false);

  const custById = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );

  const stats = useMemo(() => {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const sum = (status: string) =>
      estimates
        .filter((e) => e.status === status)
        .reduce((a, e) => a + estimateTotals(e, settings).total, 0);
    const thisMonth = estimates.filter(
      (e) => new Date(e.createdAt) >= monthStart,
    );
    return {
      drafts: estimates.filter((e) => e.status === "draft").length,
      draftValue: sum("draft"),
      sent: estimates.filter((e) => e.status === "sent").length,
      sentValue: sum("sent"),
      approved: estimates.filter((e) => e.status === "approved").length,
      approvedValue: sum("approved"),
      monthCount: thisMonth.length,
      monthValue: thisMonth.reduce(
        (a, e) => a + estimateTotals(e, settings).total,
        0,
      ),
    };
  }, [estimates, settings]);

  const recent = useMemo(
    () =>
      [...estimates]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 6),
    [estimates],
  );
  const recentCustomers = useMemo(() => customers.slice(0, 6), [customers]);

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const cards = [
    {
      label: "Drafts",
      count: stats.drafts,
      value: stats.draftValue,
      Icon: FilePen,
      tint: "text-label-2 bg-fill",
    },
    {
      label: "Waiting on customer",
      count: stats.sent,
      value: stats.sentValue,
      Icon: Send,
      tint: "text-blue bg-blue/10",
    },
    {
      label: "Approved",
      count: stats.approved,
      value: stats.approvedValue,
      Icon: CheckCircle2,
      tint: "text-[#248a3d] bg-green/15",
    },
    {
      label: "Quoted this month",
      count: stats.monthCount,
      value: stats.monthValue,
      Icon: Clock,
      tint: "text-[#b25e00] bg-orange/10",
    },
  ];

  return (
    <main className="pt-safe px-4 pt-6 pb-24 md:px-8 md:pt-8 md:pb-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[15px] font-medium text-label-2">
            {new Date().toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </div>
          <h1 className="text-[34px] leading-tight font-bold tracking-tight">
            {greeting}
          </h1>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(320px,380px)_1fr] lg:items-start">
        {/* Left: today's callbacks and appointments from My Schedule Bot */}
        <div className="lg:sticky lg:top-6">
          <SchedulePanel />
        </div>

        <div className="min-w-0">
          {/* Big start button */}
          <button
            onClick={() => setOpen(true)}
            className="tap mb-6 flex w-full items-center gap-4 rounded-3xl bg-accent p-5 text-left text-white shadow-lg shadow-black/10 md:p-6"
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/15">
              <Plus size={30} strokeWidth={2.5} />
            </span>
            <span className="flex-1">
              <span className="block text-[22px] font-bold">New Estimate</span>
              <span className="block text-[15px] text-white/75">
                Pick the customer, then walk the job section by section.
              </span>
            </span>
            <ChevronRight size={26} className="text-white/60" />
          </button>

          {/* Stat cards */}
          <div className="mb-8 grid grid-cols-2 gap-3 2xl:grid-cols-4">
            {cards.map(({ label, count, value, Icon, tint }) => (
              <Link
                key={label}
                href="/estimates"
                className="tap rounded-2xl bg-card p-4"
              >
                <div
                  className={`mb-3 grid size-9 place-items-center rounded-xl ${tint}`}
                >
                  <Icon size={20} />
                </div>
                <div className="text-[26px] leading-none font-bold tabular-nums">
                  {money0(value)}
                </div>
                <div className="mt-1.5 text-[14px] text-label-2">
                  {label} · {count}
                </div>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 2xl:grid-cols-[1.6fr_1fr]">
            <section>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-[22px] font-bold">Recent estimates</h2>
                <Link href="/estimates" className="text-[15px] text-blue">
                  See all
                </Link>
              </div>
              <div className="overflow-hidden rounded-2xl bg-card">
                {recent.length === 0 && (
                  <div className="px-4 py-10 text-center text-label-2">
                    Your estimates will show up here.
                  </div>
                )}
                {recent.map((e) => {
                  const c = custById.get(e.customerId);
                  return (
                    <button
                      key={e.id}
                      onClick={() => router.push(`/estimates/${e.id}`)}
                      className="relative flex w-full items-center gap-3 px-4 py-3.5 text-left after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep last:after:hidden active:bg-fill"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[17px] font-semibold">
                            {c?.name ?? "Unknown"}
                          </span>
                          <StatusPill status={e.status} />
                        </div>
                        <div className="truncate text-[14px] text-label-2">
                          #{e.number} ·{" "}
                          {e.sections.map((s) => s.name).join(", ") ||
                            "No sections yet"}
                        </div>
                      </div>
                      <span className="text-[17px] font-semibold tabular-nums">
                        {money0(estimateTotals(e, settings).total)}
                      </span>
                      <ChevronRight size={20} className="text-label-3" />
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <div className="mb-2 flex items-baseline justify-between px-1">
                <h2 className="text-[22px] font-bold">Customers</h2>
                <Link href="/customers" className="text-[15px] text-blue">
                  See all
                </Link>
              </div>
              <div className="overflow-hidden rounded-2xl bg-card">
                {recentCustomers.length === 0 && (
                  <div className="px-4 py-10 text-center text-label-2">
                    No customers yet.
                  </div>
                )}
                {recentCustomers.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => router.push(`/customers/${c.id}`)}
                    className="relative flex w-full items-center gap-3 px-4 py-3 text-left after:absolute after:right-0 after:bottom-0 after:left-14 after:h-px after:bg-sep last:after:hidden active:bg-fill"
                  >
                    <span className="grid size-9 place-items-center rounded-full bg-fill text-label-2">
                      <UserRound size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px]">
                        {c.name}
                      </span>
                      <span className="block truncate text-[13px] text-label-2">
                        {c.address || c.phone}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-label-3" />
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>

      <NewEstimateSheet open={open} onClose={() => setOpen(false)} />
    </main>
  );
}
