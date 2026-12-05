"use client";

import { create } from "zustand";
import { useEffect, useState } from "react";
import type { SchedData, SchedItem } from "./types";

type Status = "idle" | "loading" | "locked" | "ready" | "offline";

interface ScheduleState {
  status: Status;
  data: SchedData | null;
  error: string;
  load: (quiet?: boolean) => Promise<void>;
  login: (passcode: string) => Promise<string | null>;
  logout: () => Promise<void>;
  saveItem: (item: SchedItem) => Promise<boolean>;
  deleteItem: (id: string) => Promise<boolean>;
  toggleDone: (item: SchedItem) => Promise<boolean>;
}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(path, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  return { res, body };
}

/** Schedule Bot data, shared by the dashboard panel and the Schedule page. Not stored on the device. */
export const useSchedule = create<ScheduleState>((set, get) => ({
  status: "idle",
  data: null,
  error: "",

  async load(quiet) {
    if (!quiet || !get().data) set({ status: get().data ? get().status : "loading" });
    try {
      const { res, body } = await call("/api/schedule/data");
      if (res.status === 401) return set({ status: "locked", data: null });
      if (!res.ok) return set({ status: "offline", error: body.message ?? body.error ?? "Schedule Bot isn't answering." });
      set({ status: "ready", error: "", data: { customers: body.customers ?? [], items: body.items ?? [], settings: body.settings ?? {} } });
    } catch {
      set({ status: get().data ? "ready" : "offline", error: "No connection." });
    }
  },

  async login(passcode) {
    const { res, body } = await call("/api/schedule/login", { method: "POST", body: JSON.stringify({ passcode }) });
    if (!res.ok) return body.error ?? "Sign-in failed";
    await get().load();
    return null;
  },

  async logout() {
    await call("/api/schedule/logout", { method: "POST" });
    set({ status: "locked", data: null });
  },

  async saveItem(item) {
    const prev = get().data;
    if (prev) {
      const items = prev.items.some((i) => i.id === item.id) ? prev.items.map((i) => (i.id === item.id ? item : i)) : [...prev.items, item];
      set({ data: { ...prev, items } });
    }
    const { res, body } = await call("/api/schedule/items", { method: "POST", body: JSON.stringify(item) }).catch(() => ({ res: { ok: false, status: 0 } as Response, body: {} }));
    if (!res.ok) {
      set({ data: prev, error: body.error ?? "Couldn't save. Try again." });
      if (res.status === 401) set({ status: "locked" });
      return false;
    }
    const saved = body as SchedItem;
    const cur = get().data;
    if (cur) set({ data: { ...cur, items: cur.items.map((i) => (i.id === saved.id ? saved : i)) } });
    return true;
  },

  async deleteItem(id) {
    const prev = get().data;
    if (prev) set({ data: { ...prev, items: prev.items.filter((i) => i.id !== id) } });
    const { res } = await call(`/api/schedule/items?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => ({ res: { ok: false } as Response }));
    if (!res.ok) set({ data: prev, error: "Couldn't delete. Try again." });
    return res.ok;
  },

  toggleDone(item) {
    const done = !item.done;
    return get().saveItem({ ...item, done, doneAt: done ? new Date().toISOString() : undefined, updatedAt: new Date().toISOString() });
  },
}));

/** Load once, then refresh every minute and whenever the app comes back to the front. */
export function useScheduleSync() {
  useEffect(() => {
    const { status, load } = useSchedule.getState();
    if (status === "idle") load();
    const tick = () => document.visibilityState === "visible" && useSchedule.getState().status === "ready" && load(true);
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
