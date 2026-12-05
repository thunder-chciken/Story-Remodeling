import type { NextRequest } from "next/server";
import { login } from "@/lib/schedule/bridge";

export const POST = (req: NextRequest) => login(req);
