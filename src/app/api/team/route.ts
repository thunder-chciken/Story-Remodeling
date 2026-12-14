import { handle, json } from "@/lib/schedule/server/api";
import { team } from "@/lib/team/server";

/** Names on the sign-in screen. Logins are on once at least one user exists. */
export const GET = handle(async () => {
  const users = await team().listUsers();
  return json({ enabled: users.length > 0, users: users.map((u) => ({ id: u.id, name: u.name })) });
});
