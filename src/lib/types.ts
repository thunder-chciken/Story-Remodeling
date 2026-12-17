export type Unit = "each" | "sq ft" | "sq yd" | "lin ft" | "hour" | "day" | "room" | "job" | "allowance";

export const UNITS: Unit[] = ["each", "sq ft", "sq yd", "lin ft", "hour", "day", "room", "job", "allowance"];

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
  /** Owner-defined headings (e.g. "Shower & Tub Options") shown in place of trades, in this order. */
  groups?: { name: string; itemIds: string[] }[];
  /** Which measurements the section asks for. Default: Floor, Walls, Ceiling, Roof, Perimeter. */
  measures?: (keyof Measures)[];
  /** Measurements are for the record only: they don't fill item quantities. */
  measuresOnly?: boolean;
  /** Ask for each vanity's length, top, sinks and faucets, and fill the vanity items from them. */
  vanities?: boolean;
}

/** One vanity in a bathroom: cabinet length (lin ft), top area (sq ft), 1 or 2 sinks, and faucets. */
export interface Vanity {
  length: number;
  top: number;
  sinks: 1 | 2;
  faucets: number;
}

/** Price items the vanity details fill: cabinet by the foot, top by the sq ft, sinks and faucets each. */
export const VANITY_ITEMS = { cabinet: "cab-vanity-lf", top: "ctop-vanity", sinks: "cab-vanity-sink", faucets: "plumb-vanity-faucet" } as const;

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
  /** The template heading a custom item was added under, so it stays there. */
  group?: string;
}

export interface Section {
  id: string;
  templateId?: string;
  name: string;
  notes: string;
  lines: Line[];
  notNeeded: string[]; // trades or template headings the estimator marked "not needed"
  measures?: Measures; // areas taken on site, used to fill sq ft / lin ft items
  vanities?: Vanity[]; // bathroom: one entry per vanity
}

/** On-site measurements for a section. Areas in sq ft, perimeter in lin ft. */
export interface Measures {
  floor?: number;
  walls?: number;
  ceiling?: number;
  roof?: number;
  perimeter?: number;
  // Bathroom (owner's sheet): taken for the record, no charge on their own
  showerWalls?: number;
  showerFloor?: number;
  bathFloor?: number;
  showerCeiling?: number;
  accentWall?: number;
}

export const MEASURES: { key: keyof Measures; label: string; unit: Unit }[] = [
  { key: "floor", label: "Floor", unit: "sq ft" },
  { key: "walls", label: "Walls", unit: "sq ft" },
  { key: "ceiling", label: "Ceiling", unit: "sq ft" },
  { key: "roof", label: "Roof", unit: "sq ft" },
  { key: "perimeter", label: "Perimeter / trim", unit: "lin ft" },
  { key: "showerWalls", label: "Shower walls", unit: "sq ft" },
  { key: "showerFloor", label: "Shower floor", unit: "sq ft" },
  { key: "bathFloor", label: "Bathroom floor", unit: "sq ft" },
  { key: "showerCeiling", label: "Shower ceiling", unit: "sq ft" },
  { key: "accentWall", label: "Accent wall", unit: "sq ft" },
];

/** The measurements a section shows: its template's list, or the standard five. */
export const DEFAULT_MEASURE_KEYS: (keyof Measures)[] = ["floor", "walls", "ceiling", "roof", "perimeter"];
export const measuresFor = (tpl?: Pick<SectionTemplate, "measures">) => {
  const keys = tpl?.measures ?? DEFAULT_MEASURE_KEYS;
  return keys.map((k) => MEASURES.find((m) => m.key === k)!).filter(Boolean);
};

/**
 * The measurement an item is usually priced from, read from its name: floors, tile and floor demo use Floor,
 * walls, drywall and siding use Walls, baseboard / crown / trim use Perimeter. Items with no room measurement
 * (countertops, cabinets, casing, deck, fence) return undefined and are typed in.
 */
export function defaultMeasure(item: { unit: Unit; name: string }): keyof Measures | undefined {
  const n = item.name.toLowerCase();
  if (item.unit === "lin ft") return /baseboard|crown|trim|perimeter|quarter round/.test(n) ? "perimeter" : undefined;
  if (item.unit !== "sq ft" && item.unit !== "sq yd") return undefined;
  if (/ceiling/.test(n)) return "ceiling";
  if (/\bfloor|self.?level|crack isolation|prime grip/.test(n)) return "floor"; // before walls: "backer" / "prime" would say walls
  if (/\broof|shingle/.test(n)) return "roof"; // \b so "waterproofing" is not a roof
  if (/wall|drywall|siding|backer|insulation|waterproof|prime|pressure wash/.test(n)) return "walls";
  if (/floor|tile|lvp|carpet|laminate|vinyl|wood|subfloor|underlay|stone|marble|grout/.test(n)) return "floor";
  return undefined;
}

/** The measurements a line is filled from, including the older single-link form. */
export const linkedMeasures = (l: Pick<Line, "linked" | "measure">): (keyof Measures)[] => l.linked ?? (l.measure ? [l.measure] : []);

/** Square feet in a square yard. Carpet is priced by the yard; room measurements are in feet. */
export const SQFT_PER_SQYD = 9;

/** A measurement in the item's unit: sq ft areas become sq yd for carpet (450 sq ft = 50 sq yd). */
export const inUnit = (v: number, unit?: Unit) => Math.round((unit === "sq yd" ? v / SQFT_PER_SQYD : v) * 100) / 100;

/** Whether a measurement can fill an item of this unit (sq ft areas also fill sq yd items). */
export const measureFits = (measureUnit: Unit, itemUnit: Unit) => measureUnit === itemUnit || (itemUnit === "sq yd" && measureUnit === "sq ft");

/** Sum of the given measurements in the item's unit, e.g. Floor 500 + Walls 100 = 600 sq ft. */
export const sumMeasures = (keys: (keyof Measures)[], m: Measures, unit?: Unit) => inUnit(keys.reduce((a, k) => a + (m[k] ?? 0), 0), unit);

/** Units entered as a measurement (typed number) instead of a +/- count. */
export const isMeasured = (u: Unit) => u === "sq ft" || u === "sq yd" || u === "lin ft";

export type EstimateStatus = "draft" | "sent" | "approved" | "declined";

export interface SendEvent {
  at: string;
  kind: "email" | "text" | "download" | "share";
  to?: string;
}

/** A job photo. The picture itself is stored online; path is its address there. */
export interface EstimatePhoto {
  id: string;
  path: string;
  at: string;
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
  photos?: EstimatePhoto[];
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
  copyTo: string; // every estimate email is also sent to these addresses (comma-separated)
}
