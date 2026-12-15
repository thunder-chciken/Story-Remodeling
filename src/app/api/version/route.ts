import { connection, NextResponse } from "next/server";

/** The live version's ID. Open apps compare it with their own to offer a refresh (UpdateBar). */
export async function GET() {
  await connection(); // answer every request fresh, never a saved copy
  return NextResponse.json({ version: process.env.APP_VERSION ?? "dev" }, { headers: { "cache-control": "no-store" } });
}
