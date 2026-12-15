"use client";

import { useStore } from "@/lib/store";
import { MEASURES, type Estimate, type Line, type Measures, type PriceItem, type Section } from "@/lib/types";
import { logActivity } from "./client";
import { viewing } from "./view";

type St = ReturnType<typeof useStore.getState>;
type Desc = { action: string; target?: string; detail?: string; key?: string };

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const est = (st: St, id: string) => st.estimates.find((e) => e.id === id);
const estName = (st: St, e?: Estimate) =>
  e ? `Estimate #${e.number}${st.customers.find((c) => c.id === e.customerId) ? ` · ${st.customers.find((c) => c.id === e.customerId)!.name}` : ""}` : "Estimate";
const sec = (e: Estimate | undefined, sid: string): Section | undefined => e?.sections.find((s) => s.id === sid);
const lineIn = (e: Estimate | undefined, sid: string, lid: string): Line | undefined => sec(e, sid)?.lines.find((l) => l.id === lid);
const fields = (patch: object) =>
  Object.keys(patch)
    .filter((k) => !["updatedAt", "linked", "measure"].includes(k))
    .join(", ");
const qtyText = (name: string, qty: number, unit: string) => (qty > 0 ? `${name}: ${qty.toLocaleString()} ${unit}` : `${name}: removed`);
const where = (st: St, eid: string, sid: string) => {
  const e = est(st, eid);
  const s = sec(e, sid);
  return `${estName(st, e)}${s ? ` · ${s.name}` : ""}`;
};

/** Plain-English line for each store action. Return null to skip. */
const DESCRIBE: Record<string, (args: never, before: St, after: St) => Desc | null> = {
  updateSettings: ([patch]: [object]) => ({ action: "Changed settings", detail: fields(patch) }),

  upsertPriceItem: ([item]: [PriceItem], b) => {
    const old = b.priceItems.find((p) => p.id === item.id);
    const detail = old && old.unitPrice !== item.unitPrice ? `${money(old.unitPrice)} → ${money(item.unitPrice)} / ${item.unit}` : `${money(item.unitPrice)} / ${item.unit}`;
    return { action: old ? "Edited price item" : "Added price item", target: item.name, detail, key: `price|${item.id}` };
  },
  removePriceItem: ([id]: [string], b) => ({ action: "Removed price item", target: b.priceItems.find((p) => p.id === id)?.name ?? "" }),
  replacePriceItems: ([items]: [PriceItem[]]) => ({ action: "Replaced price book", detail: `${items.length} items` }),
  setItemTemplates: ([itemId]: [string], b) => ({ action: "Changed which sections show an item", target: b.priceItems.find((p) => p.id === itemId)?.name ?? "" }),
  applyImport: ([rows]: [unknown[]]) => ({ action: "Imported price list", detail: `${rows.length} items` }),

  addCustomer: ([c]: [{ name: string }]) => ({ action: "Added customer", target: c.name }),
  updateCustomer: ([id, patch]: [string, object], _b, a) => ({ action: "Edited customer", target: a.customers.find((c) => c.id === id)?.name ?? "", detail: fields(patch), key: `cust|${id}|${fields(patch)}` }),
  removeCustomer: ([id]: [string], b) => ({ action: "Deleted customer", target: b.customers.find((c) => c.id === id)?.name ?? "" }),

  createEstimate: (_args, b, a) => {
    const e = a.estimates.find((x) => !b.estimates.some((y) => y.id === x.id));
    return { action: "Created estimate", target: estName(a, e) };
  },
  updateEstimate: ([id, patch]: [string, Partial<Estimate>], _b, a) => {
    const detail = patch.status ? `Status: ${patch.status}` : patch.discount !== undefined ? `Discount: ${money(patch.discount)}` : fields(patch);
    return { action: "Edited estimate", target: estName(a, est(a, id)), detail, key: `est|${id}|${fields(patch)}` };
  },
  removeEstimate: ([id]: [string], b) => ({ action: "Deleted estimate", target: estName(b, est(b, id)) }),
  duplicateEstimate: ([id]: [string], b, a) => {
    const e = a.estimates.find((x) => !b.estimates.some((y) => y.id === x.id));
    return { action: "Duplicated estimate", target: estName(b, est(b, id)), detail: e ? `as #${e.number}` : "" };
  },

  addSection: ([eid]: [string], b, a) => {
    const s = est(a, eid)?.sections.find((x) => !est(b, eid)?.sections.some((y) => y.id === x.id));
    return { action: "Added section", target: estName(a, est(a, eid)), detail: s?.name ?? "" };
  },
  updateSection: ([eid, sid, patch]: [string, string, Partial<Section>], _b, a) =>
    patch.measures || patch.lines ? null : { action: "Edited section", target: where(a, eid, sid), detail: fields(patch), key: `sec|${sid}|${fields(patch)}` },
  removeSection: ([eid, sid]: [string, string], b) => ({ action: "Removed section", target: estName(b, est(b, eid)), detail: sec(est(b, eid), sid)?.name ?? "" }),
  duplicateSection: ([eid, sid]: [string, string], b) => ({ action: "Duplicated section", target: estName(b, est(b, eid)), detail: sec(est(b, eid), sid)?.name ?? "" }),

  setQty: ([eid, sid, item, qty]: [string, string, PriceItem, number], b, a) => {
    const was = sec(est(b, eid), sid)?.lines.find((l) => l.priceItemId === item.id)?.qty ?? 0;
    if (was === qty) return null;
    return { action: qty > 0 ? (was ? "Changed quantity" : "Added item") : "Removed item", target: where(a, eid, sid), detail: qtyText(item.name, qty, item.unit), key: `qty|${sid}|${item.id}` };
  },
  setLineQty: ([eid, sid, lid, qty]: [string, string, string, number], b, a) => {
    const l = lineIn(est(b, eid), sid, lid);
    if (!l || l.qty === qty) return null;
    return { action: qty > 0 ? "Changed quantity" : "Removed item", target: where(a, eid, sid), detail: qtyText(l.name, qty, l.unit), key: `qty|${sid}|${lid}` };
  },
  setMeasure: ([eid, sid, key, value]: [string, string, keyof Measures, number], _b, a) => {
    const m = MEASURES.find((x) => x.key === key);
    return { action: "Set measurement", target: where(a, eid, sid), detail: `${m?.label ?? key}: ${value ? `${value.toLocaleString()} ${m?.unit ?? ""}` : "cleared"}`, key: `meas|${sid}|${key}` };
  },
  updateLine: ([eid, sid, lid, patch]: [string, string, string, Partial<Line>], b, a) => {
    const l = lineIn(est(b, eid), sid, lid);
    const name = lineIn(est(a, eid), sid, lid)?.name ?? l?.name ?? "";
    const detail =
      patch.unitPrice !== undefined && l && patch.unitPrice !== l.unitPrice
        ? `${name}: price ${money(l.unitPrice)} → ${money(patch.unitPrice)}`
        : `${name}: ${fields(patch)}`;
    return { action: "Edited item", target: where(a, eid, sid), detail, key: `line|${lid}|${fields(patch)}` };
  },
  addCustomLine: ([eid, sid, line]: [string, string, Omit<Line, "id">], _b, a) => ({
    action: "Added custom item",
    target: where(a, eid, sid),
    detail: `${line.name}: ${line.qty} ${line.unit} × ${money(line.unitPrice)}`,
  }),
  setVanities: ([eid, sid, list]: [string, string, { length: number; top: number; sinks: number; faucets: number }[]], _b, a) => ({
    action: "Set vanities",
    target: where(a, eid, sid),
    detail: list.length
      ? list.map((v, i) => `#${i + 1}: ${v.length || 0} ft, top ${v.top || 0} sq ft, ${v.sinks} sink${v.sinks > 1 ? "s" : ""}, ${v.faucets} faucet${v.faucets === 1 ? "" : "s"}`).join(" · ")
      : "No vanity",
    key: `van|${sid}`,
  }),
  toggleNotNeeded: ([eid, sid, trade]: [string, string, string], b, a) => {
    const nowOff = sec(est(a, eid), sid)?.notNeeded.includes(trade as never);
    void b;
    return { action: nowOff ? "Marked not needed" : "Marked needed again", target: where(a, eid, sid), detail: trade };
  },
  logEvent: ([eid, ev]: [string, { kind: string; to?: string }], _b, a) => ({
    action: ev.kind === "download" ? "Downloaded PDF" : ev.kind === "email" ? "Emailed estimate" : ev.kind === "text" ? "Texted estimate" : "Shared estimate",
    target: estName(a, est(a, eid)),
    detail: ev.to ?? "",
  }),
  addPhoto: ([eid]: [string], _b, a) => ({ action: "Added photo", target: estName(a, est(a, eid)), detail: `${est(a, eid)?.photos?.length ?? 0} photos now` }),
  removePhoto: ([eid]: [string], _b, a) => ({ action: "Removed photo", target: estName(a, est(a, eid)), detail: `${est(a, eid)?.photos?.length ?? 0} photos left` }),
  importAll: () => ({ action: "Restored a backup" }),
};

let installed = false;

/** Wraps the app's data actions so every change is written to the change log. Call once on the client. */
export function installTracking() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const state = useStore.getState() as unknown as Record<string, unknown>;
  const wrapped: Record<string, unknown> = {};
  for (const [name, describe] of Object.entries(DESCRIBE)) {
    const fn = state[name];
    if (typeof fn !== "function") continue;
    wrapped[name] = (...args: never[]) => {
      const before = useStore.getState();
      const result = (fn as (...a: never[]) => unknown)(...args);
      if (viewing()) return result; // the admin looking at someone's app: nothing is saved or logged
      try {
        const d = describe(args as never, before, useStore.getState());
        if (d) logActivity({ action: d.action, target: d.target ?? "", detail: d.detail ?? "" }, d.key);
      } catch {
        // Never let the change log break the app.
      }
      return result;
    };
  }
  useStore.setState(wrapped as Partial<St>);
}
