/** A person who can use the app. They join through an invite link the admin sends them. */
export interface TeamUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  /** When they opened their invite and created a password (null = invite not used yet). */
  joinedAt?: string | null;
  /** When the admin approved the account. A new-password link keeps it; new people start without it. */
  approvedAt?: string | null;
  /** When the latest invite / new-password link was made, and when it stops working. */
  invitedAt?: string | null;
  inviteExpiresAt?: string | null;
}

/** One signed-in device. */
export interface TeamSession {
  id: string;
  userId: string;
  device: string; // "iPad · Safari"
  place: string; // "Tulsa, OK" (from the internet address; approximate)
  createdAt: string;
  lastSeenAt: string;
  endedAt?: string | null;
  endReason?: string | null;
}

/** One line of the change log. */
export interface ActivityEntry {
  id: number;
  at: string;
  userId: string | null;
  userName: string;
  sessionId: string | null;
  device: string;
  place: string;
  action: string; // "Set quantity"
  target: string; // "Estimate #1008 · Matt 2"
  detail: string; // "Demo tile: 600 sq ft"
}

/** What the app sends for each change; the server adds who, where and which device. */
export interface ActivityEvent {
  at: string;
  action: string;
  target: string;
  detail: string;
}

/** The latest copy of one device's app data (estimates, customers, price book, settings). */
export interface DeviceSnapshot {
  deviceId: string;
  userId: string;
  userName: string;
  device: string; // "iPad · Safari"
  updatedAt: string;
  size: number; // bytes
}

export const PASSWORD_MIN = 8;
export const INVITE_DAYS = 7;
