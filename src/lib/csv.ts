import { TRADES, UNITS, type PriceItem, type SectionTemplate, type Trade, type Unit } from "./types";

/** Minimal RFC-4180 CSV parser (quotes, commas and newlines inside quotes). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  const t = text.replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) {
      if (ch === '"') {
        if (t[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && t[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const esc = (v: string | number | boolean) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function priceBookToCsv(items: PriceItem[], templates: SectionTemplate[]) {
  const header = ["id", "trade", "name", "unit", "price", "taxable", "active", "sections"];
  const lines = items.map((i) =>
    [i.id, i.trade, i.name, i.unit, i.unitPrice, i.taxable ? "yes" : "no", i.active ? "yes" : "no", templates.filter((t) => t.itemIds.includes(i.id)).map((t) => t.id).join(";")]
      .map(esc)
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

function matchTrade(v: string): Trade {
  const n = norm(v);
  return (TRADES.find((t) => norm(t) === n) ?? TRADES.find((t) => norm(t).startsWith(n.split(" ")[0])) ?? "Other") as Trade;
}

function matchUnit(v: string): Unit {
  const n = norm(v).replace(/\./g, "");
  const aliases: Record<string, Unit> = {
    ea: "each", each: "each", pc: "each", unit: "each",
    sf: "sq ft", sqft: "sq ft", "sq ft": "sq ft", "square foot": "sq ft", "square feet": "sq ft",
    sy: "sq yd", sqyd: "sq yd", "sq yd": "sq yd", yd2: "sq yd", "square yard": "sq yd", "square yards": "sq yd",
    lf: "lin ft", lnft: "lin ft", "lin ft": "lin ft", "linear foot": "lin ft", "linear feet": "lin ft",
    hr: "hour", hrs: "hour", hour: "hour", hours: "hour",
    day: "day", days: "day", room: "room", rooms: "room",
    job: "job", ls: "job", "lump sum": "job", allowance: "allowance", allow: "allowance",
  };
  return aliases[n] ?? (UNITS.includes(n as Unit) ? (n as Unit) : "each");
}

const yes = (v: string | undefined, dflt: boolean) => (v === undefined || v.trim() === "" ? dflt : /^(y|yes|true|1|x)$/i.test(v.trim()));

export interface ImportRow {
  item: PriceItem;
  sections?: string[];
  status: "new" | "changed" | "same";
  old?: PriceItem;
}

export interface ImportPreview {
  rows: ImportRow[];
  errors: string[];
  missing: PriceItem[]; // in the app but not in the file (kept, never auto-deleted)
}

/** Compare a CSV against the current price book. Nothing changes until the preview is applied. */
export function previewImport(text: string, current: PriceItem[]): ImportPreview {
  const rows = parseCsv(text);
  const errors: string[] = [];
  if (rows.length < 2) return { rows: [], errors: ["The file has no rows. Save your spreadsheet as CSV and try again."], missing: [] };
  const head = rows[0].map(norm);
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iId = col("id", "code", "item id", "sku");
  const iTrade = col("trade", "category", "type");
  const iName = col("name", "item", "description", "item name");
  const iUnit = col("unit", "uom", "units");
  const iPrice = col("price", "unit price", "rate", "cost", "sell price", "amount");
  const iTax = col("taxable", "tax");
  const iActive = col("active");
  const iSections = col("sections", "section", "templates");
  if (iName < 0 || iPrice < 0) {
    return { rows: [], errors: ["The file needs at least a Name (or Description) column and a Price column."], missing: [] };
  }
  const byId = new Map(current.map((c) => [c.id, c]));
  const byKey = new Map(current.map((c) => [`${norm(c.trade)}|${norm(c.name)}`, c]));
  const out: ImportRow[] = [];
  const seen = new Set<string>();
  rows.slice(1).forEach((r, n) => {
    const name = (r[iName] ?? "").trim();
    const priceRaw = (r[iPrice] ?? "").replace(/[$,\s]/g, "");
    const price = parseFloat(priceRaw);
    if (!name) return;
    if (!Number.isFinite(price) || price < 0) {
      errors.push(`Row ${n + 2}: "${name}" has no valid price (${r[iPrice] ?? "blank"}). Skipped.`);
      return;
    }
    const trade = iTrade >= 0 ? matchTrade(r[iTrade] ?? "") : "Other";
    const existing = (iId >= 0 && r[iId] && byId.get(r[iId].trim())) || byKey.get(`${norm(trade)}|${norm(name)}`);
    const fileId = iId >= 0 ? (r[iId] ?? "").trim() : "";
    const id: string = existing?.id || fileId || `${trade}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60);
    if (seen.has(id)) {
      errors.push(`Row ${n + 2}: "${name}" appears twice. The first one was kept.`);
      return;
    }
    seen.add(id);
    const item: PriceItem = {
      id,
      trade,
      name,
      unit: iUnit >= 0 ? matchUnit(r[iUnit] ?? "") : (existing?.unit ?? "each"),
      unitPrice: Math.round(price * 100) / 100,
      taxable: yes(iTax >= 0 ? r[iTax] : undefined, existing?.taxable ?? false),
      active: yes(iActive >= 0 ? r[iActive] : undefined, true),
    };
    const status: ImportRow["status"] = !existing
      ? "new"
      : existing.unitPrice !== item.unitPrice || existing.unit !== item.unit || existing.taxable !== item.taxable || existing.name !== item.name || existing.active !== item.active
        ? "changed"
        : "same";
    const sections = iSections >= 0 && r[iSections]?.trim() ? r[iSections].split(/[;|]/).map((s) => s.trim()).filter(Boolean) : undefined;
    out.push({ item, status, old: existing, sections });
  });
  const missing = current.filter((c) => !seen.has(c.id));
  return { rows: out, errors, missing };
}
