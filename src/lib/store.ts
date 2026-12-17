"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useEffect, useState } from "react";
import { VANITY_ITEMS, linkedMeasures, sumMeasures, type Customer, type Estimate, type EstimatePhoto, type Line, type Measures, type PriceItem, type Section, type SectionTemplate, type SendEvent, type Settings, type Vanity } from "./types";
import { DEFAULT_SETTINGS, SEED_PRICE_ITEMS, SEED_TEMPLATES, SEED_UPGRADES, SEED_VERSION } from "./seed";

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const now = () => new Date().toISOString();

interface State {
  seedVersion: number;
  settings: Settings;
  priceItems: PriceItem[];
  templates: SectionTemplate[];
  customers: Customer[];
  estimates: Estimate[];

  // settings
  updateSettings: (patch: Partial<Settings>) => void;

  // price book
  upsertPriceItem: (item: PriceItem) => void;
  removePriceItem: (id: string) => void;
  replacePriceItems: (items: PriceItem[]) => void;
  setItemTemplates: (itemId: string, templateIds: string[]) => void;
  applyImport: (rows: { item: PriceItem; sections?: string[] }[]) => void;

  // customers
  addCustomer: (c: Omit<Customer, "id" | "createdAt">) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  removeCustomer: (id: string) => void;

  // estimates
  createEstimate: (customerId: string, jobAddress: string) => Estimate;
  updateEstimate: (id: string, patch: Partial<Estimate>) => void;
  removeEstimate: (id: string) => void;
  duplicateEstimate: (id: string) => Estimate | undefined;
  addSection: (estimateId: string, templateId: string | null, name?: string) => Section | undefined;
  updateSection: (estimateId: string, sectionId: string, patch: Partial<Section>) => void;
  removeSection: (estimateId: string, sectionId: string) => void;
  duplicateSection: (estimateId: string, sectionId: string) => void;
  setQty: (estimateId: string, sectionId: string, item: PriceItem, qty: number, linked?: (keyof Measures)[]) => void;
  setLineQty: (estimateId: string, sectionId: string, lineId: string, qty: number, linked?: (keyof Measures)[]) => void;
  setMeasure: (estimateId: string, sectionId: string, key: keyof Measures, value: number) => void;
  updateLine: (estimateId: string, sectionId: string, lineId: string, patch: Partial<Line>) => void;
  addCustomLine: (estimateId: string, sectionId: string, line: Omit<Line, "id">) => void;
  toggleNotNeeded: (estimateId: string, sectionId: string, trade: string) => void;
  /** Bathroom: save each vanity's details and fill the vanity cabinet, top, sink and faucet lines from them. */
  setVanities: (estimateId: string, sectionId: string, vanities: Vanity[]) => void;
  logEvent: (estimateId: string, ev: Omit<SendEvent, "at">) => void;
  addPhoto: (estimateId: string, photo: EstimatePhoto) => void;
  removePhoto: (estimateId: string, photoId: string) => void;

  // backup
  importAll: (data: Partial<Pick<State, "settings" | "priceItems" | "templates" | "customers" | "estimates">>) => void;
}

/**
 * Brings a saved price book up to the current seed. Only touches a book still on
 * sample prices: once a real list is imported, the owner's prices are left alone.
 * Written estimates keep their own copied prices either way.
 */
function upgradeSeed(st: State, fromVersion: number): State {
  if (!st.settings.samplePrices) return { ...st, seedVersion: SEED_VERSION };
  let { priceItems, templates } = st;
  for (const up of SEED_UPGRADES.filter((u) => u.version > fromVersion)) {
    const retired = new Set(up.retired);
    const ids = new Set(up.ids);
    const fresh = SEED_PRICE_ITEMS.filter((i) => ids.has(i.id));
    priceItems = [...priceItems.filter((i) => !retired.has(i.id) && !ids.has(i.id)), ...fresh];
    templates = templates.map((t) => {
      const seedOrder = SEED_TEMPLATES.find((x) => x.id === t.id)?.itemIds ?? [];
      const kept = t.itemIds.filter((id) => !retired.has(id));
      const want = new Set([...kept, ...seedOrder.filter((id) => ids.has(id))]);
      // Seed order first so new items sit with their trade; the owner's own additions follow.
      const ordered = seedOrder.filter((id) => want.has(id));
      return { ...t, itemIds: [...ordered, ...kept.filter((id) => !ordered.includes(id))] };
    });
    // Templates the owner redesigned are replaced whole (headings, measurements and item list).
    for (const id of up.templates ?? []) {
      const fresh = SEED_TEMPLATES.find((x) => x.id === id);
      if (fresh) templates = templates.some((t) => t.id === id) ? templates.map((t) => (t.id === id ? fresh : t)) : [...templates, fresh];
    }
  }
  return { ...st, priceItems, templates, seedVersion: SEED_VERSION };
}

const mapEstimate = (list: Estimate[], id: string, fn: (e: Estimate) => Estimate) =>
  list.map((e) => (e.id === id ? { ...fn(e), updatedAt: now() } : e));

const mapSection = (e: Estimate, sid: string, fn: (s: Section) => Section): Estimate => ({
  ...e,
  sections: e.sections.map((s) => (s.id === sid ? fn(s) : s)),
});

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      seedVersion: SEED_VERSION,
      settings: DEFAULT_SETTINGS,
      priceItems: SEED_PRICE_ITEMS,
      templates: SEED_TEMPLATES,
      customers: [],
      estimates: [],

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      upsertPriceItem: (item) =>
        set((s) => ({
          priceItems: s.priceItems.some((p) => p.id === item.id)
            ? s.priceItems.map((p) => (p.id === item.id ? item : p))
            : [...s.priceItems, item],
        })),
      removePriceItem: (id) =>
        set((s) => ({
          priceItems: s.priceItems.filter((p) => p.id !== id),
          templates: s.templates.map((t) => ({ ...t, itemIds: t.itemIds.filter((x) => x !== id) })),
        })),
      replacePriceItems: (items) => set({ priceItems: items }),
      setItemTemplates: (itemId, templateIds) =>
        set((s) => ({
          templates: s.templates.map((t) => {
            const has = t.itemIds.includes(itemId);
            const want = templateIds.includes(t.id);
            if (has === want) return t;
            return { ...t, itemIds: want ? [...t.itemIds, itemId] : t.itemIds.filter((x) => x !== itemId) };
          }),
        })),
      // Adds or updates items. Items not in the file are kept; nothing is deleted.
      applyImport: (rows) =>
        set((s) => {
          const map = new Map(s.priceItems.map((p) => [p.id, p]));
          for (const r of rows) map.set(r.item.id, r.item);
          const templates = s.templates.map((t) => {
            const ids = new Set(t.itemIds);
            for (const r of rows) {
              if (!r.sections) continue;
              const want = r.sections.some((x) => x.toLowerCase() === t.id || x.toLowerCase() === t.name.toLowerCase());
              if (want) ids.add(r.item.id);
              else ids.delete(r.item.id);
            }
            return { ...t, itemIds: [...ids] };
          });
          return { priceItems: [...map.values()], templates, settings: { ...s.settings, samplePrices: false } };
        }),

      addCustomer: (c) => {
        const cust: Customer = { ...c, id: uid(), createdAt: now() };
        set((s) => ({ customers: [cust, ...s.customers] }));
        return cust;
      },
      updateCustomer: (id, patch) =>
        set((s) => ({ customers: s.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
      removeCustomer: (id) =>
        set((s) => ({
          customers: s.customers.filter((c) => c.id !== id),
          estimates: s.estimates.filter((e) => e.customerId !== id),
        })),

      createEstimate: (customerId, jobAddress) => {
        const { settings } = get();
        const est: Estimate = {
          id: uid(),
          number: settings.nextNumber,
          customerId,
          jobAddress,
          title: "",
          status: "draft",
          sections: [],
          notes: "",
          discount: 0,
          createdAt: now(),
          updatedAt: now(),
          events: [],
        };
        set((s) => ({
          estimates: [est, ...s.estimates],
          settings: { ...s.settings, nextNumber: s.settings.nextNumber + 1 },
        }));
        return est;
      },
      updateEstimate: (id, patch) => set((s) => ({ estimates: mapEstimate(s.estimates, id, (e) => ({ ...e, ...patch })) })),
      addPhoto: (id, photo) => set((s) => ({ estimates: mapEstimate(s.estimates, id, (e) => ({ ...e, photos: [...(e.photos ?? []), photo] })) })),
      removePhoto: (id, photoId) =>
        set((s) => ({ estimates: mapEstimate(s.estimates, id, (e) => ({ ...e, photos: (e.photos ?? []).filter((p) => p.id !== photoId) })) })),
      removeEstimate: (id) => set((s) => ({ estimates: s.estimates.filter((e) => e.id !== id) })),
      duplicateEstimate: (id) => {
        const src = get().estimates.find((e) => e.id === id);
        if (!src) return;
        const copy = get().createEstimate(src.customerId, src.jobAddress);
        const sections = src.sections.map((sec) => ({
          ...sec,
          id: uid(),
          lines: sec.lines.map((l) => ({ ...l, id: uid() })),
        }));
        get().updateEstimate(copy.id, { sections, notes: src.notes, title: src.title, discount: src.discount });
        return get().estimates.find((e) => e.id === copy.id);
      },

      addSection: (estimateId, templateId, name) => {
        const tpl = templateId ? get().templates.find((t) => t.id === templateId) : undefined;
        const est = get().estimates.find((e) => e.id === estimateId);
        if (!est) return;
        const baseName = name || tpl?.name || "Custom Section";
        const sameCount = est.sections.filter((s) => s.templateId === (tpl?.id ?? undefined) && s.name.startsWith(baseName)).length;
        const section: Section = {
          id: uid(),
          templateId: tpl?.id,
          name: sameCount > 0 ? `${baseName} ${sameCount + 1}` : baseName,
          notes: "",
          lines: [],
          notNeeded: [],
        };
        set((s) => ({ estimates: mapEstimate(s.estimates, estimateId, (e) => ({ ...e, sections: [...e.sections, section] })) }));
        return section;
      },
      updateSection: (estimateId, sectionId, patch) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) => mapSection(e, sectionId, (sec) => ({ ...sec, ...patch }))),
        })),
      removeSection: (estimateId, sectionId) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) => ({ ...e, sections: e.sections.filter((x) => x.id !== sectionId) })),
        })),
      duplicateSection: (estimateId, sectionId) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) => {
            const idx = e.sections.findIndex((x) => x.id === sectionId);
            if (idx < 0) return e;
            const src = e.sections[idx];
            const copy: Section = {
              ...src,
              id: uid(),
              name: `${src.name} (copy)`,
              lines: src.lines.map((l) => ({ ...l, id: uid() })),
            };
            const sections = [...e.sections];
            sections.splice(idx + 1, 0, copy);
            return { ...e, sections };
          }),
        })),

      // Price is snapshotted from the price book the first time an item is added to a section.
      setQty: (estimateId, sectionId, item, qty, linked) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) =>
            mapSection(e, sectionId, (sec) => {
              const q = Math.max(0, Math.round(qty * 100) / 100);
              const existing = sec.lines.find((l) => l.priceItemId === item.id);
              if (existing) {
                if (q === 0) return { ...sec, lines: sec.lines.filter((l) => l.id !== existing.id) };
                return { ...sec, lines: sec.lines.map((l) => (l.id === existing.id ? { ...l, qty: q, linked, measure: undefined } : l)) };
              }
              if (q === 0) return sec;
              const line: Line = {
                id: uid(),
                priceItemId: item.id,
                trade: item.trade,
                name: item.name,
                unit: item.unit,
                unitPrice: item.unitPrice,
                taxable: item.taxable,
                qty: q,
                linked,
              };
              const group = s.templates.find((t) => t.id === sec.templateId)?.groups?.find((g) => g.itemIds.includes(item.id))?.name;
              return { ...sec, lines: [...sec.lines, line], notNeeded: sec.notNeeded.filter((t) => t !== item.trade && t !== group) };
            }),
          ),
        })),
      setVanities: (estimateId, sectionId, vanities) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) =>
            mapSection(e, sectionId, (sec) => {
              const sum = (f: (v: Vanity) => number) => Math.round(vanities.reduce((a, v) => a + (f(v) || 0), 0) * 100) / 100;
              const want: [string, number][] = [
                [VANITY_ITEMS.cabinet, sum((v) => v.length)],
                [VANITY_ITEMS.top, sum((v) => v.top)],
                [VANITY_ITEMS.sinks, sum((v) => v.sinks)],
                [VANITY_ITEMS.faucets, sum((v) => v.faucets)],
              ];
              let lines = sec.lines;
              for (const [id, qty] of want) {
                const existing = lines.find((l) => l.priceItemId === id);
                const item = s.priceItems.find((p) => p.id === id);
                if (existing) lines = qty > 0 ? lines.map((l) => (l === existing ? { ...l, qty, linked: undefined } : l)) : lines.filter((l) => l !== existing);
                else if (qty > 0 && item)
                  lines = [...lines, { id: uid(), priceItemId: id, trade: item.trade, name: item.name, unit: item.unit, unitPrice: item.unitPrice, taxable: item.taxable, qty }];
              }
              return { ...sec, vanities, lines, notNeeded: vanities.length ? sec.notNeeded.filter((t) => t !== "Vanity & Top") : sec.notNeeded };
            }),
          ),
        })),
      setLineQty: (estimateId, sectionId, lineId, qty, linked) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) =>
            mapSection(e, sectionId, (sec) => {
              const q = Math.max(0, Math.round(qty * 100) / 100);
              if (q === 0) return { ...sec, lines: sec.lines.filter((l) => l.id !== lineId) };
              return { ...sec, lines: sec.lines.map((l) => (l.id === lineId ? { ...l, qty: q, linked, measure: undefined } : l)) };
            }),
          ),
        })),
      // Changing a measurement re-adds every line that uses it (Floor + Walls...). A line whose sum would be 0 is left as it is.
      setMeasure: (estimateId, sectionId, key, value) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) =>
            mapSection(e, sectionId, (sec) => {
              const v = Math.max(0, Math.round(value * 100) / 100);
              const measures = { ...(sec.measures ?? {}), [key]: v || undefined };
              const lines = sec.lines.map((l) => {
                const keys = linkedMeasures(l);
                if (!keys.includes(key)) return l;
                const sum = sumMeasures(keys, measures, l.unit);
                return sum > 0 ? { ...l, qty: sum, linked: keys, measure: undefined } : l;
              });
              return { ...sec, measures, lines };
            }),
          ),
        })),
      updateLine: (estimateId, sectionId, lineId, patch) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) =>
            mapSection(e, sectionId, (sec) => ({
              ...sec,
              lines: sec.lines.map((l) =>
                l.id === lineId
                  ? patch.qty !== undefined && patch.qty !== l.qty
                    ? { ...l, ...patch, linked: undefined, measure: undefined } // a typed qty unlinks the chips
                    : { ...l, ...patch }
                  : l,
              ),
            })),
          ),
        })),
      addCustomLine: (estimateId, sectionId, line) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) =>
            mapSection(e, sectionId, (sec) => ({
              ...sec,
              lines: [...sec.lines, { ...line, id: uid() }],
              notNeeded: sec.notNeeded.filter((t) => t !== line.trade && t !== line.group),
            })),
          ),
        })),
      toggleNotNeeded: (estimateId, sectionId, trade) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) =>
            mapSection(e, sectionId, (sec) => ({
              ...sec,
              notNeeded: sec.notNeeded.includes(trade) ? sec.notNeeded.filter((t) => t !== trade) : [...sec.notNeeded, trade],
            })),
          ),
        })),
      logEvent: (estimateId, ev) =>
        set((s) => ({
          estimates: mapEstimate(s.estimates, estimateId, (e) => ({
            ...e,
            status: e.status === "draft" && (ev.kind === "email" || ev.kind === "text" || ev.kind === "share") ? "sent" : e.status,
            events: [...e.events, { ...ev, at: now() }],
          })),
        })),

      importAll: (data) => set((s) => ({ ...s, ...data })),
    }),
    {
      name: "story-remodeling-v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // New settings fields get their defaults when older saved data loads.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        const settings = { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) };
        // The old default was black; move it to the new blue default.
        if (settings.brandColor?.toLowerCase() === "#1c1c1e") settings.brandColor = DEFAULT_SETTINGS.brandColor;
        const saved = p.seedVersion ?? 1;
        // Version 7 made the company's phone, email and website defaults; fill them in once where left blank.
        if (saved < 7) for (const k of ["phone", "email", "website"] as const) if (!settings[k]?.trim()) settings[k] = DEFAULT_SETTINGS[k];
        const merged = { ...current, ...p, settings };
        return saved < SEED_VERSION ? upgradeSeed(merged, saved) : merged;
      },
      partialize: (s) => ({
        seedVersion: s.seedVersion,
        settings: s.settings,
        priceItems: s.priceItems,
        templates: s.templates,
        customers: s.customers,
        estimates: s.estimates,
      }),
    },
  ),
);

/** True once saved data has loaded from the device. Prevents a flash of empty content. */
export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => {
    const done = () => setH(true);
    if (useStore.persist.hasHydrated()) done();
    const unsub = useStore.persist.onFinishHydration(done);
    return unsub;
  }, []);
  return h;
}

export const useCustomer = (id?: string) => useStore((s) => s.customers.find((c) => c.id === id));
export const useEstimate = (id?: string) => useStore((s) => s.estimates.find((e) => e.id === id));
