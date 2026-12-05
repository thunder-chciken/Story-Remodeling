import { COOKIE, json } from "@/lib/schedule/bridge";

export async function POST() {
  const res = json({ ok: true });
  res.cookies.delete(COOKIE);
  return res;
}
