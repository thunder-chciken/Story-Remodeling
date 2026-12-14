"use client";

import { uid, useStore } from "./store";
import { useSchedule } from "./schedule/client";
import {
  DEFAULT_ALERTS,
  type ItemKind,
  type SchedCustomer,
  type SchedItem,
} from "./schedule/types";
import type {
  Customer,
  Estimate,
  EstimateStatus,
  Line,
  Measures,
  Section,
} from "./types";

/**
 * Five made-up jobs for trying the app: customers, priced estimates and schedule reminders.
 * Everything uses ids starting with "demo-" so it can be removed in one tap.
 */

const DEMO = "demo-";
const DAY = 86_400_000;

type SectionSpec = {
  templateId?: string;
  name: string;
  notes?: string;
  measures?: Measures;
  lines: [id: string, qty: number, price?: number][]; // price overrides the price book (for items priced per job)
};
type Job = {
  key: string;
  customer: Omit<Customer, "id" | "createdAt">;
  title: string;
  status: EstimateStatus;
  daysAgo: number;
  sentDaysAgo?: number;
  notes?: string;
  discount?: number;
  sections: SectionSpec[];
  reminders: {
    kind: ItemKind;
    title: string;
    inDays?: number;
    hour?: number;
    inHours?: number;
    notes?: string;
    durationMin?: number;
  }[];
};

const JOBS: Job[] = [
  {
    key: "martinez",
    customer: {
      name: "Rachel Martinez",
      phone: "(918) 555-0147",
      email: "rachel.martinez@example.com",
      address: "2814 S Birch Ave, Broken Arrow, OK 74012",
      notes: "Prefers texts. Two dogs in the backyard.",
    },
    title: "Master Bathroom Remodel",
    status: "sent",
    daysAgo: 6,
    sentDaysAgo: 3,
    notes:
      "Customer is choosing between matte black and brushed nickel fixtures.",
    sections: [
      {
        templateId: "bathroom",
        name: "Master Bathroom",
        notes: "Convert tub to walk-in shower with bench and niche.",
        measures: { floor: 96, walls: 210, ceiling: 96 },
        lines: [
          ["demo-bath", 1],
          ["demo-tub", 1],
          ["frame-niche", 1],
          ["frame-blocking", 2],
          ["plumb-valve", 1],
          ["plumb-faucet-drain", 2],
          ["plumb-toilet", 1],
          ["plumb-angle-stops", 1],
          ["plumb-angle-stop-part", 6],
          ["elec-fan", 1],
          ["elec-can", 2],
          ["dw-cement", 110],
          ["dw-waterproof", 110],
          ["tile-shower-traditional", 1],
          ["tile-install-std", 96],
          ["tile-material", 1, 1450],
          ["cab-vanity", 1],
          ["fix-vanity-top", 1],
          ["fix-faucet", 2],
          ["fix-shower-trim", 1],
          ["fix-glass", 1],
          ["fix-toilet", 1],
          ["fix-mirror", 2],
          ["paint-walls", 100],
          ["paint-ceiling", 96],
          ["clean-dumpster", 1],
          ["clean-final", 1],
          ["permit-trade", 1],
        ],
      },
    ],
    reminders: [
      {
        kind: "callback",
        title: "Call back Rachel Martinez about the bathroom estimate",
        inDays: 1,
        hour: 10,
      },
      {
        kind: "email",
        title: "Email Rachel fixture finish photos",
        inHours: 2,
      },
    ],
  },
  {
    key: "whitfield",
    customer: {
      name: "Greg Whitfield",
      phone: "(918) 555-0182",
      email: "greg.whitfield@example.com",
      address: "7410 E 91st St, Tulsa, OK 74133",
      notes: "Approved. Wants work done before Christmas guests arrive.",
    },
    title: "Kitchen Remodel",
    status: "approved",
    daysAgo: 14,
    sentDaysAgo: 11,
    discount: 500,
    notes: "$500 returning-customer discount.",
    sections: [
      {
        templateId: "kitchen",
        name: "Kitchen",
        notes: "Keep layout. New cabinets, quartz, backsplash and lighting.",
        measures: { floor: 180, walls: 320, perimeter: 54 },
        lines: [
          ["demo-kitchen", 1],
          ["demo-cabinets", 26],
          ["plumb-kitchen-faucet", 1],
          ["plumb-dishwasher", 1],
          ["elec-undercab", 18],
          ["elec-can", 6],
          ["elec-circuit", 1],
          ["hvac-hood", 1],
          ["cab-base", 16],
          ["cab-upper", 12],
          ["cab-hardware", 32],
          ["ctop-quartz", 48],
          ["tile-backsplash", 1],
          ["tile-material", 1, 240],
          ["fix-appliance", 3],
          ["paint-walls", 140],
          ["clean-dumpster", 1],
          ["clean-final", 1],
          ["permit-building", 1],
        ],
      },
      {
        templateId: "flooring",
        name: "Kitchen & Dining Floor",
        measures: { floor: 320, perimeter: 62 },
        lines: [
          ["demo-tile", 320],
          ["floor-lvp", 320],
          ["floor-underlay", 320, 1.25],
          ["floor-baseboard-new", 62, 6.5],
        ],
      },
    ],
    reminders: [
      {
        kind: "appointment",
        title: "Start-date walkthrough with Greg Whitfield",
        inDays: 3,
        hour: 9,
        durationMin: 60,
      },
      {
        kind: "task",
        title: "Order Whitfield cabinets and quartz",
        inDays: 1,
        hour: 8,
      },
    ],
  },
  {
    key: "holloway",
    customer: {
      name: "Dana Holloway",
      phone: "(918) 555-0129",
      email: "dana.holloway@example.com",
      address: "1105 N Elm Pl, Owasso, OK 74055",
      notes: "New lead from the website.",
    },
    title: "Interior Paint & Flooring",
    status: "draft",
    daysAgo: 1,
    sections: [
      {
        templateId: "interior-paint",
        name: "Interior Painting",
        notes:
          "Living room, hallway and 2 bedrooms. Ceilings white, walls Agreeable Gray.",
        measures: { walls: 1450, ceiling: 620, perimeter: 210 },
        lines: [
          ["paint-walls", 1450],
          ["paint-ceiling", 620],
          ["paint-trim", 210],
          ["paint-door", 5],
          ["paint-prep", 4],
          ["clean-protect", 1],
        ],
      },
      {
        templateId: "flooring",
        name: "Bedroom Flooring",
        measures: { floor: 280, perimeter: 120 },
        lines: [
          ["demo-carpet", 280],
          ["floor-carpet", 31.11], // 280 sq ft in sq yd
          ["floor-baseboard-rr", 120, 4],
        ],
      },
    ],
    reminders: [
      {
        kind: "appointment",
        title: "Measure & walkthrough at Dana Holloway's",
        inDays: 1,
        hour: 15,
        durationMin: 90,
      },
      {
        kind: "callback",
        title: "Call back Dana Holloway with the estimate",
        inDays: 2,
        hour: 11,
      },
    ],
  },
  {
    key: "chen",
    customer: {
      name: "Marcus Chen",
      phone: "(918) 555-0163",
      email: "marcus.chen@example.com",
      address: "4520 W Kenosha St, Jenks, OK 74037",
      notes: "Getting two other bids.",
    },
    title: "Exterior Paint & Deck",
    status: "sent",
    daysAgo: 9,
    sentDaysAgo: 6,
    sections: [
      {
        templateId: "exterior-paint",
        name: "Exterior Painting",
        notes: "Body, trim and front door. Rot repair on garage trim.",
        measures: { walls: 2400, perimeter: 380 },
        lines: [
          ["ext-powerwash", 2400],
          ["ext-caulk", 6],
          ["ext-wood", 16],
          ["ext-body", 2400],
          ["ext-trim", 380],
          ["ext-door", 1],
          ["ext-shutters", 4],
        ],
      },
      {
        name: "Deck & Fence",
        measures: { floor: 320 },
        lines: [
          ["ext-deck", 320],
          ["ext-fence", 140],
        ],
      },
    ],
    reminders: [
      {
        kind: "callback",
        title: "Call back Marcus Chen: decide on exterior bid",
        inDays: -1,
        hour: 14,
      },
    ],
  },
  {
    key: "ortiz",
    customer: {
      name: "Brenda Ortiz",
      phone: "(918) 555-0110",
      email: "brenda.ortiz@example.com",
      address: "309 S Main St, Sand Springs, OK 74063",
      notes: "Rental property. Needs it ready for new tenants.",
    },
    title: "Guest Bath Refresh",
    status: "declined",
    daysAgo: 21,
    sentDaysAgo: 18,
    notes: "Went with a cheaper option. Follow up in spring.",
    sections: [
      {
        templateId: "bathroom",
        name: "Guest Bathroom",
        notes: "Keep tub. New vanity, toilet, floor tile and paint.",
        measures: { floor: 45, walls: 160, ceiling: 45 },
        lines: [
          ["demo-sheet-vinyl", 45],
          ["plumb-toilet", 1],
          ["plumb-faucet-drain", 1],
          ["cab-vanity", 1],
          ["fix-vanity-top", 1],
          ["fix-faucet", 1],
          ["fix-toilet", 1],
          ["tile-install-std", 45],
          ["tile-material", 1, 320],
          ["elec-fixture", 1],
          ["paint-walls", 160],
          ["paint-ceiling", 45],
          ["clean-haul", 1],
        ],
      },
    ],
    reminders: [
      {
        kind: "task",
        title: "Send Brenda Ortiz a spring check-in",
        inDays: 5,
        hour: 9,
      },
    ],
  },
];

/** A whole day and hour ("tomorrow 10 AM"), or a number of hours from now rounded to 15 minutes. */
const when = (r: { inDays?: number; hour?: number; inHours?: number }) => {
  if (r.inHours != null)
    return new Date(
      Math.ceil((Date.now() + r.inHours * 3_600_000) / 900_000) * 900_000,
    ).toISOString();
  const d = new Date(Date.now() + (r.inDays ?? 0) * DAY);
  d.setHours(r.hour ?? 9, 0, 0, 0);
  return d.toISOString();
};

export const hasDemo = () =>
  useStore.getState().customers.some((c) => c.id.startsWith(DEMO));

/** Adds the five sample jobs. Returns an error message, or null when everything saved. */
export async function loadDemo(): Promise<string | null> {
  const st = useStore.getState();
  if (hasDemo()) return "Sample jobs are already loaded.";
  const prices = new Map(st.priceItems.map((p) => [p.id, p]));
  let number = st.settings.nextNumber;
  const customers: Customer[] = [];
  const estimates: Estimate[] = [];

  for (const job of JOBS) {
    const created = new Date(Date.now() - job.daysAgo * DAY).toISOString();
    const customer: Customer = {
      ...job.customer,
      id: `${DEMO}${job.key}`,
      createdAt: created,
    };
    customers.push(customer);

    const sections: Section[] = job.sections.map((s) => ({
      id: uid(),
      templateId: s.templateId,
      name: s.name,
      notes: s.notes ?? "",
      measures: s.measures,
      notNeeded: [],
      lines: s.lines.flatMap(([id, qty, price]): Line[] => {
        const p = prices.get(id);
        return p
          ? [
              {
                id: uid(),
                priceItemId: p.id,
                trade: p.trade,
                name: p.name,
                unit: p.unit,
                unitPrice: price ?? p.unitPrice,
                taxable: p.taxable,
                qty,
              },
            ]
          : [];
      }),
    }));

    const sentAt =
      job.sentDaysAgo != null
        ? new Date(Date.now() - job.sentDaysAgo * DAY).toISOString()
        : undefined;
    estimates.push({
      id: `${DEMO}est-${job.key}`,
      number: number++,
      customerId: customer.id,
      jobAddress: customer.address,
      title: job.title,
      status: job.status,
      sections,
      notes: job.notes ?? "",
      discount: job.discount ?? 0,
      createdAt: created,
      updatedAt: sentAt ?? created,
      events: sentAt ? [{ at: sentAt, kind: "email", to: customer.email }] : [],
    });
  }

  useStore.setState((s) => ({
    customers: [...customers, ...s.customers],
    estimates: [...estimates, ...s.estimates],
    settings: { ...s.settings, nextNumber: number },
  }));

  // Reminders go on the shared schedule, linked to the same customers.
  const sched = useSchedule.getState();
  const now = new Date().toISOString();
  let failed = 0;
  for (const job of JOBS) {
    const c = customers.find((x) => x.id === `${DEMO}${job.key}`)!;
    const sc: SchedCustomer = {
      id: c.id,
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      notes: c.notes,
      stage:
        job.status === "approved"
          ? "active"
          : job.status === "declined"
            ? "done"
            : job.status === "sent"
              ? "estimate"
              : "lead",
      createdAt: c.createdAt,
      updatedAt: now,
      log: [],
    };
    if (!(await sched.saveCustomer(sc))) failed++;
    for (const [i, r] of job.reminders.entries()) {
      const item: SchedItem = {
        id: `${DEMO}${job.key}-${i + 1}`,
        kind: r.kind,
        title: r.title,
        customerId: c.id,
        at: when(r),
        durationMin: r.durationMin,
        location: r.kind === "appointment" ? c.address : undefined,
        notes: r.notes,
        done: false,
        createdAt: now,
        updatedAt: now,
        alerts: DEFAULT_ALERTS[r.kind],
      };
      if (!(await sched.saveItem(item))) failed++;
    }
  }
  return failed
    ? "The jobs were added, but some reminders didn't save. Check your connection and try again."
    : null;
}

/** Removes everything loadDemo added, here and on the schedule. */
export async function removeDemo() {
  useStore.setState((s) => ({
    customers: s.customers.filter((c) => !c.id.startsWith(DEMO)),
    estimates: s.estimates.filter((e) => !e.id.startsWith(DEMO)),
  }));
  const sched = useSchedule.getState();
  await sched.load(true);
  for (const i of useSchedule.getState().data?.items ?? [])
    if (i.id.startsWith(DEMO)) await sched.deleteItem(i.id);
  for (const c of useSchedule.getState().data?.customers ?? [])
    if (c.id.startsWith(DEMO)) await sched.deleteCustomer(c.id);
}
