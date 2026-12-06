"use client";

import { create } from "zustand";
import { useEffect, useState } from "react";
import {
  DEFAULT_SETTINGS,
  type SchedCustomer,
  type SchedData,
  type SchedItem,
} from "./types";
import { healPush, registerSW } from "./push-client";

type Status = "idle" | "loading" | "ready" | "offline";

interface ScheduleState {
  status: Status;
  data: SchedData | null;
  /** Public push key, for turning alerts on. */
  vapidKey: string;
  error: string;
  load: (quiet?: boolean) => Promise<void>;
  saveItem: (item: SchedItem) => Promise<boolean>;
  saveCustomer: (c: SchedCustomer) => Promise<boolean>;
  deleteCustomer: (id: string) => Promise<boolean>;
  deleteItem: (id: string) => Promise<boolean>;
  toggleDone: (item: SchedItem) => Promise<boolean>;
}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(path, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/** The schedule, shared by the dashboard panel and the Schedule page. Lives on the server, not the device. */
export const useSchedule = create<ScheduleState>((set, get) => ({
  status: "idle",
  data: null,
  vapidKey: "",
  error: "",

  async load(quiet) {
    if (!quiet || !get().data)
      set({ status: get().data ? get().status : "loading" });
    try {
      const { res, body } = await call("/api/schedule/data");
      if (!res.ok)
        return set({
          status: "offline",
          error: body.message ?? body.error ?? "The schedule isn't loading.",
        });
      set({
        status: "ready",
        error: "",
        vapidKey: body.status?.vapidKey ?? "",
        data: {
          customers: body.customers ?? [],
          items: body.items ?? [],
          settings: { ...DEFAULT_SETTINGS, ...body.settings },
        },
      });
    } catch {
      set({
        status: get().data ? "ready" : "offline",
        error: "No connection.",
      });
    }
  },

  async saveItem(item) {
    const prev = get().data;
    if (prev) {
      const items = prev.items.some((i) => i.id === item.id)
        ? prev.items.map((i) => (i.id === item.id ? item : i))
        : [...prev.items, item];
      set({ data: { ...prev, items } });
    }
    const { res, body } = await call("/api/schedule/items", {
      method: "POST",
      body: JSON.stringify(item),
    }).catch(() => ({ res: { ok: false, status: 0 } as Response, body: {} }));
    if (!res.ok) {
      set({ data: prev, error: body.error ?? "Couldn't save. Try again." });
      return false;
    }
    const saved = body as SchedItem;
    const cur = get().data;
    if (cur)
      set({
        data: {
          ...cur,
          items: cur.items.map((i) => (i.id === saved.id ? saved : i)),
        },
      });
    return true;
  },

  async saveCustomer(c) {
    const { res, body } = await call("/api/schedule/customers", {
      method: "POST",
      body: JSON.stringify(c),
    }).catch(() => ({ res: { ok: false } as Response, body: {} }));
    if (!res.ok) return false;
    const cur = get().data;
    if (cur)
      set({
        data: {
          ...cur,
          customers: [
            ...cur.customers.filter((x) => x.id !== c.id),
            body as SchedCustomer,
          ],
        },
      });
    return true;
  },

  async deleteCustomer(id) {
    const { res } = await call(
      `/api/schedule/customers?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ).catch(() => ({ res: { ok: false } as Response }));
    if (res.ok) {
      const cur = get().data;
      if (cur)
        set({
          data: {
            ...cur,
            customers: cur.customers.filter((c) => c.id !== id),
            items: cur.items.filter((i) => i.customerId !== id),
          },
        });
    }
    return res.ok;
  },

  async deleteItem(id) {
    const prev = get().data;
    if (prev)
      set({ data: { ...prev, items: prev.items.filter((i) => i.id !== id) } });
    const { res } = await call(
      `/api/schedule/items?id=${encodeURIComponent(id)}`,
      { method: "DELETE" },
    ).catch(() => ({ res: { ok: false } as Response }));
    if (!res.ok) set({ data: prev, error: "Couldn't delete. Try again." });
    return res.ok;
  },

  toggleDone(item) {
    const done = !item.done;
    return get().saveItem({
      ...item,
      done,
      doneAt: done ? new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    });
  },
}));

let started = false;

/** Load once, then refresh every minute and whenever the app comes back to the front. */
export function useScheduleSync() {
  useEffect(() => {
    const { status, load } = useSchedule.getState();
    if (status === "idle")
      load().then(() => {
        // Once per launch: make sure this device still gets alerts.
        if (started) return;
        started = true;
        registerSW().then(() => {
          const key = useSchedule.getState().vapidKey;
          if (key) healPush(key).catch(() => {});
        });
      });
    const tick = () => {
      if (
        document.visibilityState !== "visible" ||
        useSchedule.getState().status !== "ready"
      )
        return;
      // While the app is open it also nudges the alert check, so alerts go out even between timer runs.
      fetch("/api/schedule/tick", { method: "POST" }).catch(() => {});
      load(true);
    };
    const t = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
}

/** Current time that updates on its own, for live countdowns. */
export function useNow(everyMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}
