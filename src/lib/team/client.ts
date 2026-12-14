"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ActivityEvent } from "./types";

/** Who is signed in on this device (the sign-in itself is an httpOnly cookie the server sets). */
interface TeamState {
  user: { id: string; name: string } | null;
  /** Changes not yet sent to the server (kept if the device is offline). */
  queue: (ActivityEvent & { key: string })[];
}

export const useTeam = create<TeamState>()(
  persist(
    () => ({ user: null, queue: [] }) as TeamState,
    { name: "story-remodeling-team", partialize: (s) => ({ user: s.user, queue: s.queue }) },
  ),
);

const JSON_HEADERS = { "content-type": "application/json" };

/** Leave the app: back to the sign-in page. */
export async function goToLogin(endSession = true) {
  if (endSession) await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  useTeam.setState({ user: null, queue: [] });
  window.location.replace("/login");
}

export async function signOut() {
  await flushActivity(true);
  await goToLogin();
}

/**
 * Is this device still signed in? "pending" when the admin hasn't approved the account yet; "out" when the server says no (signed out by the admin,
 * user deleted, new password set elsewhere); "offline" when the server can't be reached,
 * so the app keeps working in the field.
 */
export async function ping(): Promise<"ok" | "out" | "pending" | "offline"> {
  try {
    const r = await fetch("/api/team/ping", { method: "POST", signal: AbortSignal.timeout(5000) });
    if (r.status === 401) return "out";
    if (r.status === 403) return "pending";
    if (!r.ok) return "offline";
    const d = await r.json();
    if (d.user) useTeam.setState({ user: d.user });
    return "ok";
  } catch {
    return "offline";
  }
}

// ---------- change log ----------

/**
 * Record a change. Rapid repeats of the same change (typing a quantity, dragging through numbers)
 * are merged into one line within 15 seconds, keeping the latest value.
 */
export function logActivity(e: Omit<ActivityEvent, "at">, key = `${e.action}|${e.target}|${e.detail}`) {
  const at = new Date().toISOString();
  useTeam.setState((s) => {
    const last = s.queue[s.queue.length - 1];
    if (last && last.key === key && Date.now() - Date.parse(last.at) < 15_000)
      return { queue: [...s.queue.slice(0, -1), { ...e, at, key }] };
    return { queue: [...s.queue, { ...e, at, key }].slice(-1000) };
  });
  scheduleFlush();
}

let timer: ReturnType<typeof setTimeout> | undefined;
let flushing = false;
function scheduleFlush() {
  clearTimeout(timer);
  timer = setTimeout(() => void flushActivity(), 4000);
}

export async function flushActivity(closing = false) {
  const { queue } = useTeam.getState();
  if (!queue.length || flushing) return;
  // Leave the newest line a moment in case more typing merges into it, unless the page is closing.
  const ready = closing ? queue : queue.filter((q) => Date.now() - Date.parse(q.at) > 3000);
  if (!ready.length) return scheduleFlush();
  flushing = true;
  try {
    const r = await fetch("/api/team/activity", {
      method: "POST",
      headers: JSON_HEADERS,
      keepalive: closing,
      body: JSON.stringify({ events: ready.map(({ key: _k, ...e }) => (void _k, e)) }),
    });
    if (r.ok || r.status === 401 || r.status === 400) {
      const sent = new Set(ready);
      useTeam.setState((s) => ({ queue: s.queue.filter((q) => !sent.has(q)) }));
    }
  } catch {
    // Offline: keep the queue and retry.
  } finally {
    flushing = false;
    if (useTeam.getState().queue.length) scheduleFlush();
  }
}
