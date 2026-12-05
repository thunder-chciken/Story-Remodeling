import "server-only";
import { connection, NextResponse, type NextRequest } from "next/server";
import { getStore, StorageNotConfigured } from "./store";

export { getStore };

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Wrap a schedule route so storage problems come back as a clear message instead of a crash. */
export function handle(fn: (req: NextRequest) => Promise<Response>) {
  return async (req: NextRequest) => {
    // Always read live data; never bake the schedule into the build.
    await connection();
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof StorageNotConfigured)
        return json({ error: "storage", message: e.message }, 503);
      console.error(e);
      return json(
        {
          error: "server",
          message: e instanceof Error ? e.message : "Something went wrong",
        },
        500,
      );
    }
  };
}
