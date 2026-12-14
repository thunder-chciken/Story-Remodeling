"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ActivityEvent } from "./types";

/** Who is signed in on this device. */
interface TeamState {
  token: string | null;
  user: { id: string; name: string } | null;
  /** Changes not yet sent to the server (kept if the device is offline). */
  queue: (ActivityEvent & { key: string })[];
  setSession: (token: string | null, user: { id: string; name: string } | null) => void;
}

export const useTeam = create<TeamState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      queue: [],
      setSession: (token, user) => set({ token, user }),
    }),
    { name: "story-remodeling-team" },
  ),
);

const authHeaders = (): Record<string, string> => {
  const t = useTeam.getState().token;
  return t ? { authorization: `Bearer ${t}`, "content-type": "application/json" } : { "content-type": "application/json" };
};

export async function fetchTeam(): Promise<{ enabled: boolean; users: { id: string; name: string }[] }> {
  const r = await fetch("/api/team", { cache: "no-store" });
  if (!r.ok) throw new Error("team");
  return r.json();
}

export async function signIn(userId: string, pin: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const r = await fetch("/api/team/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId, pin }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, message: d.message ?? "Couldn't sign in. Check the internet connection." };
  useTeam.getState().setSession(d.token, d.user);
  return { ok: true };
}

export async function signOut() {
  await flushActivity();
  await fetch("/api/team/logout", { method: "POST", headers: authHeaders() }).catch(() => {});
  useTeam.getState().setSession(null, null);
}

/** Returns false only when the server says this device is no longer signed in (deleted user, signed out by admin). */
export async function ping(): Promise<boolean> {
  if (!useTeam.getState().token) return true;
  try {
    const r = await fetch("/api/team/ping", { method: "POST", headers: authHeaders() });
    if (r.status === 401) {
      useTeam.getState().setSession(null, null);
      return false;
    }
    if (r.ok) {
      const d = await r.json();
      if (d.user) useTeam.setState({ user: d.user });
    }
  } catch {
    // Offline: keep working; try again later.
  }
  return true;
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
  const { queue, token } = useTeam.getState();
  if (!queue.length || flushing) return;
  // Leave the newest line a moment in case more typing merges into it, unless the page is closing.
  const ready = closing ? queue : queue.filter((q) => Date.now() - Date.parse(q.at) > 3000);
  if (!ready.length) return scheduleFlush();
  flushing = true;
  try {
    const r = await fetch("/api/team/activity", {
      method: "POST",
      headers: authHeaders(),
      keepalive: closing,
      body: JSON.stringify({ token, events: ready.map(({ key: _k, ...e }) => (void _k, e)) }),
    });
    if (r.ok || r.status === 401 || r.status === 400) {
      const sent = new Set(ready);
      useTeam.setState((s) => ({ queue: s.queue.filter((q) => !sent.has(q)) }));
    }
    if (r.status === 401) useTeam.getState().setSession(null, null);
  } catch {
    // Offline: keep the queue and retry.
  } finally {
    flushing = false;
    if (useTeam.getState().queue.length) scheduleFlush();
  }
}
