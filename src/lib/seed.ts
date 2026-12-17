import type { PriceItem, SectionTemplate, Settings, Trade, Unit } from "./types";

/**
 * SAMPLE price book. These prices are placeholders so the app works out of the box.
 * Story Remodeling's real price list replaces them via Price Book > Import.
 */
type Row = [id: string, trade: Trade, name: string, unit: Unit, price: number, taxable?: boolean];

const rows: Row[] = [
  // Demolition
  ["demo-bath", "Demolition", "Bathroom demo (full gut)", "job", 1800],
  ["demo-kitchen", "Demolition", "Kitchen demo (full gut)", "job", 2800],
  // Floor & tile demo: REAL prices from the owner's tile & flooring sheet (2026-12-14)
  ["demo-tile", "Demolition", "Demo tile", "sq ft", 3],
  ["demo-carpet", "Demolition", "Demo carpet", "sq ft", 1],
  ["demo-lvp", "Demolition", "Demo LVP", "sq ft", 2],
  ["demo-sheet-vinyl", "Demolition", "Demo sheet vinyl", "sq ft", 2],
  ["demo-laminate", "Demolition", "Demo laminate", "sq ft", 3],
  ["demo-engineered", "Demolition", "Demo engineered wood", "sq ft", 3],
  ["demo-hardie", "Demolition", "Demo hardiebacker on floor", "sq ft", 0], // priced per job
  ["demo-drywall", "Demolition", "Remove drywall", "sq ft", 1.75],
  ["demo-cabinets", "Demolition", "Remove cabinets", "lin ft", 25],
  ["demo-tub", "Demolition", "Remove tub or shower", "each", 450],
  // Framing
  ["frame-wall", "Framing & Carpentry", "Frame new wall", "lin ft", 55],
  ["frame-niche", "Framing & Carpentry", "Shower niche", "each", 325],
  ["frame-blocking", "Framing & Carpentry", "Blocking for grab bars / fixtures", "each", 85],
  ["frame-subfloor", "Framing & Carpentry", "Subfloor repair", "sq ft", 8],
  ["carp-hourly", "Framing & Carpentry", "Carpentry labor", "hour", 75],
  // Plumbing: REAL prices from the owner's list (2026-12-05)
  ["plumb-faucet-drain", "Plumbing", "Faucet & drain install", "each", 150],
  ["plumb-kitchen-faucet", "Plumbing", "Kitchen faucet, drain & garbage disposal install", "each", 250],
  ["plumb-dishwasher", "Plumbing", "Dishwasher install", "each", 150],
  ["plumb-toilet", "Plumbing", "Toilet install", "each", 125],
  ["plumb-tub-freestanding", "Plumbing", "Freestanding tub drain & valve", "each", 1500],
  ["plumb-tub-freestanding-deck", "Plumbing", "Freestanding tub with deck-mount faucet", "each", 1800],
  ["plumb-angle-stops", "Plumbing", "Angle stops install", "job", 160],
  ["plumb-angle-stop-part", "Plumbing", "Angle stop", "each", 15, true],
  ["plumb-valve", "Plumbing", "Install shower or tub valve", "each", 350],
  ["plumb-diverter", "Plumbing", "Install three-way shower diverter valve", "each", 500],
  ["plumb-tub-wall", "Plumbing", "Tub install, wall mount", "each", 400],
  // Bathroom sheet (owner, 2026-12-14). Price 0 = priced per job, typed on the estimate.
  ["plumb-toilet-reset", "Plumbing", "Remove & reset toilet", "each", 125],
  ["plumb-angle-stop-each", "Plumbing", "Replace angle stops", "each", 40],
  ["plumb-second-sink", "Plumbing", "Add a second sink to a single-sink layout", "job", 0],
  ["plumb-vanity-faucet", "Plumbing", "Vanity faucet", "each", 0],
  ["plumb-service", "Plumbing", "Service call", "hour", 100],
  ["plumb-service-2", "Plumbing", "Service call, 2 men", "hour", 150],
  // Electrical
  ["elec-outlet", "Electrical", "Add GFCI outlet", "each", 185],
  ["elec-switch", "Electrical", "Add switch", "each", 145],
  ["elec-can", "Electrical", "Add recessed can light", "each", 200],
  ["elec-fixture", "Electrical", "Install light fixture", "each", 125],
  ["elec-fan", "Electrical", "Install new exhaust vent", "each", 0],
  ["elec-circuit", "Electrical", "New 20A circuit", "each", 450],
  ["elec-undercab", "Electrical", "Under-cabinet lighting", "lin ft", 35],
  ["elec-heat", "Electrical", "Heated floors", "job", 0],
  ["elec-lighted-mirror", "Electrical", "Lighted mirror", "each", 0],
  ["elec-lighted-niche", "Electrical", "Lighted niche", "each", 0],
  ["elec-lighted-vanity", "Electrical", "Lighted vanity", "each", 0],
  ["elec-misc", "Electrical", "Miscellaneous electrical", "job", 0],
  // HVAC
  ["hvac-vent", "HVAC", "Relocate / add vent", "each", 325],
  ["hvac-hood", "HVAC", "Range hood ducting", "each", 550],
  // Drywall
  ["dw-hang", "Insulation & Drywall", "Hang & finish drywall", "sq ft", 3.75],
  ["dw-cement", "Insulation & Drywall", "Cement backer board", "sq ft", 5],
  ["dw-waterproof", "Insulation & Drywall", "Waterproofing membrane", "sq ft", 4],
  ["dw-insulation", "Insulation & Drywall", "Insulation", "sq ft", 1.85],
  ["dw-patch", "Insulation & Drywall", "Drywall patch", "each", 175],
  ["dw-bath", "Insulation & Drywall", "Drywall", "job", 0],
  // Tile: REAL prices from the owner's tile & flooring sheet (2026-12-14)
  ["tile-install-std", "Tile", "Tile install, 12x24 or smaller", "sq ft", 5.25],
  ["tile-install-large", "Tile", "Tile install, larger than 12x24", "sq ft", 6.25],
  ["tile-stone", "Tile", "Natural stone / marble install", "sq ft", 10],
  ["tile-accent-wall", "Tile", "Accent wall", "sq ft", 10],
  ["tile-backsplash", "Tile", "Backsplash", "job", 1500],
  ["tile-shower-traditional", "Tile", "Traditional shower", "job", 4250],
  ["tile-shower-zero-entry", "Tile", "Zero-entry (curbless) shower", "job", 5500],
  ["tile-tub-surround", "Tile", "Tub surround", "job", 3500],
  ["tile-reglaze-tub", "Tile", "Re-glaze tub", "each", 950],
  // Tile material is quoted by the store the customer picks from: type the quote in. Shower pan is part
  // of the shower packages and grout & sealing are in the install price, so they are not separate items.
  ["tile-material", "Tile", "Tile material (store quote)", "allowance", 0, true],
  // Tile: priced per job (no set price, per the owner 2026-12-14)
  ["tile-heated-cable", "Tile", "Heated floor cable install", "sq ft", 0],
  ["tile-hardie-install", "Tile", "Hardiebacker over above-grade floor", "sq ft", 0],
  ["tile-crack-membrane", "Tile", "Crack isolation membrane", "sq ft", 0],
  ["tile-prime-grip", "Tile", "Prime Grip over existing tile", "sq ft", 0],
  ["tile-bullnose", "Tile", "Bullnose fabrication", "lin ft", 0],
  ["tile-stone-seal", "Tile", "Natural stone sealing", "sq ft", 0],
  // Flooring: REAL prices from the owner's tile & flooring sheet (2026-12-14)
  ["floor-lvp", "Flooring", "LVP install", "sq ft", 3.25],
  ["floor-laminate", "Flooring", "Laminate install", "sq ft", 3.25],
  ["floor-engineered", "Flooring", "Engineered wood install", "sq ft", 3.5],
  ["floor-sf-install", "Flooring", "Sand & finish wood, install", "sq ft", 3.5],
  ["floor-sf-finish", "Flooring", "Sand & finish wood, sand & finish", "sq ft", 3],
  ["floor-carpet", "Flooring", "Carpet install", "sq yd", 8], // priced by the yard (owner, 2026-12-14)
  // Flooring: priced per job (no set price, per the owner 2026-12-14). Standard transition strips are in the install price.
  ["floor-underlay", "Flooring", "Underlayment", "sq ft", 0, true],
  ["floor-self-level", "Flooring", "Self leveling", "sq ft", 0],
  ["floor-quarter-round", "Flooring", "Quarter round install", "lin ft", 0],
  ["floor-baseboard-rr", "Flooring", "Baseboard remove & reinstall", "lin ft", 0],
  ["floor-baseboard-new", "Flooring", "Remove & install new baseboard", "lin ft", 0],
  ["floor-transition-custom", "Flooring", "Custom transition strip", "each", 0],
  ["floor-rr-toilet", "Flooring", "Remove & reinstall toilet", "each", 0],
  ["floor-rr-sink", "Flooring", "Remove & reinstall pedestal sink", "each", 0],
  ["floor-rr-vanity", "Flooring", "Remove & reinstall freestanding vanity", "each", 0],
  ["floor-move-furniture", "Flooring", "Move furniture", "job", 0],
  ["floor-delivery", "Flooring", "Delivery / freight fee", "job", 0],
  ["floor-dump", "Flooring", "Dump fee", "job", 0],
  // Cabinets & Countertops
  ["cab-base", "Cabinets & Countertops", "Base cabinets (installed)", "lin ft", 325, true],
  ["cab-upper", "Cabinets & Countertops", "Upper cabinets (installed)", "lin ft", 275, true],
  ["cab-vanity", "Cabinets & Countertops", "Vanity cabinet (installed)", "each", 950, true],
  ["cab-hardware", "Cabinets & Countertops", "Cabinet hardware", "each", 12, true],
  ["cab-vanity-lf", "Cabinets & Countertops", "Vanity cabinet", "lin ft", 187.5],
  ["ctop-vanity", "Cabinets & Countertops", "Vanity top", "sq ft", 72],
  ["cab-vanity-sink", "Cabinets & Countertops", "Vanity sink", "each", 50],
  ["ctop-quartz", "Cabinets & Countertops", "Quartz countertop", "sq ft", 85, true],
  ["ctop-granite", "Cabinets & Countertops", "Granite countertop", "sq ft", 70, true],
  ["ctop-laminate", "Cabinets & Countertops", "Laminate countertop", "lin ft", 45, true],
  // Fixtures
  ["fix-toilet", "Fixtures & Hardware", "Toilet (allowance)", "allowance", 350, true],
  ["fix-vanity-top", "Fixtures & Hardware", "Vanity top & sink (allowance)", "allowance", 450, true],
  ["fix-faucet", "Fixtures & Hardware", "Faucet (allowance)", "allowance", 250, true],
  ["fix-shower-trim", "Fixtures & Hardware", "Shower trim kit (allowance)", "allowance", 400, true],
  ["fix-glass", "Fixtures & Hardware", "Frameless glass shower door", "each", 1650, true],
  ["fix-tub", "Fixtures & Hardware", "Bathtub (allowance)", "allowance", 900, true],
  ["fix-mirror", "Fixtures & Hardware", "Mirror / medicine cabinet", "each", 275, true],
  ["fix-accessories", "Fixtures & Hardware", "Bath accessories set", "each", 225, true],
  ["fix-grabbar", "Fixtures & Hardware", "Grab bar", "each", 125, true],
  ["fix-appliance", "Fixtures & Hardware", "Appliance install", "each", 175],
  ["bath-freestanding-swap", "Fixtures & Hardware", "Remove bathtub & install freestanding tub", "job", 0],
  // Doors, trim, windows
  ["door-interior", "Doors, Trim & Windows", "Interior door (installed)", "each", 425, true],
  ["door-pocket", "Doors, Trim & Windows", "Pocket door (installed)", "each", 950, true],
  ["trim-casing", "Doors, Trim & Windows", "Door / window casing", "lin ft", 7],
  ["trim-crown", "Doors, Trim & Windows", "Crown molding", "lin ft", 11],
  ["window-replace", "Doors, Trim & Windows", "Replace window", "each", 750, true],
  // Painting (interior)
  ["paint-walls", "Painting", "Paint walls (2 coats)", "sq ft", 1.6],
  ["paint-ceiling", "Painting", "Paint ceiling", "sq ft", 1.3],
  ["paint-trim", "Painting", "Paint trim & baseboard", "lin ft", 1.75],
  ["paint-door", "Painting", "Paint door (both sides)", "each", 95],
  ["paint-cabinets", "Painting", "Paint cabinets", "lin ft", 85],
  ["paint-room", "Painting", "Paint room (walls only, avg)", "room", 450],
  ["paint-prep", "Painting", "Surface prep & patching", "hour", 55],
  ["paint-primer", "Painting", "Prime (stain block / new drywall)", "sq ft", 0.65],
  ["paint-walls-job", "Painting", "Paint walls", "job", 0],
  ["paint-ceiling-job", "Painting", "Paint ceiling", "job", 0],
  ["paint-trim-job", "Painting", "Paint trim", "job", 0],
  ["paint-doors-job", "Painting", "Paint doors", "job", 0],
  ["paint-vanity-job", "Painting", "Paint or stain vanity", "job", 0],
  ["paint-closet-job", "Painting", "Paint closet", "job", 0],
  // Exterior
  ["ext-body", "Exterior", "Paint siding / body", "sq ft", 2.25],
  ["ext-trim", "Exterior", "Paint exterior trim & fascia", "lin ft", 3.5],
  ["ext-door", "Exterior", "Paint exterior door", "each", 175],
  ["ext-shutters", "Exterior", "Paint shutters (pair)", "each", 120],
  ["ext-powerwash", "Exterior", "Pressure wash", "sq ft", 0.3],
  ["ext-caulk", "Exterior", "Caulk & seal", "hour", 55],
  ["ext-wood", "Exterior", "Wood rot repair", "lin ft", 18],
  ["ext-deck", "Exterior", "Stain deck", "sq ft", 2.5],
  ["ext-fence", "Exterior", "Stain / paint fence", "lin ft", 6],
  // Cleanup
  ["clean-dumpster", "Cleanup & Disposal", "Dumpster", "each", 650],
  ["clean-dumpster-sm", "Cleanup & Disposal", "Small dumpster", "each", 300],
  ["clean-dumpster-md", "Cleanup & Disposal", "Medium dumpster", "each", 350],
  ["clean-dumpster-lg", "Cleanup & Disposal", "Large dumpster", "each", 450],
  ["clean-haul", "Cleanup & Disposal", "Debris haul-off", "job", 350],
  ["clean-final", "Cleanup & Disposal", "Final clean", "job", 250],
  ["clean-protect", "Cleanup & Disposal", "Floor & furniture protection", "job", 150],
  // Permits
  ["permit-building", "Permits & Fees", "Building permit", "allowance", 350],
  ["permit-trade", "Permits & Fees", "Trade permit (plumbing/electric)", "allowance", 150],
  ["fee-design", "Permits & Fees", "Design / selections meeting", "hour", 85],
];

export const SEED_PRICE_ITEMS: PriceItem[] = rows.map(([id, trade, name, unit, unitPrice, taxable]) => ({
  id,
  trade,
  name,
  unit,
  unitPrice,
  taxable: !!taxable,
  active: true,
}));

const byTrade = (...trades: Trade[]) => SEED_PRICE_ITEMS.filter((i) => trades.includes(i.trade)).map((i) => i.id);

const BATH_PLUMBING = [
  "plumb-faucet-drain", "plumb-toilet", "plumb-valve", "plumb-diverter", "plumb-tub-wall",
  "plumb-tub-freestanding", "plumb-tub-freestanding-deck", "plumb-angle-stops", "plumb-angle-stop-part",
  "plumb-service", "plumb-service-2",
];
const KITCHEN_PLUMBING = ["plumb-kitchen-faucet", "plumb-dishwasher", "plumb-angle-stops", "plumb-angle-stop-part", "plumb-service", "plumb-service-2"];
const GENERAL_PLUMBING = ["plumb-service", "plumb-service-2"];

const FLOOR_DEMO = ["demo-tile", "demo-carpet", "demo-lvp", "demo-sheet-vinyl", "demo-laminate", "demo-engineered", "demo-hardie"];
const TILE_INSTALL = ["tile-install-std", "tile-install-large", "tile-stone"];
const TILE_EXTRAS = ["tile-heated-cable", "tile-hardie-install", "tile-crack-membrane", "tile-prime-grip", "tile-bullnose", "tile-stone-seal"];
const FLOOR_EXTRAS = [
  "floor-self-level", "floor-quarter-round", "floor-baseboard-rr", "floor-baseboard-new", "floor-transition-custom",
  "floor-rr-toilet", "floor-rr-sink", "floor-rr-vanity", "floor-move-furniture", "floor-delivery", "floor-dump",
];
const KITCHEN_TILE = ["tile-backsplash", ...TILE_INSTALL, "tile-accent-wall", "tile-material", ...TILE_EXTRAS];
const WOOD_FLOORS = ["floor-lvp", "floor-laminate", "floor-engineered", "floor-sf-install", "floor-sf-finish"];

/** The owner's bathroom sheet (2026-12-14): his headings, in his order. */
const BATH_GROUPS: { name: string; itemIds: string[] }[] = [
  { name: "Shower & Tub Options", itemIds: ["tile-tub-surround", "tile-shower-traditional", "tile-shower-zero-entry", "bath-freestanding-swap"] },
  { name: "Vanity & Top", itemIds: ["cab-vanity-lf", "ctop-vanity", "cab-vanity-sink", "plumb-second-sink", "plumb-vanity-faucet"] },
  {
    name: "Plumbing",
    itemIds: ["plumb-toilet-reset", "plumb-tub-freestanding", "plumb-tub-freestanding-deck", "plumb-valve", "plumb-diverter", "plumb-tub-wall", "plumb-angle-stop-each"],
  },
  { name: "Electrical", itemIds: ["elec-can", "elec-fan", "elec-lighted-mirror", "elec-lighted-niche", "elec-heat", "elec-lighted-vanity", "elec-misc"] },
  { name: "Drywall & Painting", itemIds: ["dw-bath", "paint-walls-job", "paint-ceiling-job", "paint-trim-job", "paint-doors-job", "paint-vanity-job", "paint-closet-job"] },
  { name: "Dumpster Rental", itemIds: ["clean-dumpster-sm", "clean-dumpster-md", "clean-dumpster-lg"] },
];

/**
 * Real-price updates, in order. A device still on the sample price book applies every update newer than the
 * version it saved: retired items are removed, the listed items are replaced with the seed copy and added to the
 * sections that list them, and listed templates are replaced with the seed copy.
 */
export const SEED_UPGRADES: { version: number; retired: string[]; ids: string[]; templates?: string[] }[] = [
  {
    version: 2, // owner's plumbing list
    retired: ["plumb-roughin-bath", "plumb-roughin-kitchen", "plumb-vanity", "plumb-tub", "plumb-sink", "plumb-drain", "plumb-relocate"],
    ids: [...new Set([...BATH_PLUMBING, ...KITCHEN_PLUMBING, ...GENERAL_PLUMBING])],
  },
  {
    version: 3, // owner's tile & flooring sheet
    retired: ["tile-shower-wall", "tile-floor", "floor-hardwood", "demo-floor"],
    ids: [
      ...FLOOR_DEMO, ...TILE_INSTALL, "tile-accent-wall", "tile-backsplash", "tile-shower-traditional", "tile-shower-zero-entry",
      "tile-tub-surround", "tile-reglaze-tub", ...WOOD_FLOORS, "floor-carpet",
    ],
  },
  {
    version: 4, // owner's answers on the sheet: carpet by the yard, included items out, per-job extras in
    retired: ["tile-pan", "tile-grout", "floor-transition", "floor-baseboard"],
    ids: ["floor-carpet", "tile-material", "floor-underlay", "demo-hardie", ...TILE_EXTRAS, ...FLOOR_EXTRAS],
  },
  {
    version: 5, // owner's bathroom sheet: Bathroom Remodel shows exactly his list, under his headings
    retired: [],
    ids: BATH_GROUPS.flatMap((g) => g.itemIds),
    templates: ["bathroom"],
  },
  {
    version: 6, // owner's updated bathroom sheet: can lights $200, misc electrical, paint vanity, paint closet
    retired: [],
    ids: ["elec-can", "elec-misc", "paint-vanity-job", "paint-closet-job"],
    templates: ["bathroom"],
  },
  {
    version: 7, // no price changes: the company phone, email and website became defaults (filled in where blank)
    retired: [],
    ids: [],
  },
];

/** Bump (by adding to SEED_UPGRADES) when seed prices change so saved sample price books pick up the change. */
export const SEED_VERSION = SEED_UPGRADES[SEED_UPGRADES.length - 1].version;

export const SEED_TEMPLATES: SectionTemplate[] = [
  {
    id: "bathroom",
    name: "Bathroom Remodel",
    icon: "Bath",
    itemIds: BATH_GROUPS.flatMap((g) => g.itemIds),
    groups: BATH_GROUPS,
    measures: ["showerWalls", "showerFloor", "bathFloor", "showerCeiling", "accentWall"],
    measuresOnly: true,
    vanities: true,
  },
  {
    id: "kitchen",
    name: "Kitchen Remodel",
    icon: "CookingPot",
    itemIds: [
      "demo-kitchen", "demo-tile", "demo-lvp", "demo-sheet-vinyl", "demo-laminate", "demo-engineered", "demo-hardie", "demo-cabinets", "demo-drywall", "frame-wall", "frame-subfloor",
      ...KITCHEN_PLUMBING,
      "elec-outlet", "elec-switch", "elec-can", "elec-fixture", "elec-circuit", "elec-undercab",
      "hvac-hood", "hvac-vent",
      "dw-hang", "dw-patch",
      ...KITCHEN_TILE,
      ...WOOD_FLOORS, "floor-underlay", ...FLOOR_EXTRAS,
      "cab-base", "cab-upper", "cab-hardware", "ctop-quartz", "ctop-granite", "ctop-laminate",
      "fix-faucet", "fix-appliance",
      "trim-casing", "trim-crown", "window-replace",
      "paint-walls", "paint-ceiling", "paint-trim",
      "clean-dumpster", "clean-haul", "clean-final",
      "permit-building", "permit-trade", "fee-design",
    ],
  },
  {
    id: "interior-paint",
    name: "Interior Painting",
    icon: "PaintRoller",
    itemIds: [...byTrade("Painting").filter((id) => !id.endsWith("-job")), "dw-patch", "trim-casing", "clean-protect", "clean-final"],
  },
  {
    id: "exterior-paint",
    name: "Exterior Painting",
    icon: "Home",
    itemIds: [...byTrade("Exterior"), "window-replace", "clean-haul"],
  },
  {
    id: "flooring",
    name: "Flooring",
    icon: "Layers",
    itemIds: [...FLOOR_DEMO, "frame-subfloor", ...byTrade("Flooring"), ...TILE_INSTALL, "tile-material", ...TILE_EXTRAS, "paint-trim", "clean-haul"],
  },
  {
    id: "general",
    name: "General / Other",
    icon: "Hammer",
    itemIds: [...GENERAL_PLUMBING, "carp-hourly", "frame-wall", "dw-hang", "dw-patch", "elec-outlet", "elec-fixture", "door-interior", "trim-casing", "paint-walls", "clean-haul", "permit-building"],
  },
];

export const DEFAULT_SETTINGS: Settings = {
  companyName: "Story Remodeling",
  tagline: "Kitchens · Baths · Painting · Remodeling",
  phone: "(918) 955-6234",
  email: "jasonstory2001@yahoo.com",
  address: "",
  website: "storyremodeling.com",
  license: "",
  logoDataUrl: "",
  brandColor: "#0071e3",
  taxRatePct: 0,
  depositPct: 30,
  validDays: 30,
  terms:
    "This estimate is based on the scope described above and visible conditions at the time of the walkthrough. " +
    "Hidden damage (rot, mold, outdated wiring or plumbing) discovered during work will be reviewed with you before any added cost. " +
    "Allowances are budgets for items you select; final cost is adjusted up or down to your selections. " +
    "A deposit is due to schedule the work, with the balance due on completion. " +
    "Prices are valid for the number of days shown.",
  nextNumber: 1001,
  samplePrices: true,
  sendKey: "",
  copyTo: "mattstory2011@gmail.com, jasonstory2001@yahoo.com",
};
