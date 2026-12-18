"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, Copy, Eye, KeyRound, LogOut, Mail, MapPin, MonitorSmartphone, RefreshCw, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import type { ActivityEntry, DeviceSnapshot, TeamSession } from "@/lib/team/types";
import { enterView } from "@/lib/team/view";
import { INVITE_DAYS } from "@/lib/team/types";
import { useStore } from "@/lib/store";

type AdminUser = {
  id: string; name: string; email: string; createdAt: string; joinedAt: string | null;
  invitedAt: string | null; inviteExpiresAt: string | null; approvedAt: string | null; deletedAt: string | null;
};
type Data = { hasPasscode: boolean; signedIn: boolean; users?: AdminUser[]; sessions?: TeamSession[]; activity?: ActivityEntry[]; snapshots?: DeviceSnapshot[] };
type Tab = "changes" | "devices" | "users";

const api = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, d };
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const day = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};
const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  return `${day(iso)} ${time(iso)}`;
};

export default function AdminPage() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("changes");
  const [userFilter, setUserFilter] = useState("");
  const [more, setMore] = useState<ActivityEntry[]>([]);
  const [noMore, setNoMore] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(
    () =>
      api(`/api/admin${userFilter ? `?user=${encodeURIComponent(userFilter)}` : ""}`).then((r) => {
        setNow(Date.now());
        if (r.ok) {
          setData(r.d);
          setError("");
        } else setError(r.d.message ?? "Couldn't reach the server.");
      }),
    [userFilter],
  );

  useEffect(() => void load(), [load]);

  const changeFilter = (v: string) => {
    setMore([]);
    setNoMore(false);
    setUserFilter(v);
  };

  // Keep the dashboard current while it's open.
  useEffect(() => {
    if (!data?.signedIn) return;
    const id = setInterval(() => void load(), 20_000);
    return () => clearInterval(id);
  }, [data?.signedIn, load]);

  if (!data) return <Center>{error ? <p className="text-[19px] text-red">{error}</p> : <p className="text-[19px] text-label-2">Loading…</p>}</Center>;
  if (!data.signedIn) return <Passcode firstTime={!data.hasPasscode} onDone={load} />;

  const users = data.users ?? [];
  const active = users.filter((u) => !u.deletedAt);
  const waiting = active.filter((u) => u.joinedAt && !u.approvedAt).length;
  const nameOf = (id: string) => users.find((u) => u.id === id)?.name ?? "Deleted user";
  const activity = [...(data.activity ?? []), ...more];

  const loadMore = async () => {
    const last = activity[activity.length - 1];
    if (!last) return;
    const r = await api(`/api/admin?before=${last.id}${userFilter ? `&user=${encodeURIComponent(userFilter)}` : ""}`);
    if (r.ok) {
      setMore((m) => [...m, ...(r.d.activity ?? [])]);
      if (!r.d.activity?.length) setNoMore(true);
    }
  };

  return (
    <main className="pt-safe min-h-dvh bg-bg pb-16">
      <header className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 pt-6 pb-4 md:px-8">
        <Link href="/" className="tap flex items-center gap-1 text-[17px] font-medium text-blue">
          <ChevronLeft size={22} /> Back to app
        </Link>
        <div className="flex-1" />
        <button onClick={() => void load()} className="tap flex items-center gap-1.5 rounded-full bg-card px-4 py-2 text-[16px] font-medium ring-1 ring-sep">
          <RefreshCw size={18} /> Refresh
        </button>
        <button
          onClick={async () => {
            await api("/api/admin/logout", { method: "POST" });
            void load();
          }}
          className="tap flex items-center gap-1.5 rounded-full bg-card px-4 py-2 text-[16px] font-medium ring-1 ring-sep"
        >
          <LogOut size={18} /> Lock
        </button>
      </header>

      <div className="mx-auto max-w-5xl px-4 md:px-8">
        <h1 className="mb-1 flex items-center gap-2 text-[34px] font-bold">
          <ShieldCheck size={32} className="text-accent" /> Admin
        </h1>
        <p className="mb-5 text-[17px] text-label-2">
          {active.length} {active.length === 1 ? "user" : "users"} · {data.sessions?.length ?? 0} signed-in {data.sessions?.length === 1 ? "device" : "devices"}
        </p>
        {waiting > 0 && tab !== "users" && (
          <button onClick={() => setTab("users")} className="tap mb-5 w-full rounded-2xl bg-orange/15 px-4 py-3 text-left text-[17px] font-semibold text-[#b25e00]">
            {waiting} {waiting === 1 ? "person is" : "people are"} waiting for your approval. Tap to review.
          </button>
        )}

        <div className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-[#e3e3e8] p-1" role="tablist">
          {(
            [
              ["changes", "Changes"],
              ["devices", "Signed in"],
              ["users", "Users"],
            ] as [Tab, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`tap rounded-xl py-3 text-[17px] font-semibold ${tab === k ? "bg-card shadow-sm" : "text-label-2"}`}
            >
              {label}
              {k === "users" && waiting > 0 && <span className="ml-2 rounded-full bg-orange px-2 py-0.5 text-[14px] text-white">{waiting}</span>}
            </button>
          ))}
        </div>

        {error && <p className="mb-4 text-[17px] text-red">{error}</p>}

        {tab === "changes" && (
          <Changes activity={activity} users={users} userFilter={userFilter} setUserFilter={changeFilter} loadMore={loadMore} noMore={noMore || activity.length < 300} />
        )}
        {tab === "devices" && <Devices sessions={data.sessions ?? []} nameOf={nameOf} reload={load} now={now} />}
        {tab === "users" && <Users users={users} sessions={data.sessions ?? []} snapshots={data.snapshots ?? []} reload={load} now={now} />}
      </div>
    </main>
  );
}

// ---------- passcode ----------

function Passcode({ firstTime, onDone }: { firstTime: boolean; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firstTime && code !== again) return setMsg("The two passcodes don't match.");
    setBusy(true);
    const r = await api("/api/admin/login", { method: "POST", body: JSON.stringify({ passcode: code }) });
    setBusy(false);
    if (r.ok) onDone();
    else {
      setMsg(r.d.message ?? "Couldn't sign in.");
      setCode("");
      setAgain("");
    }
  };

  const input = "h-16 w-full rounded-2xl bg-card px-5 text-center text-[28px] tracking-[0.4em] ring-1 ring-sep outline-none focus:ring-2 focus:ring-accent";
  return (
    <Center>
      <form onSubmit={submit} className="w-full max-w-sm">
        <ShieldCheck size={48} className="mx-auto mb-3 text-accent" />
        <h1 className="mb-1 text-center text-[30px] font-bold">{firstTime ? "Set admin passcode" : "Admin"}</h1>
        <p className="mb-6 text-center text-[17px] text-label-2">
          {firstTime ? "Choose the passcode for this dashboard (4 to 12 digits). Only you should know it." : "Enter the admin passcode."}
        </p>
        <input
          aria-label="Passcode"
          type="password"
          inputMode="numeric"
          autoComplete={firstTime ? "new-password" : "current-password"}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 12))}
          className={input}
        />
        {firstTime && (
          <input
            aria-label="Passcode again"
            placeholder="Type it again"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            value={again}
            onChange={(e) => setAgain(e.target.value.replace(/\D/g, "").slice(0, 12))}
            className={`${input} mt-3 placeholder:text-[17px] placeholder:tracking-normal`}
          />
        )}
        <p className="mt-3 min-h-6 text-center text-[17px] font-semibold text-red" role="alert">
          {msg}
        </p>
        <button disabled={busy || code.length < 4} className="tap mt-2 h-14 w-full rounded-2xl bg-accent text-[19px] font-semibold text-white disabled:opacity-40">
          {firstTime ? "Save passcode" : "Unlock"}
        </button>
        <Link href="/" className="mt-5 block text-center text-[17px] text-blue">
          Back to app
        </Link>
      </form>
    </Center>
  );
}

// ---------- changes ----------

function Changes({
  activity,
  users,
  userFilter,
  setUserFilter,
  loadMore,
  noMore,
}: {
  activity: ActivityEntry[];
  users: AdminUser[];
  userFilter: string;
  setUserFilter: (v: string) => void;
  loadMore: () => void;
  noMore: boolean;
}) {
  const groups = useMemo(() => {
    const out: { day: string; rows: ActivityEntry[] }[] = [];
    for (const a of activity) {
      const d = day(a.at);
      if (out[out.length - 1]?.day !== d) out.push({ day: d, rows: [] });
      out[out.length - 1].rows.push(a);
    }
    return out;
  }, [activity]);

  return (
    <section>
      <label className="mb-4 flex items-center gap-3 text-[17px]">
        <span className="text-label-2">Show</span>
        <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className="h-12 flex-1 rounded-xl bg-card px-3 text-[17px] ring-1 ring-sep md:flex-none md:min-w-64">
          <option value="">Everyone</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
              {u.deletedAt ? " (deleted)" : ""}
            </option>
          ))}
        </select>
      </label>

      {!activity.length && <Empty>No changes yet. Every change made in the app will show here.</Empty>}

      {groups.map((g) => (
        <div key={g.day + g.rows[0].id} className="mb-6">
          <h2 className="mb-2 px-1 text-[15px] font-semibold tracking-wide text-label-2 uppercase">{g.day}</h2>
          <ul className="overflow-hidden rounded-2xl bg-card">
            {g.rows.map((a) => (
              <li key={a.id} className="flex gap-4 border-b border-sep px-4 py-3.5 last:border-0">
                <span className="w-20 shrink-0 pt-0.5 text-[15px] text-label-2 tabular-nums">{time(a.at)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[17px] leading-snug">
                    <b>{a.userName}</b> · {a.action}
                    {a.target && <span className="text-label-2"> · {a.target}</span>}
                  </p>
                  {a.detail && <p className="mt-0.5 text-[17px] leading-snug">{a.detail}</p>}
                  {(a.device || a.place) && <p className="mt-1 text-[14px] text-label-3">{[a.device, a.place].filter(Boolean).join(" · ")}</p>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {!noMore && activity.length > 0 && (
        <button onClick={loadMore} className="tap mx-auto block rounded-full bg-card px-6 py-3 text-[17px] font-medium text-blue ring-1 ring-sep">
          Show older changes
        </button>
      )}
    </section>
  );
}

// ---------- signed-in devices ----------

function Devices({ sessions, nameOf, reload, now }: { sessions: TeamSession[]; nameOf: (id: string) => string; reload: () => void; now: number }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!sessions.length) return <Empty>Nobody is signed in right now.</Empty>;
  return (
    <ul className="overflow-hidden rounded-2xl bg-card">
      {sessions.map((s) => {
        const live = now - Date.parse(s.lastSeenAt) < 5 * 60_000;
        return (
          <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-sep px-4 py-4 last:border-0">
            <span className={`size-3 shrink-0 rounded-full ${live ? "bg-green" : "bg-label-3"}`} title={live ? "Using the app now" : "Not active right now"} />
            <div className="min-w-0 flex-1">
              <p className="text-[19px] font-semibold">{nameOf(s.userId)}</p>
              <p className="flex flex-wrap items-center gap-x-3 text-[16px] text-label-2">
                <span className="flex items-center gap-1">
                  <MonitorSmartphone size={16} /> {s.device || "Unknown device"}
                </span>
                {s.place && (
                  <span className="flex items-center gap-1">
                    <MapPin size={16} /> {s.place}
                  </span>
                )}
              </p>
              <p className="text-[15px] text-label-3">
                Signed in {day(s.createdAt)} {time(s.createdAt)} · last seen {ago(s.lastSeenAt)}
              </p>
            </div>
            {confirm === s.id ? (
              <span className="flex gap-2">
                <button onClick={() => setConfirm(null)} className="tap rounded-full bg-fill px-4 py-2 text-[16px] font-medium">
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    await api(`/api/admin/sessions?id=${encodeURIComponent(s.id)}`, { method: "DELETE" });
                    setConfirm(null);
                    reload();
                  }}
                  className="tap rounded-full bg-red px-4 py-2 text-[16px] font-semibold text-white"
                >
                  Yes, sign out
                </button>
              </span>
            ) : (
              <button onClick={() => setConfirm(s.id)} className="tap rounded-full bg-fill px-4 py-2 text-[16px] font-medium text-red">
                Sign out this device
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- users ----------

type Ready = { user: AdminUser; link: string };

/** Gmail's "new message" window, filled in: Matt only taps Send. */
function gmailUrl(r: Ready, company: string) {
  const first = r.user.name.split(" ")[0];
  const reset = !!r.user.joinedAt;
  const subject = reset ? `New password link for the ${company} app` : `Your invite to the ${company} estimate app`;
  const body = reset
    ? `Hi ${first},\n\nHere's a link to set a new password for the ${company} estimate app:\n\n${r.link}\n\nThe link works once and expires in ${INVITE_DAYS} days.\n`
    : `Hi ${first},\n\nYou're invited to the ${company} estimate app. Tap this link to create your password and sign in:\n\n${r.link}\n\nThe link works once and expires in ${INVITE_DAYS} days. After that, sign in with ${r.user.email} and your password on any phone or tablet.\n`;
  const q = new URLSearchParams({ view: "cm", fs: "1", to: r.user.email, su: subject, body });
  return `https://mail.google.com/mail/?${q.toString()}`;
}

function InviteReady({ ready, onClose }: { ready: Ready; onClose: () => void }) {
  const company = useStore((s) => s.settings.companyName) || "Story Remodeling";
  const [copied, setCopied] = useState(false);
  const reset = !!ready.user.joinedAt;
  return (
    <div className="mb-6 rounded-2xl bg-card p-4 ring-2 ring-accent">
      <h2 className="mb-1 flex items-center gap-2 text-[19px] font-semibold">
        <Mail size={22} className="text-accent" /> {reset ? "New-password link" : "Invite"} ready for {ready.user.name}
      </h2>
      <p className="mb-4 text-[16px] text-label-2">
        Tap <b>Open in Gmail</b>, check it, then tap Send. It goes to <b>{ready.user.email}</b>. The link works once and expires in {INVITE_DAYS} days. {" "}
        {reset && ready.user.approvedAt
          ? "Once they set a new password, they're signed in. You don't need to approve them again."
          : "Once it's used, you approve the account here before they can get in."}
      </p>
      <div className="flex flex-wrap gap-3">
        <a href={gmailUrl(ready, company)} target="_blank" rel="noopener noreferrer" className="tap flex h-12 items-center gap-2 rounded-xl bg-accent px-5 text-[17px] font-semibold text-white">
          <Mail size={20} /> Open in Gmail
        </a>
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(ready.link).catch(() => {});
            setCopied(true);
          }}
          className="tap flex h-12 items-center gap-2 rounded-xl bg-fill px-5 text-[17px] font-medium text-blue"
        >
          {copied ? <Check size={20} /> : <Copy size={20} />} {copied ? "Copied" : "Copy link"}
        </button>
        <button onClick={onClose} className="tap h-12 rounded-xl px-4 text-[17px] font-medium text-label-2">
          Done
        </button>
      </div>
    </div>
  );
}

function Users({ users, sessions, snapshots, reload, now }: { users: AdminUser[]; sessions: TeamSession[]; snapshots: DeviceSnapshot[]; reload: () => void; now: number }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [ready, setReady] = useState<Ready | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const active = users.filter((u) => !u.deletedAt);
  const deleted = users.filter((u) => u.deletedAt);
  const pending = active.filter((u) => u.joinedAt && !u.approvedAt);
  const field = "h-12 rounded-xl bg-fill px-4 text-[17px] outline-none focus:ring-2 focus:ring-accent";

  const openApp = async (s: DeviceSnapshot) => {
    const err = await enterView({ deviceId: s.deviceId, userName: s.userName, device: s.device, updatedAt: s.updatedAt });
    if (err) return setMsg(err);
    window.location.assign("/"); // full load: the app opens fresh with their data
  };

  const approve = async (u: AdminUser) => {
    const r = await api("/api/admin/users", { method: "PATCH", body: JSON.stringify({ id: u.id, action: "approve" }) });
    if (!r.ok) setMsg(r.d.message ?? "Couldn't approve.");
    reload();
  };

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await api("/api/admin/users", { method: "POST", body: JSON.stringify({ name, email }) });
    if (!r.ok) return setMsg(r.d.message ?? "Couldn't make the invite.");
    setMsg("");
    setReady(r.d);
    setName("");
    setEmail("");
    reload();
  };

  const newLink = async (u: AdminUser) => {
    const r = await api("/api/admin/users", { method: "PATCH", body: JSON.stringify({ id: u.id }) });
    if (r.ok) {
      setReady(r.d);
      reload();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else setMsg(r.d.message ?? "Couldn't make a new link.");
  };

  return (
    <section>
      {pending.length > 0 && (
        <div className="mb-6 rounded-2xl bg-card p-4 ring-2 ring-orange">
          <h2 className="mb-1 text-[19px] font-semibold">Waiting for your approval</h2>
          <p className="mb-3 text-[16px] text-label-2">These people used their link. Approve only if the device and place look right. If anything looks off, Delete instead.</p>
          <ul className="flex flex-col gap-3">
            {pending.map((u) => {
              const s = sessions.find((x) => x.userId === u.id);
              return (
                <li key={u.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-fill p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[19px] font-semibold">{u.name}</p>
                    <p className="truncate text-[16px] text-label-2">{u.email}</p>
                    <p className="flex flex-wrap items-center gap-x-3 text-[15px] text-label-2">
                      {s ? (
                        <>
                          <span className="flex items-center gap-1">
                            <MonitorSmartphone size={15} /> {s.device || "Unknown device"}
                          </span>
                          {s.place && (
                            <span className="flex items-center gap-1">
                              <MapPin size={15} /> {s.place}
                            </span>
                          )}
                          <span>{ago(s.createdAt)}</span>
                        </>
                      ) : (
                        <span>Signed up {ago(u.joinedAt!)}, not signed in now</span>
                      )}
                    </p>
                  </div>
                  {confirm === u.id ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-[16px]">Delete {u.name}?</span>
                      <button onClick={() => setConfirm(null)} className="tap h-12 rounded-xl bg-card px-4 text-[16px] font-medium">
                        Cancel
                      </button>
                      <button
                        onClick={async () => {
                          await api(`/api/admin/users?id=${encodeURIComponent(u.id)}`, { method: "DELETE" });
                          setConfirm(null);
                          reload();
                        }}
                        className="tap h-12 rounded-xl bg-red px-4 text-[16px] font-semibold text-white"
                      >
                        Yes, delete
                      </button>
                    </span>
                  ) : (
                    <>
                      <button onClick={() => void approve(u)} className="tap flex h-12 items-center gap-1.5 rounded-xl bg-green px-5 text-[17px] font-semibold text-white">
                        <Check size={20} /> Approve
                      </button>
                      <button onClick={() => setConfirm(u.id)} className="tap h-12 rounded-xl px-3 text-[16px] font-medium text-red">
                        Delete
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {ready && <InviteReady ready={ready} onClose={() => setReady(null)} />}

      <form onSubmit={invite} className="mb-6 rounded-2xl bg-card p-4">
        <h2 className="mb-1 flex items-center gap-2 text-[19px] font-semibold">
          <UserPlus size={22} /> Invite someone
        </h2>
        <p className="mb-3 text-[16px] text-label-2">The app is invite-only. People get in only through the link you email them.</p>
        <div className="flex flex-wrap gap-3">
          <input aria-label="Name" placeholder="Name" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} className={`${field} min-w-40 flex-1`} />
          <input
            aria-label="Email"
            placeholder="Email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${field} min-w-56 flex-[1.4]`}
          />
          <button disabled={!name.trim() || !email.includes("@")} className="tap h-12 rounded-xl bg-accent px-6 text-[17px] font-semibold text-white disabled:opacity-40">
            Create invite
          </button>
        </div>
        {msg && <p className="mt-3 text-[16px] font-semibold text-red">{msg}</p>}
      </form>

      {active.length > pending.length && (
        <ul className="overflow-hidden rounded-2xl bg-card">
          {active.filter((u) => !pending.includes(u)).map((u) => {
            const devices = sessions.filter((s) => s.userId === u.id).length;
            const expired = !u.joinedAt && (!u.inviteExpiresAt || Date.parse(u.inviteExpiresAt) < now);
            return (
              <li key={u.id} className="border-b border-sep px-4 py-4 last:border-0">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[19px] font-semibold">{u.name}</p>
                    <p className="truncate text-[16px] text-label-2">{u.email}</p>
                    <p className={`text-[15px] ${u.joinedAt && u.approvedAt ? "text-label-2" : expired ? "text-red" : "text-orange"}`}>
                      {u.joinedAt
                        ? `Joined ${day(u.joinedAt)} · ${devices ? `signed in on ${devices} ${devices === 1 ? "device" : "devices"}` : "not signed in"}`
                        : expired
                          ? "Invite expired: make a new link"
                          : `Invited ${day(u.invitedAt ?? u.createdAt)} · hasn't joined yet`}
                    </p>
                    {u.approvedAt && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {snapshots.filter((x) => x.userId === u.id).map((x) => (
                          <button
                            key={x.deviceId}
                            onClick={() => void openApp(x)}
                            className="tap flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[16px] font-semibold text-white"
                          >
                            <Eye size={17} /> Open {u.name.split(" ")[0]}&apos;s app · {x.device} · {ago(x.updatedAt)}
                          </button>
                        ))}
                        {!snapshots.some((x) => x.userId === u.id) && (
                          <span className="text-[15px] text-label-3">Their app shows up here after they next open it.</span>
                        )}
                      </div>
                    )}
                  </div>
                  {confirm !== u.id && (
                    <>
                      <button onClick={() => void newLink(u)} className="tap flex items-center gap-1.5 rounded-full bg-fill px-4 py-2 text-[16px] font-medium text-blue">
                        {u.joinedAt ? <KeyRound size={17} /> : <Mail size={17} />} {u.joinedAt ? "New password link" : "New invite link"}
                      </button>
                      <button onClick={() => setConfirm(u.id)} className="tap flex items-center gap-1 rounded-full bg-fill px-4 py-2 text-[16px] font-medium text-red">
                        <Trash2 size={17} /> Delete
                      </button>
                    </>
                  )}
                </div>
                {confirm === u.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-red/10 p-3">
                    <span className="flex-1 text-[16px]">
                      Delete <b>{u.name}</b>? They&apos;re signed out everywhere and their links stop working. Their past changes stay in the log.
                    </span>
                    <button onClick={() => setConfirm(null)} className="tap rounded-full bg-card px-4 py-2 text-[16px] font-medium">
                      Cancel
                    </button>
                    <button
                      onClick={async () => {
                        await api(`/api/admin/users?id=${encodeURIComponent(u.id)}`, { method: "DELETE" });
                        setConfirm(null);
                        if (ready?.user.id === u.id) setReady(null);
                        reload();
                      }}
                      className="tap rounded-full bg-red px-4 py-2 text-[16px] font-semibold text-white"
                    >
                      Yes, delete
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {deleted.length > 0 && (
        <p className="mt-4 px-1 text-[15px] text-label-3">Deleted: {deleted.map((u) => u.name).join(", ")}</p>
      )}
    </section>
  );
}

const Center = ({ children }: { children: React.ReactNode }) => <main className="pt-safe grid min-h-dvh place-items-center bg-bg px-5">{children}</main>;
const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-2xl bg-card px-5 py-8 text-center text-[17px] text-label-2">{children}</p>;
