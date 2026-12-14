import { handle, json } from "@/lib/schedule/server/api";
import { getStore } from "@/lib/schedule/server/store";
import { adminCookie, adminPasscodeHash, checkSecret, clearTries, hashSecret, tooManyTries } from "@/lib/team/server";
import { NextResponse } from "next/server";

const valid = (p: unknown): p is string => typeof p === "string" && /^\d{4,12}$/.test(p);

/**
 * Admin sign-in. The very first time (no passcode saved yet) this sets the passcode instead:
 * it is typed by the owner on the admin page and saved only as a salted hash.
 */
export const POST = handle(async (req) => {
  const { passcode } = (await req.json()) as { passcode?: string };
  const stored = await adminPasscodeHash();

  if (!stored) {
    if (!valid(passcode)) return json({ error: "passcode", message: "Use 4 to 12 digits." }, 400);
    const saved = await getStore().initConfig("admin_passcode", hashSecret(passcode));
    if (!checkSecret(passcode, saved)) return json({ error: "passcode", message: "A passcode was already set. Sign in with it." }, 409);
  } else {
    if (await tooManyTries("admin")) return json({ error: "locked", message: "Too many wrong tries. Wait 15 minutes and try again." }, 429);
    if (!valid(passcode) || !checkSecret(passcode, stored)) return json({ error: "passcode", message: "Wrong passcode." }, 401);
    await clearTries("admin");
  }

  const c = await adminCookie();
  const res = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(c.name, c.value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: c.maxAge });
  return res;
});
