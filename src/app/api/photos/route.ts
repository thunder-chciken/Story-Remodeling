import type { NextRequest } from "next/server";
import { handle, json } from "@/lib/schedule/server/api";
import { isAdmin, memberFromRequest, newId } from "@/lib/team/server";
import { PHOTO_PATH, photos } from "@/lib/team/photos";

const MAX = 4_000_000; // the app shrinks photos to about 300 KB; Vercel takes up to ~4.5 MB

/** Who is asking: a signed-in member (their id), the admin ("admin"), or nobody. */
async function who(req: NextRequest): Promise<{ owner: string; admin: boolean } | null> {
  const me = await memberFromRequest(req);
  const admin = await isAdmin(req);
  if (me) return { owner: me.user.id, admin };
  return admin ? { owner: "admin", admin } : null;
}

const pathOf = (req: NextRequest) => {
  const p = req.nextUrl.searchParams.get("p") ?? "";
  return PHOTO_PATH.test(p) ? p : null;
};

/** Upload one photo (JPEG bytes) for ?estimate=<id>. Returns { id, path }. */
export const POST = handle(async (req) => {
  const w = await who(req);
  if (!w) return json({ error: "signed-out" }, 401);
  const estimate = req.nextUrl.searchParams.get("estimate") ?? "";
  if (!/^[\w-]{1,60}$/.test(estimate)) return json({ error: "estimate" }, 400);
  const bytes = Buffer.from(await req.arrayBuffer());
  if (!bytes.length) return json({ error: "empty" }, 400);
  if (bytes.length > MAX) return json({ error: "size", message: "That photo is too big." }, 413);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return json({ error: "type", message: "Only photos can be added." }, 415);
  const id = newId();
  const path = `${w.owner}/${estimate}/${id}.jpg`;
  await photos().put(path, bytes);
  return json({ id, path });
});

/** One photo. Members see their own; the admin sees everyone's. */
export const GET = handle(async (req) => {
  const w = await who(req);
  if (!w) return json({ error: "signed-out" }, 401);
  const p = pathOf(req);
  if (!p) return json({ error: "path" }, 400);
  if (!w.admin && !p.startsWith(`${w.owner}/`)) return json({ error: "forbidden" }, 403);
  const bytes = await photos().get(p);
  if (!bytes) return json({ error: "missing" }, 404);
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable" },
  });
});

/** Delete a photo. Members delete their own; the admin can delete any. */
export const DELETE = handle(async (req) => {
  const w = await who(req);
  if (!w) return json({ error: "signed-out" }, 401);
  const p = pathOf(req);
  if (!p) return json({ error: "path" }, 400);
  if (!w.admin && !p.startsWith(`${w.owner}/`)) return json({ error: "forbidden" }, 403);
  await photos().remove(p);
  return json({ ok: true });
});
