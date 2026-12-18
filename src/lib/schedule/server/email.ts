import "server-only";
import type { Item } from "../types";

const APP_URL = process.env.APP_URL || "https://storyestimates.com";

const esc = (t: string) => t.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);

/** Emails a due estimate follow-up to the people on it (Resend, same settings as estimate emails). */
export async function emailFollowUp(it: Item) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || !it.remindTo?.length) return false;
  const link = `${APP_URL}/schedule?item=${encodeURIComponent(it.id)}`;
  const lines = [
    `Time to follow up: ${it.title.replace(/^Follow up:\s*/i, "")}.`,
    "",
    ...(it.notes ? it.notes.split("\n") : []),
    "",
    "It hasn't been marked Approved or Declined yet.",
    "When you've talked to them, mark the estimate Approved or Declined, or check off this follow-up, and the reminders stop.",
    "",
    `Open it: ${link}`,
  ];
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c1c1e">${lines
    .map((l) => (l ? esc(l) : "&nbsp;"))
    .join("<br>")
    .replace(esc(`Open it: ${link}`), `<a href="${link}" style="color:#0071e3;font-weight:600">Open the follow-up</a>`)}</div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: it.remindTo, subject: it.title.slice(0, 200), text: lines.join("\n"), html }),
  });
  if (!res.ok) console.error("[follow-up email]", res.status, await res.text().catch(() => ""));
  return res.ok;
}
