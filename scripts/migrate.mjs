// Sets up the database before each Vercel build: creates the tables (supabase/schema.sql) and,
// on production, the every-minute alert timer (supabase/cron.sql). Safe to run again and again.
// Skipped when no database is connected (local development uses a file in .data/ instead).
import fs from "node:fs";
import pg from "pg";

// The pooled address works from Vercel's build machines; the direct one is the fallback.
const urls = [
  process.env.POSTGRES_URL,
  process.env.POSTGRES_URL_NON_POOLING,
].filter(Boolean);
if (!urls.length) {
  console.log("[migrate] No database connected; skipping.");
  process.exit(0);
}

let client;
for (const url of urls) {
  // Supabase adds sslmode to the address; we set SSL ourselves.
  const u = new URL(url);
  u.searchParams.delete("sslmode");
  const connectionString = u.toString();
  const c = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  try {
    await c.connect();
    client = c;
    break;
  } catch (e) {
    console.warn("[migrate] Couldn't connect:", e.message);
  }
}

try {
  if (!client) throw new Error("no connection");
  await client.query(fs.readFileSync("supabase/schema.sql", "utf8"));
  console.log("[migrate] Tables ready.");

  const host =
    process.env.VERCEL_ENV === "production" &&
    process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (host) {
    const sql = fs
      .readFileSync("supabase/cron.sql", "utf8")
      .replaceAll("{{APP_URL}}", `https://${host}`);
    await client.query(sql);
    console.log(`[migrate] Alert timer points at https://${host}.`);
  }
} catch (e) {
  // Don't block the deploy; the app shows a clear message if the database isn't ready.
  console.error("[migrate] Database setup failed:", e.message);
} finally {
  await client?.end().catch(() => {});
}
