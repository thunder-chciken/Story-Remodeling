import "server-only";
import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextRequest } from "next/server";
import { getStore } from "@/lib/schedule/server/store";
import type { ActivityEntry, DeviceSnapshot, TeamSession, TeamUser } from "./types";

/**
 * Team accounts (invite-only, email + password) and the change log.
 *  - Supabase tables team_users / team_sessions / team_activity (supabase/schema.sql)
 *  - a JSON file in .data/team.json (local development only)
 * The admin passcode hash and cookie secret live in schedule_config via getStore().
 */

export type UserRow = TeamUser & { passwordHash?: string | null; inviteHash?: string | null; deletedAt?: string | null };
type SessionRow = TeamSession & { tokenHash: string };
export type NewActivity = Omit<ActivityEntry, "id" | "at"> & { at?: string };

interface TeamStore {
  listUsers(includeDeleted?: boolean): Promise<UserRow[]>;
  getUser(id: string): Promise<UserRow | null>;
  putUser(u: UserRow): Promise<void>;
  listSessions(activeOnly: boolean): Promise<SessionRow[]>;
  sessionByToken(tokenHash: string): Promise<SessionRow | null>;
  putSession(s: SessionRow): Promise<void>;
  endSessions(filter: { id?: string; userId?: string }, reason: string): Promise<void>;
  addActivity(list: NewActivity[]): Promise<void>;
  listActivity(opts: { limit: number; before?: number; userId?: string }): Promise<ActivityEntry[]>;
  putSnapshot(s: DeviceSnapshot, data: unknown): Promise<void>;
  listSnapshots(): Promise<DeviceSnapshot[]>;
  getSnapshot(deviceId: string): Promise<{ meta: DeviceSnapshot; data: unknown } | null>;
}

function supabaseTeam(url: string, key: string): TeamStore {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const ok = <R extends { error: unknown }>(r: R) => {
    if (r.error) throw new Error((r.error as { message?: string }).message ?? "Database error");
    return r;
  };
  type U = {
    id: string; name: string; email: string | null; password_hash: string | null; invite_hash: string | null;
    invite_expires_at: string | null; invited_at: string | null; joined_at: string | null; approved_at: string | null; created_at: string; deleted_at: string | null;
  };
  type S = {
    id: string; user_id: string; token_hash: string; device: string; place: string;
    created_at: string; last_seen_at: string; ended_at: string | null; end_reason: string | null;
  };
  const toUser = (r: U): UserRow => ({
    id: r.id, name: r.name, email: r.email ?? "", passwordHash: r.password_hash, inviteHash: r.invite_hash,
    inviteExpiresAt: r.invite_expires_at, invitedAt: r.invited_at, joinedAt: r.joined_at, approvedAt: r.approved_at, createdAt: r.created_at, deletedAt: r.deleted_at,
  });
  const toSession = (r: S): SessionRow => ({
    id: r.id, userId: r.user_id, tokenHash: r.token_hash, device: r.device, place: r.place,
    createdAt: r.created_at, lastSeenAt: r.last_seen_at, endedAt: r.ended_at, endReason: r.end_reason,
  });
  return {
    async listUsers(includeDeleted) {
      let q = db.from("team_users").select("*").order("name");
      if (!includeDeleted) q = q.is("deleted_at", null);
      return ((ok(await q).data ?? []) as U[]).map(toUser);
    },
    async getUser(id) {
      const { data } = ok(await db.from("team_users").select("*").eq("id", id).maybeSingle());
      return data ? toUser(data as U) : null;
    },
    async putUser(u) {
      ok(await db.from("team_users").upsert({
        id: u.id, name: u.name, email: u.email, password_hash: u.passwordHash ?? null, invite_hash: u.inviteHash ?? null,
        invite_expires_at: u.inviteExpiresAt ?? null, invited_at: u.invitedAt ?? null, joined_at: u.joinedAt ?? null, approved_at: u.approvedAt ?? null,
        created_at: u.createdAt, deleted_at: u.deletedAt ?? null,
      }));
    },
    async listSessions(activeOnly) {
      let q = db.from("team_sessions").select("*").order("last_seen_at", { ascending: false }).limit(200);
      if (activeOnly) q = q.is("ended_at", null);
      return ((ok(await q).data ?? []) as S[]).map(toSession);
    },
    async sessionByToken(tokenHash) {
      const { data } = ok(await db.from("team_sessions").select("*").eq("token_hash", tokenHash).maybeSingle());
      return data ? toSession(data as S) : null;
    },
    async putSession(s) {
      ok(await db.from("team_sessions").upsert({
        id: s.id, user_id: s.userId, token_hash: s.tokenHash, device: s.device, place: s.place,
        created_at: s.createdAt, last_seen_at: s.lastSeenAt, ended_at: s.endedAt ?? null, end_reason: s.endReason ?? null,
      }));
    },
    async endSessions(filter, reason) {
      let q = db.from("team_sessions").update({ ended_at: new Date().toISOString(), end_reason: reason }).is("ended_at", null);
      if (filter.id) q = q.eq("id", filter.id);
      if (filter.userId) q = q.eq("user_id", filter.userId);
      ok(await q);
    },
    async addActivity(list) {
      if (!list.length) return;
      ok(await db.from("team_activity").insert(list.map((a) => ({
        at: a.at ?? new Date().toISOString(), user_id: a.userId, user_name: a.userName, session_id: a.sessionId,
        device: a.device, place: a.place, action: a.action, target: a.target, detail: a.detail,
      }))));
    },
    async listActivity({ limit, before, userId }) {
      let q = db.from("team_activity").select("*").order("id", { ascending: false }).limit(limit);
      if (before) q = q.lt("id", before);
      if (userId) q = q.eq("user_id", userId);
      type A = { id: number; at: string; user_id: string | null; user_name: string; session_id: string | null; device: string; place: string; action: string; target: string; detail: string };
      return ((ok(await q).data ?? []) as A[]).map((r) => ({
        id: r.id, at: r.at, userId: r.user_id, userName: r.user_name, sessionId: r.session_id,
        device: r.device, place: r.place, action: r.action, target: r.target, detail: r.detail,
      }));
    },
    async putSnapshot(s, data) {
      ok(await db.from("team_snapshots").upsert({
        device_id: s.deviceId, user_id: s.userId, user_name: s.userName, device: s.device, updated_at: s.updatedAt, size: s.size, data,
      }));
    },
    async listSnapshots() {
      type R = { device_id: string; user_id: string; user_name: string; device: string; updated_at: string; size: number };
      const rows = (ok(await db.from("team_snapshots").select("device_id,user_id,user_name,device,updated_at,size").order("updated_at", { ascending: false })).data ?? []) as R[];
      return rows.map((r) => ({ deviceId: r.device_id, userId: r.user_id, userName: r.user_name, device: r.device, updatedAt: r.updated_at, size: r.size }));
    },
    async getSnapshot(deviceId) {
      type R = { device_id: string; user_id: string; user_name: string; device: string; updated_at: string; size: number; data: unknown };
      const { data } = ok(await db.from("team_snapshots").select("*").eq("device_id", deviceId).maybeSingle());
      if (!data) return null;
      const r = data as R;
      return { meta: { deviceId: r.device_id, userId: r.user_id, userName: r.user_name, device: r.device, updatedAt: r.updated_at, size: r.size }, data: r.data };
    },
  };
}

type FileDb = { users: UserRow[]; sessions: SessionRow[]; activity: ActivityEntry[]; nextId: number; snapshots?: (DeviceSnapshot & { data: unknown })[] };

function fileTeam(): TeamStore {
  const file = path.join(process.cwd(), ".data", "team.json");
  const read = (): FileDb => {
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      return { users: [], sessions: [], activity: [], nextId: 1 };
    }
  };
  const write = (db: FileDb) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(db, null, 2));
  };
  return {
    async listUsers(includeDeleted) {
      return read().users.filter((u) => includeDeleted || !u.deletedAt).sort((a, b) => a.name.localeCompare(b.name));
    },
    getUser: async (id) => read().users.find((u) => u.id === id) ?? null,
    async putUser(u) {
      const db = read();
      db.users = [...db.users.filter((x) => x.id !== u.id), u];
      write(db);
    },
    async listSessions(activeOnly) {
      return read().sessions.filter((s) => !activeOnly || !s.endedAt).sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
    },
    sessionByToken: async (h) => read().sessions.find((s) => s.tokenHash === h) ?? null,
    async putSession(s) {
      const db = read();
      db.sessions = [...db.sessions.filter((x) => x.id !== s.id), s];
      write(db);
    },
    async endSessions(filter, reason) {
      const db = read();
      const at = new Date().toISOString();
      for (const s of db.sessions)
        if (!s.endedAt && (!filter.id || s.id === filter.id) && (!filter.userId || s.userId === filter.userId)) Object.assign(s, { endedAt: at, endReason: reason });
      write(db);
    },
    async addActivity(list) {
      const db = read();
      for (const a of list) db.activity.push({ ...a, id: db.nextId++, at: a.at ?? new Date().toISOString() });
      write(db);
    },
    async listActivity({ limit, before, userId }) {
      return read()
        .activity.filter((a) => (!before || a.id < before) && (!userId || a.userId === userId))
        .sort((a, b) => b.id - a.id)
        .slice(0, limit);
    },
    async putSnapshot(s, data) {
      const db = read();
      db.snapshots = [...(db.snapshots ?? []).filter((x) => x.deviceId !== s.deviceId), { ...s, data }];
      write(db);
    },
    async listSnapshots() {
      return (read().snapshots ?? []).map(({ data: _d, ...m }) => (void _d, m)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async getSnapshot(deviceId) {
      const s = (read().snapshots ?? []).find((x) => x.deviceId === deviceId);
      if (!s) return null;
      const { data, ...meta } = s;
      return { meta, data };
    },
  };
}

let cached: TeamStore | undefined;
export function team(): TeamStore {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) cached = supabaseTeam(url, key);
  else {
    getStore(); // throws the clear "storage not connected" message on Vercel
    cached = fileTeam();
  }
  return cached;
}

// ---------- secrets & hashing ----------

export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${crypto.scryptSync(secret, salt, 32).toString("hex")}`;
}

export function checkSecret(secret: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = crypto.scryptSync(secret, salt, 32);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const newId = () => crypto.randomUUID();
export const newToken = () => crypto.randomBytes(32).toString("base64url");

// ---------- where & what device ----------

export function deviceOf(req: NextRequest): string {
  const ua = req.headers.get("user-agent") ?? "";
  const os = /iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua))
    ? "iPad"
    : /iPhone/.test(ua) ? "iPhone"
    : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Android phone" : "Android tablet")
    : /Windows/.test(ua) ? "Windows PC"
    : /Macintosh/.test(ua) ? "Mac"
    : /CrOS/.test(ua) ? "Chromebook"
    : /Linux/.test(ua) ? "Linux" : "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return browser ? `${os} · ${browser}` : os;
}

/** Approximate city from Vercel's IP location headers, e.g. "Tulsa, OK". Empty when unknown (local dev). */
export function placeOf(req: NextRequest): string {
  const dec = (v: string | null) => {
    try {
      return v ? decodeURIComponent(v) : "";
    } catch {
      return v ?? "";
    }
  };
  const city = dec(req.headers.get("x-vercel-ip-city"));
  const region = dec(req.headers.get("x-vercel-ip-country-region"));
  const country = dec(req.headers.get("x-vercel-ip-country"));
  return [city, country === "US" ? region : [region, country].filter(Boolean).join(" ")].filter(Boolean).join(", ");
}

// ---------- signed-in devices (cookie) ----------

const SESSION_COOKIE = "sr_session";
export const SESSION_COOKIE_NAME = SESSION_COOKIE;

/** Stays signed in on the device until they sign out or the admin signs the device out. */
export const sessionCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 400 * 86_400,
});

/** This device's session, approved or not (session cookie), or null. */
export async function sessionFromRequest(req: NextRequest) {
  const t = req.cookies.get(SESSION_COOKIE)?.value;
  if (!t) return null;
  const s = await team().sessionByToken(sha256(t));
  if (!s || s.endedAt) return null;
  const u = await team().getUser(s.userId);
  if (!u || u.deletedAt || !u.passwordHash) return null;
  return { user: u, session: s };
}

/** The signed-in team member for this request, or null. Accounts the admin hasn't approved yet don't count. */
export async function memberFromRequest(req: NextRequest) {
  const me = await sessionFromRequest(req);
  return me?.user.approvedAt ? me : null;
}

/** Starts a session on this device and logs it. Returns the cookie value. */
export async function startSession(req: NextRequest, user: UserRow, action: string): Promise<string> {
  const token = newToken();
  const at = new Date().toISOString();
  const session = { id: newId(), userId: user.id, tokenHash: sha256(token), device: deviceOf(req), place: placeOf(req), createdAt: at, lastSeenAt: at };
  await team().putSession(session);
  await team().addActivity([{ userId: user.id, userName: user.name, sessionId: session.id, device: session.device, place: session.place, action, target: "", detail: "" }]);
  return token;
}

export async function touchSession(req: NextRequest, s: SessionRow) {
  await team().putSession({ ...s, lastSeenAt: new Date().toISOString(), device: deviceOf(req), place: placeOf(req) || s.place });
}

export const normEmail = (e: unknown) => String(e ?? "").trim().toLowerCase().slice(0, 200);
export const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** The account an invite / new-password link belongs to, if the link is still good. */
export async function userByInvite(token: unknown) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  const h = sha256(token);
  const u = (await team().listUsers()).find((x) => x.inviteHash === h);
  if (!u || !u.inviteExpiresAt || Date.parse(u.inviteExpiresAt) < Date.now()) return null;
  return u;
}

export const clientIp = (req: NextRequest) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";

// ---------- admin ----------

const ADMIN_COOKIE = "sr_admin";
const ADMIN_HOURS = 12;

export const adminPasscodeHash = () => getStore().getConfig<string>("admin_passcode");

async function cookieSecret() {
  return getStore().initConfig("admin_cookie_secret", crypto.randomBytes(32).toString("hex"));
}

/** Cookie = expiry.signature. Tied to the passcode hash, so changing the passcode signs everyone out. */
export async function adminCookie(): Promise<{ name: string; value: string; maxAge: number }> {
  const exp = Date.now() + ADMIN_HOURS * 3600_000;
  const sig = crypto.createHmac("sha256", await cookieSecret()).update(`${exp}.${(await adminPasscodeHash()) ?? ""}`).digest("hex");
  return { name: ADMIN_COOKIE, value: `${exp}.${sig}`, maxAge: ADMIN_HOURS * 3600 };
}

export async function isAdmin(req: NextRequest): Promise<boolean> {
  const v = req.cookies.get(ADMIN_COOKIE)?.value;
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const want = crypto.createHmac("sha256", await cookieSecret()).update(`${exp}.${(await adminPasscodeHash()) ?? ""}`).digest();
  const got = Buffer.from(sig, "hex");
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

export const ADMIN_COOKIE_NAME = ADMIN_COOKIE;

/**
 * Guess limit: call before checking a password / passcode. Counts the try and returns true once
 * more than `max` tries were made in 15 minutes (the guess is then refused unchecked).
 * A correct guess calls clearTries, so only wrong guesses add up.
 */
export async function tooManyTries(key: string, max = 5): Promise<boolean> {
  return (await getStore().incr(`tries:${key}`, 15 * 60)) > max;
}
export const clearTries = (key: string) => getStore().del(`tries:${key}`);
export const clearIp = (req: NextRequest) => clearTries(`login-ip:${clientIp(req)}`);
