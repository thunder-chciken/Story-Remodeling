"use client";

import { useState } from "react";
import { TRADES, UNITS, type Line, type Trade, type Unit } from "@/lib/types";
import { Button, Field, Group, Sheet } from "./ui";
import { money } from "@/lib/calc";

type Draft = Omit<Line, "id">;

/** Add a custom line, or edit a line's name / price / qty for this estimate only. */
type Props = {
  open: boolean;
  onClose: () => void;
  initial?: Line;
  defaultTrade?: Trade;
  onSave: (d: Draft) => void;
  onDelete?: () => void;
};

export default function LineSheet(props: Props) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.initial ? "Edit Item" : "Custom Item"}>
      {/* Keyed so the form starts fresh each time it opens */}
      {props.open && <LineForm key={props.initial?.id ?? `new-${props.defaultTrade}`} {...props} />}
    </Sheet>
  );
}

function LineForm({ onClose, initial, defaultTrade, onSave, onDelete }: Props) {
  const [d, setD] = useState<Draft>(initial ?? { trade: defaultTrade ?? "Other", name: "", unit: "each", unitPrice: 0, taxable: false, qty: 1 });
  const [price, setPrice] = useState(initial ? String(initial.unitPrice) : "");
  const [qty, setQty] = useState(String(initial?.qty ?? 1));

  const p = parseFloat(price) || 0;
  const q = parseFloat(qty) || 0;
  const valid = d.name.trim().length > 0 && q > 0;

  return (
    <>
      <Group footer={initial?.priceItemId ? "Changes apply to this estimate only. The Price Book is not changed." : undefined}>
        <Field label="Item" value={d.name} onChange={(v) => setD({ ...d, name: v })} placeholder="What's the work?" />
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
        <Field label="Price / unit" value={price} onChange={setPrice} inputMode="decimal" placeholder="0.00" />
        <Field label="Quantity" value={qty} onChange={setQty} inputMode="decimal" placeholder="1" />
        <label className="flex items-center gap-3 px-4 py-3">
          <span className="flex-1 text-[17px]">Taxable</span>
          <input type="checkbox" checked={d.taxable} onChange={(e) => setD({ ...d, taxable: e.target.checked })} className="size-6 accent-[var(--accent)]" />
        </label>
      </Group>
      <div className="mx-4 mb-4 flex items-center justify-between px-1 text-[17px] md:mx-8">
        <span className="text-label-2">Line total</span>
        <span className="font-semibold tabular-nums">{money(p * q)}</span>
      </div>
      <div className="flex flex-col gap-2 px-4 md:px-8">
        <Button
          disabled={!valid}
          onClick={() => {
            onSave({ ...d, name: d.name.trim(), unitPrice: p, qty: q });
            onClose();
          }}
        >
          {initial ? "Save" : "Add Item"}
        </Button>
        {onDelete && (
          <Button
            variant="danger"
            onClick={() => {
              onDelete();
              onClose();
            }}
          >
            Remove from estimate
          </Button>
        )}
      </div>
    </>
  );
}
