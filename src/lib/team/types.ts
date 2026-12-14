/** A person who can sign in to the app with their name + 4-digit PIN. */
export interface TeamUser {
  id: string;
  name: string;
  createdAt: string;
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

export const PIN_LENGTH = 4;
