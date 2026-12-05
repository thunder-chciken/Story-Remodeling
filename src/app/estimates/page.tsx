"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, FileText, Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { estimateTotals, money0 } from "@/lib/calc";
import NewEstimateSheet from "@/components/NewEstimate";
import { Button, Empty, Group, LargeHeader, Row, SearchBar, StatusPill } from "@/components/ui";
import type { EstimateStatus } from "@/lib/types";

const filters: { key: "all" | EstimateStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "sent", label: "Sent" },
  { key: "approved", label: "Approved" },
  { key: "declined", label: "Declined" },
];

export default function EstimatesPage() {
  const router = useRouter();
  const estimates = useStore((s) => s.estimates);
  const customers = useStore((s) => s.customers);
  const settings = useStore((s) => s.settings);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]["key"]>("all");

  const custById = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...estimates]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((e) => filter === "all" || e.status === filter)
      .filter((e) => {
        if (!t) return true;
        const c = custById.get(e.customerId);
        return [c?.name, e.jobAddress, String(e.number), e.title].some((x) => x?.toLowerCase().includes(t));
      });
  }, [estimates, q, filter, custById]);

  return (
    <main>
      <LargeHeader
        title="Estimates"
        right={
          <Button onClick={() => setOpen(true)} className="min-h-[40px]! rounded-full! px-4! text-[15px]!">
            <Plus size={18} strokeWidth={2.5} /> New Estimate
          </Button>
        }
      />

      {estimates.length === 0 ? (
        <Empty
          icon={<FileText size={30} />}
          title="No estimates yet"
          text="Walk the job room by room. The app adds it all up and builds the PDF for you."
          action={
            <Button onClick={() => setOpen(true)}>
              <Plus size={20} /> New Estimate
            </Button>
          }
        />
      ) : (
        <>
          <SearchBar value={q} onChange={setQ} placeholder="Search customer, address, #" />
          <div className="mx-4 mb-4 flex gap-1 rounded-xl bg-[#e3e3e8] p-0.5 md:mx-8" role="tablist">
            {filters.map((f) => (
              <button
                key={f.key}
                role="tab"
                aria-selected={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={`flex-1 rounded-[10px] py-2 text-[14px] font-semibold ${filter === f.key ? "bg-card shadow-sm" : "text-label-2"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <Group>
            {list.map((e) => {
              const c = custById.get(e.customerId);
              const t = estimateTotals(e, settings);
              return (
                <Row key={e.id} onClick={() => router.push(`/estimates/${e.id}`)}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[17px] font-semibold">{c?.name ?? "Unknown customer"}</span>
                      <StatusPill status={e.status} />
                    </div>
                    <div className="truncate text-[14px] text-label-2">
                      #{e.number} · {e.jobAddress || "No address"} · {e.sections.length ? e.sections.map((s) => s.name).join(", ") : "No sections yet"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[17px] font-semibold tabular-nums">{money0(t.total)}</div>
                    <div className="text-[12px] text-label-3">{new Date(e.updatedAt).toLocaleDateString()}</div>
                  </div>
                  <ChevronRight size={20} className="text-label-3" />
                </Row>
              );
            })}
            {list.length === 0 && <div className="px-4 py-8 text-center text-label-2">Nothing here</div>}
          </Group>
        </>
      )}

      <NewEstimateSheet open={open} onClose={() => setOpen(false)} />
    </main>
  );
}
