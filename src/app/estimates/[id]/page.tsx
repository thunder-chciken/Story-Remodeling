"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Copy, MapPin, Phone, Mail, Plus, Send, Trash2, MoreHorizontal } from "lucide-react";
import { useCustomer, useEstimate, useStore } from "@/lib/store";
import { estimateTotals, money, money0, sectionTotals } from "@/lib/calc";
import SectionEditor, { reviewedCount, sectionBuckets } from "@/components/SectionEditor";
import SectionIcon from "@/components/SectionIcon";
import TotalBar from "@/components/TotalBar";
import EstimatePhotos from "@/components/EstimatePhotos";
import { closeFollowUps } from "@/lib/schedule/followup";
import { viewing } from "@/lib/team/view";
import { Button, Field, Group, Sheet, StatusPill, TextArea } from "@/components/ui";

export default function EstimateWorkspace() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const est = useEstimate(id);
  const customer = useCustomer(est?.customerId);
  const settings = useStore((s) => s.settings);
  const templates = useStore((s) => s.templates);
  const priceItems = useStore((s) => s.priceItems);
  const { addSection, updateEstimate, removeEstimate, duplicateEstimate } = useStore.getState();

  const [selectedRaw, setSelected] = useState<string | null>(null);
  const [mobileEditor, setMobileEditor] = useState(false);
  // ?add=1 opens the section picker right after creating an estimate.
  const searchParams = useSearchParams();
  const [addOpen, setAddOpen] = useState(() => searchParams.get("add") === "1");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("add")) router.replace(`/estimates/${id}`, { scroll: false });
  }, [searchParams, router, id]);

  // Selected section falls back to the first one (e.g. after a delete).
  const selected = est?.sections.some((s) => s.id === selectedRaw) ? selectedRaw : (est?.sections[0]?.id ?? null);

  const itemById = useMemo(() => new Map(priceItems.map((p) => [p.id, p])), [priceItems]);

  if (!est) {
    return (
      <div className="p-10 text-center">
        <p className="mb-4 text-label-2">This estimate was not found.</p>
        <Button onClick={() => router.push("/estimates")}>Back to Estimates</Button>
      </div>
    );
  }

  const totals = estimateTotals(est, settings);
  const section = est.sections.find((s) => s.id === selected);

  const pick = (sid: string) => {
    setSelected(sid);
    setMobileEditor(true);
    window.scrollTo({ top: 0 });
  };

  const sectionList = (
    <div className="pb-44">
      {/* Customer card */}
      <button onClick={() => setDetailsOpen(true)} className="tap mx-4 mt-4 mb-4 block w-[calc(100%-2rem)] rounded-2xl bg-card p-4 text-left">
        <div className="flex items-center gap-2">
          <span className="flex-1 truncate text-[20px] font-bold">{customer?.name ?? "Customer"}</span>
          <StatusPill status={est.status} />
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-[14px] text-label-2">
          <MapPin size={14} /> <span className="truncate">{est.jobAddress || "Add job address"}</span>
        </div>
        <div className="mt-0.5 text-[13px] text-label-3">
          Estimate #{est.number} · {new Date(est.createdAt).toLocaleDateString()}
        </div>
      </button>

      <h2 className="mb-1.5 px-8 text-[13px] font-medium tracking-wide text-label-2 uppercase">Sections</h2>
      <div className="mx-4 flex flex-col gap-2">
        {est.sections.map((s) => {
          const tpl = templates.find((t) => t.id === s.templateId);
          const trades = sectionBuckets(s, tpl, itemById);
          const reviewed = reviewedCount(s, trades);
          const active = s.id === selected;
          return (
            <button
              key={s.id}
              onClick={() => pick(s.id)}
              className={`tap flex items-center gap-3 rounded-2xl p-3 text-left ${active ? "lg:bg-accent lg:text-white" : ""} bg-card`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${active ? "lg:bg-white/20" : ""} bg-fill`}>
                <SectionIcon name={tpl?.icon} size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{s.name}</span>
                <span className={`block text-[13px] ${active ? "lg:text-white/70" : ""} text-label-2`}>
                  {trades.length ? `${reviewed}/${trades.length} ${tpl?.groups ? "reviewed" : "trades"}` : `${s.lines.length} items`}
                </span>
              </span>
              <span className="text-[16px] font-semibold tabular-nums">{money0(sectionTotals(s).subtotal)}</span>
              <ChevronRight size={18} className="opacity-40 lg:hidden" />
            </button>
          );
        })}
        <EstimatePhotos est={est} />
        <button onClick={() => setAddOpen(true)} className="tap flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sep py-4 text-[16px] font-semibold text-accent">
          <Plus size={20} /> Add Section
        </button>
      </div>

      {/* Totals summary */}
      {est.sections.length > 0 && (
        <div className="mx-4 mt-6 rounded-2xl bg-card p-4 text-[15px]">
          <div className="flex justify-between py-1">
            <span className="text-label-2">Subtotal</span>
            <span className="tabular-nums">{money(totals.subtotal)}</span>
          </div>
          {totals.discount > 0 && (
            <div className="flex justify-between py-1">
              <span className="text-label-2">Discount</span>
              <span className="tabular-nums">−{money(totals.discount)}</span>
            </div>
          )}
          {settings.taxRatePct > 0 && (
            <div className="flex justify-between py-1">
              <span className="text-label-2">Tax ({settings.taxRatePct}%)</span>
              <span className="tabular-nums">{money(totals.tax)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t border-sep pt-2 text-[17px] font-bold">
            <span>Total</span>
            <span className="tabular-nums">{money(totals.total)}</span>
          </div>
          {settings.depositPct > 0 && (
            <div className="flex justify-between py-1 text-label-2">
              <span>Deposit ({settings.depositPct}%)</span>
              <span className="tabular-nums">{money(totals.deposit)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <main className="min-h-dvh">
      {/* Top bar */}
      <div className="glass pt-safe sticky top-0 z-20 border-b border-sep/70">
        <div className="flex h-14 items-center gap-2 px-2 lg:px-4">
          <button
            onClick={() => (mobileEditor ? setMobileEditor(false) : router.push("/estimates"))}
            className="tap flex items-center text-[17px] text-blue"
          >
            <ChevronLeft size={26} strokeWidth={2.2} />
            <span className="lg:hidden">{mobileEditor ? "Sections" : "Estimates"}</span>
            <span className="hidden lg:inline">Estimates</span>
          </button>
          <div className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold">
            {customer?.name} · #{est.number}
          </div>
          <button onClick={() => setMenuOpen(true)} className="tap grid size-10 place-items-center rounded-full text-blue" aria-label="More">
            <MoreHorizontal size={24} />
          </button>
        </div>
      </div>

      {/* Split view on tablet; one pane at a time on phone */}
      <div className="lg:grid lg:grid-cols-[340px_1fr] xl:grid-cols-[400px_1fr]">
        <div className={`${mobileEditor ? "hidden" : "block"} lg:sticky lg:top-14 lg:block lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto lg:border-r lg:border-sep`}>
          {sectionList}
        </div>
        <div className={`${mobileEditor ? "block" : "hidden"} lg:block`}>
          {section ? (
            <SectionEditor key={section.id} estimateId={est.id} section={section} onDeleted={() => setMobileEditor(false)} />
          ) : (
            <div className="hidden flex-col items-center px-10 py-24 text-center lg:flex">
              <p className="text-[22px] font-semibold">Add your first section</p>
              <p className="mt-1 mb-6 text-label-2">Bathroom, kitchen, painting… each one has every trade ready to go.</p>
              <Button onClick={() => setAddOpen(true)}>
                <Plus size={20} /> Add Section
              </Button>
            </div>
          )}
        </div>
      </div>

      <TotalBar
        label={section && mobileEditor ? `${section.name} · Estimate total` : "Estimate total"}
        amount={totals.total}
        sub={section ? `${section.name}: ${money(sectionTotals(section).subtotal)}` : undefined}
        action={
          <Button onClick={() => router.push(`/estimates/${est.id}/send`)} disabled={!est.sections.length}>
            <Send size={18} /> Review & Send
          </Button>
        }
      />

      {/* Add section */}
      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Add Section">
        <div className="grid grid-cols-2 gap-3 px-4 pb-4 sm:grid-cols-3">
          {templates.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                const s = addSection(est.id, t.id);
                setAddOpen(false);
                if (s) pick(s.id);
              }}
              className="tap flex aspect-[4/3] flex-col items-start justify-between rounded-2xl bg-card p-4 text-left"
            >
              <span className="grid size-11 place-items-center rounded-xl bg-accent text-white">
                <SectionIcon name={t.icon} size={22} />
              </span>
              <span className="text-[17px] leading-tight font-semibold">{t.name}</span>
            </button>
          ))}
          <button
            onClick={() => {
              const s = addSection(est.id, null, "Custom Section");
              setAddOpen(false);
              if (s) pick(s.id);
            }}
            className="tap flex aspect-[4/3] flex-col items-start justify-between rounded-2xl border-2 border-dashed border-sep p-4 text-left"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-fill text-label-2">
              <Plus size={22} />
            </span>
            <span className="text-[17px] leading-tight font-semibold">Blank section</span>
          </button>
        </div>
      </Sheet>

      {/* Details: address, discount, notes */}
      <Sheet open={detailsOpen} onClose={() => setDetailsOpen(false)} title="Estimate Details">
        {customer && (
          <Group title="Customer">
            <div className="flex gap-2 p-3">
              {customer.phone && (
                <a href={`tel:${customer.phone}`} className="tap flex flex-1 items-center justify-center gap-2 rounded-xl bg-fill py-3 font-semibold text-blue">
                  <Phone size={18} /> Call
                </a>
              )}
              {customer.email && (
                <a href={`mailto:${customer.email}`} className="tap flex flex-1 items-center justify-center gap-2 rounded-xl bg-fill py-3 font-semibold text-blue">
                  <Mail size={18} /> Email
                </a>
              )}
              <button onClick={() => router.push(`/customers/${customer.id}`)} className="tap flex flex-1 items-center justify-center gap-2 rounded-xl bg-fill py-3 font-semibold text-blue">
                Profile
              </button>
            </div>
          </Group>
        )}
        <Group title="Job">
          <Field label="Project name" value={est.title} onChange={(v) => updateEstimate(est.id, { title: v })} placeholder="e.g. Master bath + kitchen" />
          <Field label="Job address" value={est.jobAddress} onChange={(v) => updateEstimate(est.id, { jobAddress: v })} placeholder="123 Main St" />
          <Field
            label="Discount $"
            value={est.discount ? String(est.discount) : ""}
            inputMode="decimal"
            onChange={(v) => updateEstimate(est.id, { discount: parseFloat(v) || 0 })}
            placeholder="0"
          />
        </Group>
        <Group title="Note to customer" footer="Shown near the top of the estimate.">
          <TextArea value={est.notes} onChange={(v) => updateEstimate(est.id, { notes: v })} placeholder="Thanks for having us out! Here's the plan we discussed…" />
        </Group>
        <Group title="Status">
          <div className="grid grid-cols-4 gap-1 p-2">
            {(["draft", "sent", "approved", "declined"] as const).map((s) => (
              <button
                key={s}
                onClick={() => {
                  updateEstimate(est.id, { status: s });
                  // Approved or declined: no more follow-up reminders for it.
                  if ((s === "approved" || s === "declined") && !viewing()) closeFollowUps(est.id).catch(() => {});
                }}
                className={`rounded-xl py-2.5 text-[14px] font-semibold capitalize ${est.status === s ? "bg-accent text-white" : "bg-fill text-label-2"}`}
              >
                {s}
              </button>
            ))}
          </div>
        </Group>
      </Sheet>

      {/* More menu */}
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Estimate">
        <Group>
          <button onClick={() => { setMenuOpen(false); setDetailsOpen(true); }} className="flex w-full items-center gap-3 border-b border-sep px-4 py-3.5 text-left text-[17px] active:bg-fill">
            <MapPin size={20} className="text-blue" /> Details, discount & notes
          </button>
          <button
            onClick={() => {
              const copy = duplicateEstimate(est.id);
              setMenuOpen(false);
              if (copy) router.push(`/estimates/${copy.id}`);
            }}
            className="flex w-full items-center gap-3 border-b border-sep px-4 py-3.5 text-left text-[17px] active:bg-fill"
          >
            <Copy size={20} className="text-blue" /> Duplicate estimate
          </button>
          <button
            onClick={() => {
              if (window.confirm(`Delete estimate #${est.number}? This can't be undone.`)) {
                removeEstimate(est.id);
                router.push("/estimates");
              }
            }}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-[17px] text-red active:bg-fill"
          >
            <Trash2 size={20} /> Delete estimate
          </button>
        </Group>
      </Sheet>
    </main>
  );
}
