"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Copy, Plus, Search, Trash2, CircleSlash, Square, SquareCheck } from "lucide-react";
import { useStore } from "@/lib/store";
import { lineTotal, money, money0, sectionTotals } from "@/lib/calc";
import {
  TRADES,
  VANITY_ITEMS,
  defaultMeasure,
  inUnit,
  isMeasured,
  linkedMeasures,
  measureFits,
  measuresFor,
  sumMeasures,
  type Line,
  type Measures,
  type PriceItem,
  type Section,
  type SectionTemplate,
  type Trade,
  type Unit,
  type Vanity,
} from "@/lib/types";
import { MeasureField, Stepper, TextArea } from "./ui";
import LineSheet from "./LineSheet";
import SectionIcon from "./SectionIcon";

/** A heading in the section: a trade, or one of the owner's own headings (e.g. "Shower & Tub Options"). */
export type Bucket = { key: string; trade: Trade; items: PriceItem[]; grouped: boolean };

/**
 * The headings a section shows, in order. A template with its own headings shows those, then a trade heading
 * for anything added from the price book that isn't under one. Otherwise: its trades plus any with lines.
 */
export function sectionBuckets(section: Section, tpl: SectionTemplate | undefined, itemById: Map<string, PriceItem>): Bucket[] {
  const items = (ids: string[]) => ids.map((id) => itemById.get(id)).filter((x): x is PriceItem => !!x && x.active);
  if (tpl?.groups?.length) {
    const groups: Bucket[] = tpl.groups
      .map((g) => {
        const list = items(g.itemIds);
        return { key: g.name, trade: list[0]?.trade ?? "Other", items: list, grouped: true };
      })
      .filter((g) => g.items.length);
    const extra = new Set(section.lines.map((l) => bucketKeyOf(l, groups)).filter((k) => !groups.some((g) => g.key === k)));
    return [...groups, ...TRADES.filter((t) => extra.has(t)).map((t) => ({ key: t, trade: t, items: [], grouped: false }))];
  }
  const tplItems = items(tpl?.itemIds ?? []);
  const set = new Set<Trade>(tplItems.map((i) => i.trade));
  section.lines.forEach((l) => set.add(l.trade));
  return TRADES.filter((t) => set.has(t)).map((t) => ({ key: t, trade: t, items: tplItems.filter((i) => i.trade === t), grouped: false }));
}

/** Which heading a line sits under: its template heading if it has one, otherwise its trade. */
export function bucketKeyOf(l: Line, buckets: Bucket[]): string {
  const g = buckets.find((b) => b.grouped && ((l.priceItemId && b.items.some((i) => i.id === l.priceItemId)) || (l.group && b.key === l.group)));
  return g ? g.key : l.trade;
}

export function reviewedCount(section: Section, buckets: Bucket[]) {
  const withLines = new Set(section.lines.filter((l) => l.qty > 0).map((l) => bucketKeyOf(l, buckets)));
  return buckets.filter((b) => withLines.has(b.key) || section.notNeeded.includes(b.key)).length;
}

const NEW_VANITY: Vanity = { length: 0, top: 0, sinks: 1, faucets: 1 };

export default function SectionEditor({ estimateId, section, onDeleted }: { estimateId: string; section: Section; onDeleted: () => void }) {
  const priceItems = useStore((s) => s.priceItems);
  const templates = useStore((s) => s.templates);
  const { setQty, setLineQty, setMeasure: storeSetMeasure, setVanities, updateLine, addCustomLine, toggleNotNeeded, updateSection, removeSection, duplicateSection } =
    useStore.getState();

  const tpl = templates.find((t) => t.id === section.templateId);
  const itemById = useMemo(() => new Map(priceItems.map((p) => [p.id, p])), [priceItems]);
  const buckets = sectionBuckets(section, tpl, itemById);
  const reviewed = reviewedCount(section, buckets);
  const totals = sectionTotals(section);
  const measureList = measuresFor(tpl);
  const vanityIds: string[] = tpl?.vanities ? Object.values(VANITY_ITEMS) : [];

  const [openTrades, setOpenTrades] = useState<Set<string>>(() => new Set(section.lines.map((l) => bucketKeyOf(l, buckets))));
  const [search, setSearch] = useState("");
  const [lineSheet, setLineSheet] = useState<{ open: boolean; line?: Line; trade?: Trade; group?: string }>({ open: false });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggleOpen = (t: string) =>
    setOpenTrades((s) => {
      const n = new Set(s);
      if (n.has(t)) n.delete(t);
      else n.add(t);
      return n;
    });

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return priceItems.filter((p) => p.active && (p.name.toLowerCase().includes(q) || p.trade.toLowerCase().includes(q))).slice(0, 12);
  }, [search, priceItems]);

  const lineFor = (itemId: string) => section.lines.find((l) => l.priceItemId === itemId);
  const measures: Measures = section.measures ?? {};
  const setMeasure = (key: keyof Measures, v: number) => storeSetMeasure(estimateId, section.id, key, v);
  /** Measurements that can fill an item of this unit, e.g. Floor 120 for a sq ft item. */
  const fillsFor = (unit: Unit) =>
    isMeasured(unit) && !tpl?.measuresOnly ? measureList.filter((m) => measureFits(m.unit, unit) && (measures[m.key] ?? 0) > 0) : [];

  /** The item's own measurement when it has been entered, e.g. Floor for LVP. Tapping the item then adds it with that number. */
  const autoFill = (item: PriceItem) => {
    if (tpl?.measuresOnly) return undefined;
    const m = defaultMeasure(item);
    return m && (measures[m] ?? 0) > 0 ? m : undefined;
  };

  /** Quantity control: typed measurement for sq ft / lin ft, +/- stepper for everything else. */
  const control = (unit: Unit, qty: number, onChange: (v: number) => void, label: string) =>
    isMeasured(unit) ? <MeasureField value={qty} unit={unit} label={label} onChange={onChange} /> : <Stepper value={qty} onChange={onChange} />;

  /**
   * Measurement chips under a measured item. Each chip is its own on/off switch and the ones that are on
   * add up (Floor 500 + Walls 100 = 600 sq ft). Turning the last one off takes the item off the estimate.
   * Works like checkboxes: blue with a check is on, gray with an empty box is off. The item's usual measurement is listed first.
   */
  const fillChips = (unit: Unit, line: Line | undefined, onSet: (qty: number, keys: (keyof Measures)[]) => void, auto?: keyof Measures) => {
    const fills = fillsFor(unit).sort((a, b) => Number(b.key === auto) - Number(a.key === auto));
    if (!fills.length) return null;
    const on = line ? linkedMeasures(line) : [];
    const toggle = (key: keyof Measures) => {
      const keys = on.includes(key) ? on.filter((k) => k !== key) : [...on, key];
      onSet(keys.length ? sumMeasures(keys, measures, unit) : 0, keys);
    };
    return (
      <span className="mt-1.5 flex flex-wrap gap-1.5">
        {fills.map((m) => {
          const v = inUnit(measures[m.key]!, unit).toLocaleString();
          if (on.includes(m.key))
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggle(m.key)}
                role="checkbox"
                aria-checked
                aria-label={`${m.label} ${v}`}
                title="Tap to uncheck"
                className="tap flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-[15px] font-semibold text-white tabular-nums"
              >
                <SquareCheck size={18} strokeWidth={2.5} /> {m.label} {v}
              </button>
            );
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => toggle(m.key)}
              role="checkbox"
              aria-checked={false}
              aria-label={`${m.label} ${v}`}
              title="Tap to check"
              className="tap flex items-center gap-1.5 rounded-full bg-fill px-3 py-1.5 text-[15px] font-semibold text-label-2 tabular-nums"
            >
              <Square size={18} strokeWidth={2.25} /> {m.label} {v}
            </button>
          );
        })}
      </span>
    );
  };

  return (
    <div className="pb-40">
      {/* Section header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-3 md:px-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-white">
          <SectionIcon name={tpl?.icon} size={22} />
        </span>
        <input
          value={section.name}
          onChange={(e) => updateSection(estimateId, section.id, { name: e.target.value })}
          className="min-w-0 flex-1 bg-transparent text-[24px] font-bold tracking-tight outline-none"
          aria-label="Section name"
        />
        <button onClick={() => duplicateSection(estimateId, section.id)} className="tap grid size-10 place-items-center rounded-full bg-card text-label-2" aria-label="Duplicate section" title="Duplicate (e.g. a second bathroom)">
          <Copy size={18} />
        </button>
        <button onClick={() => setConfirmDelete(true)} className="tap grid size-10 place-items-center rounded-full bg-card text-red" aria-label="Delete section">
          <Trash2 size={18} />
        </button>
      </div>

      {confirmDelete && (
        <div className="mx-4 mb-3 flex items-center gap-3 rounded-2xl bg-red/10 p-3 md:mx-6">
          <span className="flex-1 text-[15px]">Delete “{section.name}” and its {section.lines.length} items?</span>
          <button onClick={() => setConfirmDelete(false)} className="rounded-full px-3 py-1.5 font-semibold text-label-2">
            Cancel
          </button>
          <button
            onClick={() => {
              removeSection(estimateId, section.id);
              onDeleted();
            }}
            className="rounded-full bg-red px-3 py-1.5 font-semibold text-white"
          >
            Delete
          </button>
        </div>
      )}

      {/* Progress */}
      {buckets.length > 0 && (
        <div className="mx-4 mb-4 md:mx-6">
          <div className="mb-1.5 flex justify-between text-[13px] text-label-2">
            <span>
              {reviewed} of {buckets.length} {tpl?.groups ? "reviewed" : "trades reviewed"}
            </span>
            <span className="font-semibold text-label tabular-nums">{money(totals.subtotal)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-sep">
            <div className="h-full rounded-full bg-green transition-all" style={{ width: `${(reviewed / buckets.length) * 100}%` }} />
          </div>
        </div>
      )}

      {/* Measurements taken on site */}
      <div className="mx-4 mb-4 rounded-2xl bg-card p-4 md:mx-6">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold tracking-wide text-label-2 uppercase">{tpl?.measuresOnly ? "Measurements only" : "Measurements"}</span>
          <span className="text-[13px] text-label-3">
            {tpl?.measuresOnly ? "Type 120 or 10x12 · for the record, no charge" : "Type 120 or 10x12 · check Floor, Walls… on any item, checked ones add up"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-5">
          {measureList.map((m) => (
            <div key={m.key} className="flex flex-col gap-1">
              <span className="text-[14px] font-medium text-label-2">{m.label}</span>
              <MeasureField compact value={measures[m.key] ?? 0} unit={m.unit} label={m.label} onChange={(v) => setMeasure(m.key, v)} />
            </div>
          ))}
        </div>
      </div>

      {/* Search any item */}
      <div className="relative mx-4 mb-4 md:mx-6">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-label-2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Add any item from the price book…"
          className="h-11 w-full rounded-xl bg-[#e3e3e8] pr-4 pl-10 text-[17px] outline-none placeholder:text-label-2"
        />
        {results.length > 0 && (
          <div className="absolute inset-x-0 top-12 z-10 overflow-hidden rounded-2xl bg-card shadow-xl ring-1 ring-sep">
            {results.map((p) => {
              const l = lineFor(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    const fill = autoFill(p) ?? fillsFor(p.unit)[0]?.key;
                    if (l?.qty) setQty(estimateId, section.id, p, isMeasured(p.unit) ? l.qty : l.qty + 1, isMeasured(p.unit) ? linkedMeasures(l) : undefined);
                    else setQty(estimateId, section.id, p, fill ? sumMeasures([fill], measures, p.unit) : 1, fill ? [fill] : undefined);
                    setOpenTrades((s) => new Set(s).add(bucketKeyOf({ priceItemId: p.id, trade: p.trade } as Line, buckets)));
                    setSearch("");
                  }}
                  className="flex w-full items-center gap-3 border-b border-sep px-4 py-3 text-left last:border-0 active:bg-fill"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px]">{p.name}</span>
                    <span className="block text-[13px] text-label-2">
                      {p.trade} · {money(p.unitPrice)} / {p.unit}
                    </span>
                  </span>
                  <Plus size={20} className="text-blue" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Trade groups */}
      <div className="flex flex-col gap-3 px-4 md:px-6">
        {buckets.map((bucket) => {
          const trade = bucket.key;
          const inBucket = (l: Line) => bucketKeyOf(l, buckets) === trade;
          const hasVanities = bucket.items.some((i) => vanityIds.includes(i.id));
          const items = bucket.items.filter((i) => !vanityIds.includes(i.id));
          const extraLines = section.lines.filter(
            (l) => inBucket(l) && (!l.priceItemId || (!bucket.items.some((i) => i.id === l.priceItemId) && !vanityIds.includes(l.priceItemId))),
          );
          const tradeLines = section.lines.filter((l) => inBucket(l) && l.qty > 0);
          const tradeTotal = tradeLines.reduce((a, l) => a + lineTotal(l), 0);
          const notNeeded = section.notNeeded.includes(trade);
          const isOpen = openTrades.has(trade);
          return (
            <div key={trade} className={`overflow-hidden rounded-2xl bg-card ${notNeeded ? "opacity-60" : ""}`}>
              <div className="flex items-center gap-2 pr-2">
                <button onClick={() => toggleOpen(trade)} className="flex min-h-14 flex-1 items-center gap-3 px-4 py-2 text-left" aria-expanded={isOpen}>
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full ${
                      tradeLines.length ? "bg-green text-white" : notNeeded ? "bg-label-3 text-white" : "border-2 border-sep"
                    }`}
                  >
                    {tradeLines.length ? <Check size={14} strokeWidth={3} /> : notNeeded ? <CircleSlash size={13} strokeWidth={2.5} /> : null}
                  </span>
                  <span className="flex-1">
                    <span className="block text-[17px] font-semibold">{trade}</span>
                    <span className="block text-[13px] text-label-2">
                      {tradeLines.length
                        ? `${tradeLines.length} item${tradeLines.length > 1 ? "s" : ""} · ${money0(tradeTotal)}`
                        : notNeeded
                          ? "Not needed"
                          : "Not reviewed"}
                    </span>
                  </span>
                  <ChevronDown size={20} className={`text-label-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {!tradeLines.length && (
                  <button
                    onClick={() => toggleNotNeeded(estimateId, section.id, trade)}
                    className={`tap rounded-full px-3 py-2 text-[13px] font-semibold ${notNeeded ? "bg-fill text-label" : "bg-fill text-label-2"}`}
                  >
                    {notNeeded ? "Undo" : "Not needed"}
                  </button>
                )}
              </div>

              {isOpen && (
                <div className="border-t border-sep">
                  {hasVanities && (
                    <VanityCard
                      vanities={section.vanities ?? []}
                      onChange={(v) => setVanities(estimateId, section.id, v)}
                      rows={vanityIds.map((id) => ({ item: itemById.get(id), line: lineFor(id) }))}
                      onEditLine={(line) => setLineSheet({ open: true, line })}
                      onRate={(line, unitPrice) => updateLine(estimateId, section.id, line.id, { unitPrice })}
                    />
                  )}
                  {items.map((item) => {
                    const l = lineFor(item.id);
                    const qty = l?.qty ?? 0;
                    const change = (v: number, keys?: (keyof Measures)[]) => setQty(estimateId, section.id, item, v, keys);
                    const auto = autoFill(item);
                    return (
                      <div key={item.id} className="relative flex items-center gap-3 px-4 py-2.5 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep last:after:hidden">
                        <div className="min-w-0 flex-1">
                          <button
                            className="block w-full text-left"
                            onClick={() => (l ? setLineSheet({ open: true, line: l }) : auto && change(sumMeasures([auto], measures, item.unit), [auto]))}
                            disabled={!l && !auto}
                          >
                            <span className={`block text-[16px] ${qty ? "font-semibold" : ""}`}>{l?.name ?? item.name}</span>
                            <span className="block text-[13px] text-label-2 tabular-nums">
                              {(l?.unitPrice ?? item.unitPrice) === 0 ? (
                                <span className="font-semibold text-accent">{l ? "Tap to set price" : "Priced per job"}</span>
                              ) : (
                                <>
                                  {money(l?.unitPrice ?? item.unitPrice)} / {item.unit}
                                </>
                              )}
                              {qty > 0 && <span className="font-semibold text-label"> · {money(lineTotal(l!))}</span>}
                            </span>
                          </button>
                          {fillChips(item.unit, l, change, auto)}
                        </div>
                        {control(item.unit, qty, (v) => change(v), item.name)}
                      </div>
                    );
                  })}
                  {extraLines.map((l) => (
                    <div key={l.id} className="relative flex items-center gap-3 px-4 py-2.5 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep last:after:hidden">
                      <div className="min-w-0 flex-1">
                        <button className="block w-full text-left" onClick={() => setLineSheet({ open: true, line: l })}>
                          <span className="block text-[16px] font-semibold">{l.name}</span>
                          <span className="block text-[13px] text-label-2 tabular-nums">
                            {l.unitPrice === 0 ? <span className="font-semibold text-accent">Tap to set price</span> : <>{money(l.unitPrice)} / {l.unit}</>} · <span className="font-semibold text-label">{money(lineTotal(l))}</span>
                            {!l.priceItemId && " · custom"}
                          </span>
                        </button>
                        {fillChips(l.unit, l, (v, keys) => setLineQty(estimateId, section.id, l.id, v, keys))}
                      </div>
                      {control(l.unit, l.qty, (v) => setLineQty(estimateId, section.id, l.id, v), l.name)}
                    </div>
                  ))}
                  <button
                    onClick={() => setLineSheet({ open: true, trade: bucket.trade, group: bucket.grouped ? bucket.key : undefined })}
                    className="flex w-full items-center gap-2 px-4 py-3 text-[15px] font-medium text-blue active:bg-fill"
                  >
                    <Plus size={18} /> Custom item
                  </button>
                </div>
              )}
            </div>
          );
        })}

        <button onClick={() => setLineSheet({ open: true, trade: "Other" })} className="tap flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sep py-4 text-[16px] font-semibold text-label-2">
          <Plus size={18} /> Add custom item
        </button>

        <div className="overflow-hidden rounded-2xl bg-card">
          <div className="px-4 pt-3 text-[13px] font-medium text-label-2 uppercase">Notes for this section (shown on the estimate)</div>
          <TextArea value={section.notes} onChange={(v) => updateSection(estimateId, section.id, { notes: v })} placeholder="e.g. Customer supplies tile. Keep existing window." rows={3} />
        </div>
      </div>

      <LineSheet
        open={lineSheet.open}
        onClose={() => setLineSheet({ open: false })}
        initial={lineSheet.line}
        defaultTrade={lineSheet.trade}
        onSave={(d) => {
          if (lineSheet.line) updateLine(estimateId, section.id, lineSheet.line.id, d);
          else {
            addCustomLine(estimateId, section.id, lineSheet.group ? { ...d, group: lineSheet.group } : d);
            setOpenTrades((s) => new Set(s).add(lineSheet.group ?? d.trade));
          }
        }}
        onDelete={lineSheet.line ? () => setLineQty(estimateId, section.id, lineSheet.line!.id, 0) : undefined}
      />
    </div>
  );
}

/**
 * Bathroom vanities: pick how many, then each one's cabinet length, top area, 1 or 2 sinks and faucets.
 * The vanity cabinet, top, sink and faucet lines below add them all up (two 4 ft vanities = 8 ft = $1,500).
 */
function VanityCard({
  vanities,
  onChange,
  rows,
  onEditLine,
  onRate,
}: {
  vanities: Vanity[];
  onChange: (v: Vanity[]) => void;
  rows: { item?: PriceItem; line?: Line }[];
  onEditLine: (l: Line) => void;
  onRate: (l: Line, price: number) => void;
}) {
  const setCount = (n: number) => onChange(Array.from({ length: n }, (_, i) => vanities[i] ?? NEW_VANITY));
  const patch = (i: number, p: Partial<Vanity>) => onChange(vanities.map((v, j) => (j === i ? { ...v, ...p } : v)));
  return (
    <div className="border-b border-sep px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex-1 text-[16px] font-semibold">How many vanities?</span>
        <div className="flex rounded-xl bg-fill p-1">
          {[0, 1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setCount(n)}
              aria-pressed={vanities.length === n}
              className={`tap min-w-14 rounded-lg px-3 py-2 text-[16px] font-semibold ${vanities.length === n ? "bg-accent text-white shadow" : "text-label-2"}`}
            >
              {n === 0 ? "None" : n}
            </button>
          ))}
        </div>
      </div>

      {vanities.map((v, i) => (
        <div key={i} className="mt-3 rounded-xl bg-bg p-3">
          <div className="mb-2 text-[15px] font-semibold">Vanity {i + 1}</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
            <label className="flex flex-col gap-1">
              <span className="text-[14px] font-medium text-label-2">Cabinet length</span>
              <MeasureField compact value={v.length} unit="lin ft" label={`Vanity ${i + 1} cabinet length`} onChange={(x) => patch(i, { length: x })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[14px] font-medium text-label-2">Top area</span>
              <MeasureField compact value={v.top} unit="sq ft" label={`Vanity ${i + 1} top area`} onChange={(x) => patch(i, { top: x })} />
            </label>
            <div className="flex flex-col gap-1">
              <span className="text-[14px] font-medium text-label-2">Sinks</span>
              <div className="flex w-fit rounded-xl bg-fill p-1">
                {([1, 2] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => patch(i, { sinks: n })}
                    aria-pressed={v.sinks === n}
                    aria-label={`Vanity ${i + 1}: ${n} sink${n > 1 ? "s" : ""}`}
                    className={`tap min-w-12 rounded-lg px-3 py-1.5 text-[16px] font-semibold ${v.sinks === n ? "bg-accent text-white shadow" : "text-label-2"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[14px] font-medium text-label-2">Faucets</span>
              <Stepper value={v.faucets} onChange={(x) => patch(i, { faucets: Math.max(0, x) })} />
            </div>
          </div>
        </div>
      ))}

      {vanities.length > 0 && (
        <div className="mt-3 flex flex-col">
          {rows.map(({ item, line }) =>
            item ? (
              <div key={item.id} className="flex flex-col gap-1.5 border-b border-sep py-2.5 last:border-0">
                <div className="flex items-baseline gap-3">
                  <button
                    type="button"
                    disabled={!line}
                    onClick={() => line && onEditLine(line)}
                    className={`min-w-0 flex-1 text-left text-[16px] ${line ? "font-semibold" : "text-label-2"}`}
                  >
                    {line?.name ?? item.name}
                  </button>
                  <span className="shrink-0 text-[16px] font-semibold tabular-nums">{line ? money(lineTotal(line)) : "—"}</span>
                </div>
                <div className="flex items-center justify-end gap-2 text-[15px] text-label-2 tabular-nums">
                  <span>{line ? `${line.qty.toLocaleString()} ${item.unit === "each" ? "" : item.unit}`.trim() : "Not added"}</span>
                  <span aria-hidden>×</span>
                  <RateField
                    value={line?.unitPrice ?? item.unitPrice}
                    unit={item.unit}
                    label={`${item.name} rate`}
                    disabled={!line}
                    onChange={(v) => line && onRate(line, v)}
                  />
                </div>
              </div>
            ) : null,
          )}
          <p className="pt-2 text-[13px] text-label-2">Rates start at the price book price. Change one here for this estimate only.</p>
        </div>
      )}
    </div>
  );
}

/** Dollar rate for one vanity line, editable for this estimate. Blank means a custom price not set yet. */
function RateField({ value, onChange, unit, label, disabled }: { value: number; onChange: (v: number) => void; unit: string; label: string; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value ? (Number.isInteger(value) ? String(value) : value.toFixed(2)) : "");
  const parse = (t: string) => Number(t.replace(/[$,\s]/g, ""));
  const commit = () => {
    if (draft === null) return;
    const n = parse(draft);
    if (draft.trim() === "") onChange(0);
    else if (!Number.isNaN(n) && n >= 0) onChange(n);
    setDraft(null);
  };
  return (
    <label
      className={`flex h-10 w-[180px] items-center gap-1 rounded-full px-3 ring-2 transition-colors ${
        disabled ? "bg-fill opacity-50 ring-transparent" : "bg-fill ring-transparent focus-within:ring-accent"
      }`}
    >
      <span className="text-[16px] text-label-2">$</span>
      <input
        inputMode="decimal"
        enterKeyHint="done"
        disabled={disabled}
        value={shown}
        placeholder="Price"
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parse(e.target.value);
          if (e.target.value.trim() !== "" && !Number.isNaN(n) && n >= 0) onChange(n);
        }}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        className="h-9 min-w-0 flex-1 bg-transparent text-right text-[17px] font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-accent"
        aria-label={label}
      />
      <span className="shrink-0 text-[14px] text-label-2">/ {unit}</span>
    </label>
  );
}
