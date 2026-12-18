"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Hourglass } from "lucide-react";
import { AuthButton, AuthError, AuthScreen, authField, PasswordInput } from "@/components/AuthForm";

/** Invite-only sign-in: only people the admin invited have an email + password here. */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState<string | null>(null);

  // Signed up but not approved yet: show the waiting screen and let them in as soon as the admin approves.
  useEffect(() => {
    let live = true;
    const check = () =>
      fetch("/api/auth/status", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (!live) return;
          if (d.state === "ok") window.location.replace("/");
          else setWaiting(d.state === "pending" ? (d.name ?? "") : null);
        })
        .catch(() => {});
    void check();
    const id = setInterval(check, 8000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        if (d.pending) {
          setWaiting(d.user?.name ?? "");
          setBusy(false);
          return;
        }
        return window.location.replace("/");
      }
      setMsg(d.message ?? "Couldn't sign in.");
      setPassword("");
    } catch {
      setMsg("No internet connection. Try again when you're online.");
    }
    setBusy(false);
  };

  if (waiting !== null)
    return (
      <main className="pt-safe grid min-h-dvh place-items-center bg-bg px-5 py-10">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-orange text-white">
            <Hourglass size={30} />
          </div>
          <h1 className="mb-2 text-[30px] font-bold">Almost there{waiting ? `, ${waiting.split(" ")[0]}` : ""}</h1>
          <p className="mb-6 text-[19px] text-label-2">Your account is waiting for the owner to approve it. This page opens the app by itself as soon as they do.</p>
          <button
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
              setWaiting(null);
            }}
            className="tap text-[17px] font-medium text-blue"
          >
            Sign out
          </button>
        </div>
      </main>
    );

  return (
    <AuthScreen title="Story Estimates" sub="Sign in with your email and password.">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input
          aria-label="Email"
          placeholder="Email"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value.slice(0, 200))}
          className={authField}
        />
        <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        <AuthError>{msg}</AuthError>
        <AuthButton disabled={busy || !email.trim() || !password}>{busy ? "Signing in…" : "Sign in"}</AuthButton>
      </form>
      <div className="mt-6 flex flex-col gap-3 text-center text-[16px] text-label-2">
        <p>
          <b className="text-label">Been here before?</b> Your account still works. Use the same email and password.
        </p>
        <p>
          <b className="text-label">Forgot your password?</b> Ask the owner for a new link.
        </p>
        <p>
          <b className="text-label">New here?</b> You need an invite email from the owner.
        </p>
      </div>
      <Link href="/admin" className="mt-6 block text-center text-[16px] text-blue">
        Admin
      </Link>
    </AuthScreen>
  );
}
