export type Unit = "each" | "sq ft" | "lin ft" | "hour" | "day" | "room" | "job" | "allowance";

export const UNITS: Unit[] = ["each", "sq ft", "lin ft", "hour", "day", "room", "job", "allowance"];

export const TRADES = [
  "Demolition",
  "Framing & Carpentry",
  "Plumbing",
  "Electrical",
  "HVAC",
  "Insulation & Drywall",
  "Tile",
  "Flooring",
  "Cabinets & Countertops",
  "Fixtures & Hardware",
  "Doors, Trim & Windows",
  "Painting",
  "Exterior",
  "Cleanup & Disposal",
  "Permits & Fees",
  "Other",
] as const;

export type Trade = (typeof TRADES)[number];

/** One priced item in the master price book. unitPrice is the customer price per unit. */
export interface PriceItem {
  id: string;
  trade: Trade;
  name: string;
  unit: Unit;
  unitPrice: number;
  taxable: boolean;
  active: boolean;
}

/** A section type the estimator can add, e.g. "Bathroom Remodel". */
export interface SectionTemplate {
  id: string;
  name: string;
  icon: string; // lucide icon name
  itemIds: string[]; // price items shown by default, grouped by trade in the UI
}

/** A line on an estimate. Price, name and unit are copied (snapshotted) from the price book when added. */
export interface Line {
  id: string;
  priceItemId?: string;
  trade: Trade;
  name: string;
  unit: Unit;
  unitPrice: number;
  taxable: boolean;
  qty: number;
  /**
   * Section measurements this line is filled from (chips turned on). qty is their sum, and it follows
   * when any of them changes. Empty or missing means the qty was typed in.
   */
  linked?: (keyof Measures)[];
  /** @deprecated single link from before chips could stack; read through linkedMeasures(). */
  measure?: keyof Measures;
}

export interface Section {
  id: string;
  templateId?: string;
  name: string;
  notes: string;
  lines: Line[];
  notNeeded: Trade[]; // trades the estimator marked "not needed"
  measures?: Measures; // areas taken on site, used to fill sq ft / lin ft items
}

/** On-site measurements for a section. Areas in sq ft, perimeter in lin ft. */
export interface Measures {
  floor?: number;
  walls?: number;
  ceiling?: number;
  roof?: number;
  perimeter?: number;
}

export const MEASURES: { key: keyof Measures; label: string; unit: Unit }[] = [
  { key: "floor", label: "Floor", unit: "sq ft" },
  { key: "walls", label: "Walls", unit: "sq ft" },
  { key: "ceiling", label: "Ceiling", unit: "sq ft" },
  { key: "roof", label: "Roof", unit: "sq ft" },
  { key: "perimeter", label: "Perimeter / trim", unit: "lin ft" },
];

/**
 * The measurement an item is usually priced from, read from its name: floors, tile and floor demo use Floor,
 * walls, drywall and siding use Walls, baseboard / crown / trim use Perimeter. Items with no room measurement
 * (countertops, cabinets, casing, deck, fence) return undefined and are typed in.
 */
export function defaultMeasure(item: { unit: Unit; name: string }): keyof Measures | undefined {
  const n = item.name.toLowerCase();
  if (item.unit === "lin ft") return /baseboard|crown|trim|perimeter/.test(n) ? "perimeter" : undefined;
  if (item.unit !== "sq ft") return undefined;
  if (/ceiling/.test(n)) return "ceiling";
  if (/\broof|shingle/.test(n)) return "roof"; // \b so "waterproofing" is not a roof
  if (/wall|drywall|siding|backer|insulation|waterproof|prime|pressure wash/.test(n)) return "walls";
  if (/floor|tile|lvp|carpet|laminate|vinyl|wood|subfloor|underlay|stone|marble|grout/.test(n)) return "floor";
  return undefined;
}

/** The measurements a line is filled from, including the older single-link form. */
export const linkedMeasures = (l: Pick<Line, "linked" | "measure">): (keyof Measures)[] => l.linked ?? (l.measure ? [l.measure] : []);

/** Sum of the given measurements, e.g. Floor 500 + Walls 100 = 600. */
export const sumMeasures = (keys: (keyof Measures)[], m: Measures) => Math.round(keys.reduce((a, k) => a + (m[k] ?? 0), 0) * 100) / 100;

/** Units entered as a measurement (typed number) instead of a +/- count. */
export const isMeasured = (u: Unit) => u === "sq ft" || u === "lin ft";

export type EstimateStatus = "draft" | "sent" | "approved" | "declined";

export interface SendEvent {
  at: string;
  kind: "email" | "text" | "download" | "share";
  to?: string;
}

export interface Estimate {
  id: string;
  number: number;
  customerId: string;
  jobAddress: string;
  title: string;
  status: EstimateStatus;
  sections: Section[];
  notes: string;
  discount: number; // flat dollar discount
  createdAt: string;
  updatedAt: string;
  events: SendEvent[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface Settings {
  companyName: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  website: string;
  license: string;
  logoDataUrl: string;
  brandColor: string;
  taxRatePct: number; // applied to taxable lines
  depositPct: number;
  validDays: number;
  terms: string;
  nextNumber: number;
  samplePrices: boolean; // true until the owner imports the real price list
  sendKey: string; // optional device key matching APP_SEND_KEY on the server
}
