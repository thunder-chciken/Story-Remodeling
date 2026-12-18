"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Plus, Upload, AlertTriangle, Check, ChevronRight, X } from "lucide-react";
import { uid, useStore } from "@/lib/store";
import { money } from "@/lib/calc";
import { previewImport, priceBookToCsv, type ImportPreview } from "@/lib/csv";
import { TRADES, UNITS, type PriceItem, type Trade, type Unit } from "@/lib/types";
import { Button, Field, Group, LargeHeader, SearchBar, Sheet } from "@/components/ui";

export default function PriceBookPage() {
  const items = useStore((s) => s.priceItems);
  const templates = useStore((s) => s.templates);
  const settings = useStore((s) => s.settings);
  const { upsertPriceItem, removePriceItem, setItemTemplates, applyImport, updateSettings } = useStore.getState();
  const [q, setQ] = useState("");
  const [trade, setTrade] = useState<Trade | "All">("All");
  const [edit, setEdit] = useState<PriceItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [toast, setToast] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  /** New item for a trade; it shows up in the sections that already use that trade. */
  const startNew = (t: Trade) => {
    setIsNew(true);
    setEdit({ id: uid(), trade: t, name: "", unit: "each", unitPrice: 0, taxable: false, active: true });
  };

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items
      .filter((i) => (trade === "All" || i.trade === trade) && (!t || i.name.toLowerCase().includes(t) || i.trade.toLowerCase().includes(t)))
      .sort((a, b) => TRADES.indexOf(a.trade) - TRADES.indexOf(b.trade) || a.name.localeCompare(b.name));
  }, [items, q, trade]);

  const grouped = useMemo(() => {
    const m = new Map<Trade, PriceItem[]>();
    list.forEach((i) => m.set(i.trade, [...(m.get(i.trade) ?? []), i]));
    // A picked trade with no items still shows, so items can be added to it.
    if (trade !== "All" && !m.has(trade) && !q.trim()) m.set(trade, []);
    return m;
  }, [list, trade, q]);

  const exportCsv = () => {
    const blob = new Blob([priceBookToCsv(items, templates)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `price-book-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    const text = await f.text();
    setPreview(previewImport(text, items));
    if (fileRef.current) fileRef.current.value = "";
  };

  const counts = preview
    ? { new: preview.rows.filter((r) => r.status === "new").length, changed: preview.rows.filter((r) => r.status === "changed").length, same: preview.rows.filter((r) => r.status === "same").length }
    : null;

  return (
    <main>
      <LargeHeader
        title="Price Book"
        subtitle={`${items.length} items · prices the estimator picks from`}
        right={
          <>
            <Button variant="secondary" onClick={() => fileRef.current?.click()} className="min-h-[40px]! rounded-full! px-4! text-[15px]!">
              <Upload size={17} /> Import
            </Button>
            <Button variant="secondary" onClick={exportCsv} className="min-h-[40px]! rounded-full! px-4! text-[15px]!">
              <Download size={17} /> Export
            </Button>
            <Button
              onClick={() => startNew(trade === "All" ? "Other" : trade)}
              className="min-h-[40px]! rounded-full! px-4! text-[15px]!"
            >
              <Plus size={18} /> Item
            </Button>
          </>
        }
      />
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

      {settings.samplePrices && (
        <div className="mx-4 mb-4 flex gap-3 rounded-2xl bg-orange/10 p-4 text-[15px] text-[#8a4b00] md:mx-8">
          <AlertTriangle size={22} className="shrink-0" />
          <div>
            <b>Pricing:</b> some of these are real prices and some are still samples. Import your full price list (save your spreadsheet as CSV with columns Trade, Name, Unit, Price), or edit items one at a time.
            <button onClick={() => updateSettings({ samplePrices: false })} className="ml-1 font-semibold underline">
              Hide this
            </button>
          </div>
        </div>
      )}

      <SearchBar value={q} onChange={setQ} placeholder="Search items" />
      <div className="mx-4 mb-4 flex gap-2 overflow-x-auto pb-1 md:mx-8">
        {(["All", ...TRADES] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTrade(t)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[14px] font-semibold ${trade === t ? "bg-accent text-white" : "bg-card text-label-2"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {[...grouped.entries()].map(([t, rows]) => (
        <Group key={t} title={`${t} · ${rows.length}`}>
          {rows.map((i) => (
            <PriceRow
              key={i.id}
              item={i}
              onOpen={() => {
                setIsNew(false);
                setEdit(i);
              }}
              onSave={(price) => {
                upsertPriceItem({ ...i, unitPrice: price });
                setToast(`Saved · ${i.name} ${money(price)}`);
              }}
            />
          ))}
          <button onClick={() => startNew(t)} className="flex w-full items-center gap-2 px-4 py-3.5 text-left text-[16px] font-semibold text-accent active:bg-fill">
            <Plus size={19} /> Add item to {t}
          </button>
        </Group>
      ))}

      {/* Edit item */}
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={isNew ? "New Item" : "Edit Item"}>
        {edit && (
          <ItemForm
            item={edit}
            templates={templates}
            onCancel={() => setEdit(null)}
            isNew={isNew}
            onSave={(item, tplIds) => {
              upsertPriceItem(item);
              setItemTemplates(item.id, tplIds);
              setEdit(null);
              setToast(`Saved · ${item.name}`);
            }}
            onDelete={
              isNew
                ? undefined
                : () => {
                    if (window.confirm(`Delete "${edit.name}" from the price book? Estimates already written keep their price.`)) {
                      removePriceItem(edit.id);
                      setEdit(null);
                    }
                  }
            }
          />
        )}
      </Sheet>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-8 md:left-64" role="status">
          <div className="animate-fade flex items-center gap-2 rounded-full bg-[#248a3d] px-5 py-3 text-[15px] font-semibold text-white shadow-xl">
            <Check size={18} strokeWidth={3} /> {toast}
          </div>
        </div>
      )}

      {/* Import preview */}
      <Sheet open={!!preview} onClose={() => setPreview(null)} title="Import Preview" tall>
        {preview && counts && (
          <div>
            <div className="mx-4 mb-4 grid grid-cols-3 gap-2 md:mx-8">
              {[
                ["New", counts.new, "text-[#248a3d]"],
                ["Price changes", counts.changed, "text-blue"],
                ["Unchanged", counts.same, "text-label-2"],
              ].map(([l, n, c]) => (
                <div key={l as string} className="rounded-2xl bg-card p-3 text-center">
                  <div className={`text-[26px] font-bold ${c}`}>{n}</div>
                  <div className="text-[13px] text-label-2">{l}</div>
                </div>
              ))}
            </div>
            {preview.errors.length > 0 && (
              <Group title="Skipped rows">
                {preview.errors.slice(0, 30).map((e, i) => (
                  <div key={i} className="border-b border-sep px-4 py-2 text-[14px] text-red last:border-0">
                    {e}
                  </div>
                ))}
              </Group>
            )}
            {preview.rows.filter((r) => r.status !== "same").length > 0 && (
              <Group title="What will change">
                {preview.rows
                  .filter((r) => r.status !== "same")
                  .slice(0, 200)
                  .map((r) => (
                    <div key={r.item.id} className="flex items-center gap-3 border-b border-sep px-4 py-2.5 text-[15px] last:border-0">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${r.status === "new" ? "bg-green/15 text-[#248a3d]" : "bg-blue/10 text-blue"}`}>
                        {r.status}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {r.item.name} <span className="text-label-2">· {r.item.trade}</span>
                      </span>
                      <span className="tabular-nums">
                        {r.old && r.old.unitPrice !== r.item.unitPrice && <span className="mr-1 text-label-3 line-through">{money(r.old.unitPrice)}</span>}
                        <b>{money(r.item.unitPrice)}</b>/{r.item.unit}
                      </span>
                    </div>
                  ))}
              </Group>
            )}
            {preview.missing.length > 0 && (
              <p className="mx-4 mb-4 px-4 text-[14px] text-label-2 md:mx-8">
                {preview.missing.length} items in the app are not in this file. They will be <b>kept</b>. Delete them by hand if you don&apos;t need them.
              </p>
            )}
            <p className="mx-4 mb-4 px-4 text-[14px] text-label-2 md:mx-8">Estimates you already wrote keep their old prices. Only new lines use the new prices.</p>
            <div className="flex flex-col gap-2 px-4 md:px-8">
              <Button
                disabled={counts.new + counts.changed === 0}
                onClick={() => {
                  applyImport(preview.rows.filter((r) => r.status !== "same"));
                  setPreview(null);
                }}
              >
                Apply {counts.new + counts.changed} changes
              </Button>
              <Button variant="plain" onClick={() => setPreview(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </main>
  );
}

/** One price-book line: tap the name for full details, or type a new price and hit Save. */
function PriceRow({ item, onOpen, onSave }: { item: PriceItem; onOpen: () => void; onSave: (price: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const parsed = draft === null ? item.unitPrice : parseFloat(draft.replace(/[$,]/g, ""));
  const valid = Number.isFinite(parsed) && parsed >= 0;
  const changed = draft !== null && valid && Math.round(parsed * 100) / 100 !== item.unitPrice;
  const save = () => {
    if (!changed) return setDraft(null);
    onSave(Math.round(parsed * 100) / 100);
    setDraft(null);
  };
  return (
    <div className={`relative flex items-center gap-3 px-4 py-2.5 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep ${item.active ? "" : "opacity-45"}`}>
      <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug">{item.name}</span>
          <span className="block text-[13px] text-label-2">
            per {item.unit}
            {item.taxable ? " · taxable" : ""}
            {!item.active ? " · hidden" : ""}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-label-3" />
      </button>
      <label
        className={`flex h-11 w-[116px] shrink-0 items-center rounded-xl pl-3 ring-2 ${
          draft !== null && !valid ? "ring-red" : changed ? "bg-accent/10 ring-accent" : "bg-fill ring-transparent focus-within:ring-accent"
        }`}
      >
        <span className="text-[17px] text-label-2">$</span>
        <input
          inputMode="decimal"
          enterKeyHint="done"
          value={draft ?? item.unitPrice.toFixed(2)}
          onFocus={(e) => {
            if (draft === null) setDraft(item.unitPrice.toFixed(2));
            e.currentTarget.select();
          }}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setDraft(null);
          }}
          className="h-full min-w-0 flex-1 bg-transparent pr-3 text-right text-[17px] font-semibold tabular-nums outline-none"
          aria-label={`Price for ${item.name}`}
        />
      </label>
      {changed ? (
        <div className="flex shrink-0 items-center gap-1.5">
          <button onClick={() => setDraft(null)} className="tap grid size-11 place-items-center rounded-full bg-fill text-label-2" aria-label="Cancel price change">
            <X size={18} />
          </button>
          <button onClick={save} className="tap h-11 rounded-full bg-accent px-4 text-[16px] font-semibold text-white">
            Save
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ItemForm({
  item,
  templates,
  isNew,
  onSave,
  onCancel,
  onDelete,
}: {
  item: PriceItem;
  templates: { id: string; name: string; itemIds: string[] }[];
  isNew?: boolean;
  onSave: (i: PriceItem, templateIds: string[]) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const [d, setD] = useState(item);
  const [price, setPrice] = useState(item.unitPrice ? String(item.unitPrice) : "");
  const allItems = useStore((s) => s.priceItems);
  // A new item starts in every section that already uses its trade (e.g. a new plumbing item shows in Bathroom and Kitchen).
  const [tpl, setTpl] = useState<string[]>(() => {
    if (!isNew) return templates.filter((t) => t.itemIds.includes(item.id)).map((t) => t.id);
    const sameTrade = new Set(allItems.filter((i) => i.trade === item.trade).map((i) => i.id));
    return templates.filter((t) => t.itemIds.some((id) => sameTrade.has(id))).map((t) => t.id);
  });
  const valid = d.name.trim().length > 0 && Number.isFinite(parseFloat(price));
  return (
    <div>
      <Group>
        <Field label="Name" value={d.name} onChange={(v) => setD({ ...d, name: v })} placeholder="e.g. Install toilet" />
        <label className="relative flex items-center gap-3 px-4 py-2.5 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep">
          <span className="w-28 shrink-0 text-[17px]">Trade</span>
          <select value={d.trade} onChange={(e) => setD({ ...d, trade: e.target.value as Trade })} className="min-w-0 flex-1 bg-transparent text-right text-label-2 outline-none">
            {TRADES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="relative flex items-center gap-3 px-4 py-2.5 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep">
          <span className="w-28 shrink-0 text-[17px]">Unit</span>
          <select value={d.unit} onChange={(e) => setD({ ...d, unit: e.target.value as Unit })} className="min-w-0 flex-1 bg-transparent text-right text-label-2 outline-none">
            {UNITS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </label>
        <Field label="Price" value={price} onChange={setPrice} inputMode="decimal" placeholder="0.00" />
        <label className="relative flex items-center gap-3 px-4 py-3 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep">
          <span className="flex-1 text-[17px]">Taxable</span>
          <input type="checkbox" checked={d.taxable} onChange={(e) => setD({ ...d, taxable: e.target.checked })} className="size-6 accent-[var(--accent)]" />
        </label>
        <label className="flex items-center gap-3 px-4 py-3">
          <span className="flex-1 text-[17px]">Show in app</span>
          <input type="checkbox" checked={d.active} onChange={(e) => setD({ ...d, active: e.target.checked })} className="size-6 accent-[var(--accent)]" />
        </label>
      </Group>
      <Group title="Shows up in these sections" footer="Items can still be added to any section by searching.">
        <div className="flex flex-wrap gap-2 p-3">
          {templates.map((t) => {
            const on = tpl.includes(t.id);
            return (
              <button
                key={t.id}
                onClick={() => setTpl(on ? tpl.filter((x) => x !== t.id) : [...tpl, t.id])}
                className={`rounded-full px-3.5 py-2 text-[14px] font-semibold ${on ? "bg-accent text-white" : "bg-fill text-label-2"}`}
              >
                {t.name}
              </button>
            );
          })}
        </div>
      </Group>
      <div className="flex flex-col gap-2 px-4 md:px-8">
        <Button disabled={!valid} onClick={() => onSave({ ...d, name: d.name.trim(), unitPrice: Math.round(parseFloat(price) * 100) / 100 }, tpl)}>
          Save
        </Button>
        {onDelete && (
          <Button variant="danger" onClick={onDelete}>
            Delete Item
          </Button>
        )}
        <Button variant="plain" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
