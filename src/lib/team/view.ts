"use client";

import { useStore } from "@/lib/store";
import { useTeam } from "./client";
import type { DeviceSnapshot } from "./types";

/**
 * 1) Every signed-in device sends a copy of its app data to the server as people work.
 * 2) The admin can open that copy in a browser tab, view only: it is loaded in memory, never
 *    written to the admin's own device, and nothing done there reaches the other person.
 */

const VIEW_KEY = "sr_view"; // sessionStorage: this tab is viewing someone's app
const DEVICE_KEY = "story-remodeling-device";

export type Viewing = Pick<DeviceSnapshot, "deviceId" | "userName" | "device" | "updatedAt">;

export function viewing(): Viewing | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? "null");
  } catch {
    return null;
  }
}

/** Admin: open this device's copy in this tab. Returns an error message, or null when ready. */
export async function enterView(meta: Viewing): Promise<string | null> {
  const r = await fetch(`/api/admin/snapshots?id=${encodeURIComponent(meta.deviceId)}`, { cache: "no-store" });
  if (!r.ok) return (await r.json().catch(() => ({}))).message ?? "Couldn't open that copy.";
  sessionStorage.setItem(VIEW_KEY, JSON.stringify(meta));
  return null;
}

export function exitView() {
  sessionStorage.removeItem(VIEW_KEY);
  // A fresh load brings back this device's own data.
  window.location.assign("/admin");
}

/** Called as the app opens in a viewing tab: swap in the other person's data, with saving switched off. */
export async function applyView(v: Viewing): Promise<string | null> {
  useStore.persist.setOptions({ storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } });
  const r = await fetch(`/api/admin/snapshots?id=${encodeURIComponent(v.deviceId)}`, { cache: "no-store" });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return d.message ?? (r.status === 401 ? "Your admin sign-in expired. Unlock Admin again." : "Couldn't open that copy.");
  useStore.setState(d.data);
  sessionStorage.setItem(VIEW_KEY, JSON.stringify({ ...v, updatedAt: d.meta.updatedAt }));
  return null;
}

// ---------- sending this device's copy ----------

function deviceId(userId: string) {
  let base = localStorage.getItem(DEVICE_KEY);
  if (!base) {
    base = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, base);
  }
  return `${base}_${userId.slice(0, 8)}`;
}

let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastSent = "";

async function upload() {
  const user = useTeam.getState().user;
  if (viewing() || !user || user.id === "admin") return;
  const s = useStore.getState();
  // An empty app (new device, nothing entered yet) never replaces a real copy.
  if (!s.estimates.length && !s.customers.length) return;
  const data = { seedVersion: s.seedVersion, settings: { ...s.settings, sendKey: "" }, priceItems: s.priceItems, templates: s.templates, customers: s.customers, estimates: s.estimates };
  const body = JSON.stringify({ deviceId: deviceId(user.id), data });
  if (body === lastSent) return;
  try {
    const r = await fetch("/api/team/snapshot", { method: "POST", headers: { "content-type": "application/json" }, body });
    if (r.ok) lastSent = body;
  } catch {
    // Offline: the next change or the next app open sends it.
  }
}

const soon = (ms = 15_000) => {
  clearTimeout(timer);
  timer = setTimeout(() => void upload(), ms);
};

/**
 * This device has no estimates or customers yet (a new tablet, or the app opened at a new web
 * address): load the person's newest copy from the server. Returns true when it did; the page
 * then reloads so the saved data opens the normal way. Checked once per person per device.
 */
export async function restoreIfEmpty(): Promise<boolean> {
  const user = useTeam.getState().user;
  if (viewing() || !user || user.id === "admin") return false;
  const s = useStore.getState();
  if (s.estimates.length || s.customers.length) return false;
  const flag = `sr_restore_checked_${user.id}`;
  if (localStorage.getItem(flag)) return false;
  try {
    const r = await fetch("/api/team/snapshot", { cache: "no-store" });
    if (r.status === 404) localStorage.setItem(flag, "none");
    if (!r.ok) return false;
    const { data } = (await r.json()) as { data: Record<string, unknown> & { settings?: object } };
    const state = { ...data, settings: { ...(data.settings ?? {}), sendKey: s.settings.sendKey } };
    localStorage.setItem("story-remodeling-v1", JSON.stringify({ state, version: 1 }));
    localStorage.setItem(flag, new Date().toISOString());
    window.location.reload();
    return true;
  } catch {
    return false; // offline: try again next time the app opens
  }
}

/** Start sending copies: once now, then 15 seconds after each change. */
export function startCopies() {
  if (started || viewing()) return;
  started = true;
  useStore.subscribe(() => soon());
  soon(1500);
}
