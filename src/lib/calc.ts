import type { Estimate, Line, Section, Settings, Trade } from "./types";

/** Round to cents. Works in integer cents to avoid floating point drift. */
export const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const lineTotal = (l: Line) => cents(l.qty * l.unitPrice);

export function sectionTotals(s: Section) {
  let subtotal = 0;
  let taxable = 0;
  for (const l of s.lines) {
    if (l.qty <= 0) continue;
    const t = lineTotal(l);
    subtotal += t;
    if (l.taxable) taxable += t;
  }
  return { subtotal: cents(subtotal), taxable: cents(taxable) };
}

export function tradeTotals(s: Section) {
  const map = new Map<Trade, { total: number; count: number }>();
  for (const l of s.lines) {
    if (l.qty <= 0) continue;
    const cur = map.get(l.trade) ?? { total: 0, count: 0 };
    cur.total = cents(cur.total + lineTotal(l));
    cur.count += 1;
    map.set(l.trade, cur);
  }
  return map;
}

export function estimateTotals(e: Estimate, settings: Pick<Settings, "taxRatePct" | "depositPct">) {
  let subtotal = 0;
  let taxable = 0;
  for (const s of e.sections) {
    const t = sectionTotals(s);
    subtotal += t.subtotal;
    taxable += t.taxable;
  }
  subtotal = cents(subtotal);
  const discount = cents(Math.min(Math.max(e.discount || 0, 0), subtotal));
  // Discount reduces the taxable base proportionally.
  const taxableAfter = subtotal > 0 ? cents(taxable * ((subtotal - discount) / subtotal)) : 0;
  const tax = cents(taxableAfter * (settings.taxRatePct / 100));
  const total = cents(subtotal - discount + tax);
  const deposit = cents(total * (settings.depositPct / 100));
  return { subtotal, discount, tax, total, deposit };
}

const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const fmt0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const money = (n: number) => fmt.format(n || 0);
export const money0 = (n: number) => fmt0.format(n || 0);

export const qtyLabel = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, ""));
