import { handle, json } from "@/lib/schedule/server/api";
import { checkSecret, clearTries, deviceOf, newId, newToken, placeOf, sha256, team, tooManyTries } from "@/lib/team/server";
import { PIN_LENGTH } from "@/lib/team/types";

export const POST = handle(async (req) => {
  const { userId, pin } = (await req.json()) as { userId?: string; pin?: string };
  const user = userId ? await team().getUser(String(userId)) : null;
  if (!user || user.deletedAt) return json({ error: "user", message: "That user no longer exists." }, 404);
  if (await tooManyTries(`pin:${user.id}`)) return json({ error: "locked", message: "Too many wrong PINs. Wait 15 minutes and try again." }, 429);
  if (typeof pin !== "string" || pin.length !== PIN_LENGTH || !checkSecret(pin, user.pinHash))
    return json({ error: "pin", message: "Wrong PIN." }, 401);
  await clearTries(`pin:${user.id}`);

  const token = newToken();
  const at = new Date().toISOString();
  const session = { id: newId(), userId: user.id, tokenHash: sha256(token), device: deviceOf(req), place: placeOf(req), createdAt: at, lastSeenAt: at };
  await team().putSession(session);
  await team().addActivity([{ userId: user.id, userName: user.name, sessionId: session.id, device: session.device, place: session.place, action: "Signed in", target: "", detail: "" }]);
  return json({ token, user: { id: user.id, name: user.name } });
});
