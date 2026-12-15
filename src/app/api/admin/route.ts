import { handle, json } from "@/lib/schedule/server/api";
import { adminPasscodeHash, isAdmin, team } from "@/lib/team/server";

/** Admin dashboard data. Without the admin cookie, only says whether a passcode has been set. */
export const GET = handle(async (req) => {
  const hasPasscode = !!(await adminPasscodeHash());
  if (!(await isAdmin(req))) return json({ hasPasscode, signedIn: false });
  const before = Number(req.nextUrl.searchParams.get("before")) || undefined;
  const userId = req.nextUrl.searchParams.get("user") || undefined;
  const [users, sessions, activity, snapshots] = await Promise.all([
    team().listUsers(true),
    team().listSessions(true),
    team().listActivity({ limit: 300, before, userId }),
    team().listSnapshots(),
  ]);
  return json({
    hasPasscode,
    signedIn: true,
    users: users.map((u) => ({
      id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, joinedAt: u.joinedAt ?? null,
      invitedAt: u.invitedAt ?? null, inviteExpiresAt: u.inviteExpiresAt ?? null, approvedAt: u.approvedAt ?? null, deletedAt: u.deletedAt ?? null,
    })),
    sessions: sessions.map(({ tokenHash: _t, ...s }) => (void _t, s)),
    activity,
    snapshots,
  });
});
