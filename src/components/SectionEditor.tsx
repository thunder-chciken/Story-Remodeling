"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Copy, Plus, Search, Trash2, CircleSlash, Square, SquareCheck } from "lucide-react";
import { useStore } from "@/lib/store";
import { lineTotal, money, money0, sectionTotals } from "@/lib/calc";
import { MEASURES, TRADES, defaultMeasure, inUnit, isMeasured, linkedMeasures, measureFits, sumMeasures, type Line, type Measures, type PriceItem, type Section, type Trade, type Unit } from "@/lib/types";
import { MeasureField, Stepper, TextArea } from "./ui";
import LineSheet from "./LineSheet";
import SectionIcon from "./SectionIcon";

/** Trades this section shows: those in its template plus any with lines. */
export function sectionTrades(section: Section, templateItems: PriceItem[]): Trade[] {
  const set = new Set<Trade>(templateItems.map((i) => i.trade));
  section.lines.forEach((l) => set.add(l.trade));
  return TRADES.filter((t) => set.has(t));
}

export function reviewedCount(section: Section, trades: Trade[]) {
  const withLines = new Set(section.lines.filter((l) => l.qty > 0).map((l) => l.trade));
  return trades.filter((t) => withLines.has(t) || section.notNeeded.includes(t)).length;
}

export default function SectionEditor({ estimateId, section, onDeleted }: { estimateId: string; section: Section; onDeleted: () => void }) {
  const priceItems = useStore((s) => s.priceItems);
  const templates = useStore((s) => s.templates);
  const { setQty, setLineQty, setMeasure: storeSetMeasure, updateLine, addCustomLine, toggleNotNeeded, updateSection, removeSection, duplicateSection } = useStore.getState();

  const tpl = templates.find((t) => t.id === section.templateId);
  const itemById = useMemo(() => new Map(priceItems.map((p) => [p.id, p])), [priceItems]);
  const templateItems = useMemo(
    () => (tpl?.itemIds ?? []).map((id) => itemById.get(id)).filter((x): x is PriceItem => !!x && x.active),
    [tpl, itemById],
  );
  const trades = sectionTrades(section, templateItems);
  const reviewed = reviewedCount(section, trades);
  const totals = sectionTotals(section);

  const [openTrades, setOpenTrades] = useState<Set<Trade>>(() => new Set(section.lines.map((l) => l.trade)));
  const [search, setSearch] = useState("");
  const [lineSheet, setLineSheet] = useState<{ open: boolean; line?: Line; trade?: Trade }>({ open: false });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const toggleOpen = (t: Trade) =>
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
  const fillsFor = (unit: Unit) => (isMeasured(unit) ? MEASURES.filter((m) => measureFits(m.unit, unit) && (measures[m.key] ?? 0) > 0) : []);

  /** The item's own measurement when it has been entered, e.g. Floor for LVP. Tapping the item then adds it with that number. */
  const autoFill = (item: PriceItem) => {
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
      {trades.length > 0 && (
        <div className="mx-4 mb-4 md:mx-6">
          <div className="mb-1.5 flex justify-between text-[13px] text-label-2">
            <span>
              {reviewed} of {trades.length} trades reviewed
            </span>
            <span className="font-semibold text-label tabular-nums">{money(totals.subtotal)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-sep">
            <div className="h-full rounded-full bg-green transition-all" style={{ width: `${(reviewed / trades.length) * 100}%` }} />
          </div>
        </div>
      )}

      {/* Measurements taken on site */}
      <div className="mx-4 mb-4 rounded-2xl bg-card p-4 md:mx-6">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold tracking-wide text-label-2 uppercase">Measurements</span>
          <span className="text-[13px] text-label-3">Type 120 or 10x12 · check Floor, Walls… on any item, checked ones add up</span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 xl:grid-cols-5">
          {MEASURES.map((m) => (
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
                    setOpenTrades((s) => new Set(s).add(p.trade));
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
        {trades.map((trade) => {
          const items = templateItems.filter((i) => i.trade === trade);
          const extraLines = section.lines.filter((l) => l.trade === trade && (!l.priceItemId || !items.some((i) => i.id === l.priceItemId)));
          const tradeLines = section.lines.filter((l) => l.trade === trade && l.qty > 0);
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
                  <button onClick={() => setLineSheet({ open: true, trade })} className="flex w-full items-center gap-2 px-4 py-3 text-[15px] font-medium text-blue active:bg-fill">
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
            addCustomLine(estimateId, section.id, d);
            setOpenTrades((s) => new Set(s).add(d.trade));
          }
        }}
        onDelete={lineSheet.line ? () => setLineQty(estimateId, section.id, lineSheet.line!.id, 0) : undefined}
      />
    </div>
  );
}
