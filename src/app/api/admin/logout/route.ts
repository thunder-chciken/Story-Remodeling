import { handle } from "@/lib/schedule/server/api";
import { ADMIN_COOKIE_NAME } from "@/lib/team/server";
import { NextResponse } from "next/server";

export const POST = handle(async () => {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return res;
});
