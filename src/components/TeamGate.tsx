"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, Delete, UserRound } from "lucide-react";
import { fetchTeam, flushActivity, ping, signIn, useTeam } from "@/lib/team/client";
import { PIN_LENGTH } from "@/lib/team/types";

type TeamList = { enabled: boolean; users: { id: string; name: string }[] };

/**
 * Asks who is using the app (name + 4-digit PIN) once logins are turned on, i.e. once the admin
 * has added at least one user. Until then the app opens as before. Checks every minute that the
 * device is still signed in, so a deleted user or a device signed out by the admin is locked out.
 */
export default function TeamGate({ children }: { children: React.ReactNode }) {
  const token = useTeam((s) => s.token);
  const [list, setList] = useState<TeamList | null>(null);

  const load = useCallback(() => {
    fetchTeam()
      .then(setList)
      .catch(() => setList((l) => l ?? { enabled: false, users: [] })); // offline: don't lock anyone out
  }, []);

  useEffect(load, [load]);

  // Stay signed in check + send the change log.
  useEffect(() => {
    const check = () => {
      void ping().then((still) => !still && load());
      void flushActivity();
    };
    check();
    const id = setInterval(check, 60_000);
    const onVis = () => (document.visibilityState === "visible" ? check() : void flushActivity(true));
    const onHide = () => void flushActivity(true);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
    };
  }, [token, load]);

  if (!list) return <div className="min-h-dvh" aria-busy="true" />;
  if (!list.enabled || token) return <>{children}</>;
  return <SignIn users={list.users} onDone={load} />;
}

function SignIn({ users, onDone }: { users: { id: string; name: string }[]; onDone: () => void }) {
  const [who, setWho] = useState<{ id: string; name: string } | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const press = async (d: string) => {
    if (busy || !who) return;
    const next = (pin + d).slice(0, PIN_LENGTH);
    setPin(next);
    setError("");
    if (next.length < PIN_LENGTH) return;
    setBusy(true);
    const r = await signIn(who.id, next);
    setBusy(false);
    if (r.ok) onDone();
    else {
      setError(r.message);
      setPin("");
    }
  };

  return (
    <div className="pt-safe grid min-h-dvh place-items-center bg-bg px-5 py-10">
      <div className="w-full max-w-md">
        {!who ? (
          <>
            <h1 className="mb-1 text-center text-[30px] font-bold">Who&apos;s working?</h1>
            <p className="mb-7 text-center text-[17px] text-label-2">Tap your name to sign in.</p>
            <div className="flex flex-col gap-2.5">
              {users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setWho(u)}
                  className="tap flex items-center gap-4 rounded-2xl bg-card px-5 py-4 text-left text-[21px] font-semibold shadow-sm ring-1 ring-sep"
                >
                  <span className="grid size-11 place-items-center rounded-full bg-accent text-white">
                    <UserRound size={24} />
                  </span>
                  {u.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                setWho(null);
                setPin("");
                setError("");
              }}
              className="tap mb-4 flex items-center gap-1 text-[17px] font-medium text-blue"
            >
              <ChevronLeft size={22} /> Not {who.name}?
            </button>
            <h1 className="mb-1 text-center text-[28px] font-bold">Hi, {who.name}</h1>
            <p className="mb-6 text-center text-[17px] text-label-2">Enter your {PIN_LENGTH}-digit PIN</p>
            <div className="mb-3 flex justify-center gap-4" aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
              {Array.from({ length: PIN_LENGTH }, (_, i) => (
                <span key={i} className={`size-5 rounded-full border-2 border-accent ${i < pin.length ? "bg-accent" : ""}`} />
              ))}
            </div>
            <p className="mb-4 h-6 text-center text-[17px] font-semibold text-red" role="alert">
              {error}
            </p>
            <div className="mx-auto grid max-w-xs grid-cols-3 gap-3">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <Key key={d} onClick={() => press(d)}>
                  {d}
                </Key>
              ))}
              <span />
              <Key onClick={() => press("0")}>0</Key>
              <button
                aria-label="Delete last digit"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="tap grid h-20 place-items-center rounded-2xl text-label-2"
              >
                <Delete size={30} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const Key = ({ children, onClick }: { children: React.ReactNode; onClick: () => void }) => (
  <button onClick={onClick} className="tap h-20 rounded-2xl bg-card text-[32px] font-semibold shadow-sm ring-1 ring-sep">
    {children}
  </button>
);
