"use client";

import { money } from "@/lib/calc";

/** Sticky bottom bar with the running total. Sits right of the sidebar on tablets. */
export default function TotalBar({ label, amount, sub, action }: { label: string; amount: number; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="glass pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-sep md:left-64">
      <div className="flex items-center gap-4 px-5 py-3 md:px-8">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium text-label-2">{label}</div>
          <div className="text-[28px] leading-tight font-bold tracking-tight tabular-nums">{money(amount)}</div>
          {sub && <div className="truncate text-[13px] text-label-2">{sub}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}
