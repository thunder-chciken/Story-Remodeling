"use client";

import { useSchedule } from "./client";
import type { SchedItem } from "./types";

const DAYS = 3;

/** 9:00 AM, `days` days from now, on this device's clock. */
function dueAt(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

async function openFollowUps(estimateId: string) {
  const st = useSchedule.getState();
  if (!st.data) await st.load(true);
  return (useSchedule.getState().data?.items ?? []).filter((i) => i.estimateId === estimateId && !i.done);
}

/**
 * After an estimate is emailed: a callback on the Schedule 3 days out that also emails `remindTo` when due.
 * Sending again moves the existing follow-up instead of adding another.
 */
export async function scheduleFollowUp(o: {
  estimateId: string;
  number: number;
  customerName: string;
  phone?: string;
  total: string;
  remindTo: string[];
}) {
  const now = new Date();
  const sentOn = now.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const title = `Follow up: ${o.customerName || "Customer"} – Estimate #${o.number}`;
  const notes = [`Estimate #${o.number} · ${o.total} · emailed ${sentOn}`, o.phone ? `Phone: ${o.phone}` : ""].filter(Boolean).join("\n");
  const [existing] = await openFollowUps(o.estimateId);
  const item: SchedItem = existing
    ? { ...existing, title, notes, at: dueAt(DAYS), remindTo: o.remindTo }
    : {
        id: crypto.randomUUID(),
        kind: "callback",
        title,
        at: dueAt(DAYS),
        notes,
        done: false,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        alerts: [0],
        estimateId: o.estimateId,
        remindTo: o.remindTo,
      };
  return useSchedule.getState().saveItem(item);
}

/** An estimate was marked Approved or Declined: its follow-ups are done. */
export async function closeFollowUps(estimateId: string) {
  const open = await openFollowUps(estimateId);
  const now = new Date().toISOString();
  for (const it of open) await useSchedule.getState().saveItem({ ...it, done: true, doneAt: now });
}
