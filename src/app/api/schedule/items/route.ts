import type { NextRequest } from "next/server";
import { forward, json } from "@/lib/schedule/bridge";

/** Save (create or edit) one reminder/appointment in Schedule Bot. */
export async function POST(req: NextRequest) {
  const body = await req.text();
  if (body.length > 20_000) return json({ error: "Too large" }, 413);
  return forward(req, "/api/items", { method: "POST", body });
}

/** Delete one reminder/appointment in Schedule Bot. */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id || !/^[\w-]{6,64}$/.test(id)) return json({ error: "id required" }, 400);
  return forward(req, `/api/items?id=${encodeURIComponent(id)}`, { method: "DELETE" });
}
