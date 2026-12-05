import type { NextRequest } from "next/server";
import { forward } from "@/lib/schedule/bridge";

/** Customers, reminders and settings from Schedule Bot. */
export const GET = (req: NextRequest) => forward(req, "/api/data", { method: "GET" });
