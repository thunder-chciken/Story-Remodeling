"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AuthButton, AuthError, AuthScreen, authField, PasswordInput } from "@/components/AuthForm";
import { PASSWORD_MIN } from "@/lib/team/types";

type Invite = { name: string; email: string; reset: boolean };

/** Opened from the invite email: the person creates their password and is signed in. */
export default function InvitePage() {
  const [token, setToken] = useState("");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [gone, setGone] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("t") ?? "";
    fetch(`/api/auth/invite?t=${encodeURIComponent(t)}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (r.ok) {
          setToken(t);
          setInvite(d);
        } else setGone(d.message ?? "This link doesn't work.");
      })
      .catch(() => setGone("No internet connection. Open the link again when you're online."));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) return setMsg("The two passwords don't match.");
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/auth/invite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t: token, password }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return window.location.replace(d.pending ? "/login" : "/");
      setMsg(d.message ?? "Couldn't save the password.");
    } catch {
      setMsg("No internet connection. Try again when you're online.");
    }
    setBusy(false);
  };

  if (gone)
    return (
      <AuthScreen title="Link not working" sub={gone}>
        <Link href="/login" className="block text-center text-[17px] font-medium text-blue">
          Go to sign in
        </Link>
      </AuthScreen>
    );
  if (!invite) return <div className="min-h-dvh bg-bg" aria-busy="true" />;

  const first = invite.name.split(" ")[0];
  return (
    <AuthScreen
      title={invite.reset ? "New password" : `Welcome, ${first}`}
      sub={invite.reset ? "Choose a new password. It signs you out everywhere else." : "Create a password to finish setting up your account."}
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        <input aria-label="Email" value={invite.email} autoComplete="username" readOnly disabled className={authField} />
        <PasswordInput label={`Password (${PASSWORD_MIN}+ characters)`} value={password} onChange={setPassword} autoComplete="new-password" autoFocus />
        <PasswordInput label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" />
        <AuthError>{msg}</AuthError>
        <AuthButton disabled={busy || password.length < PASSWORD_MIN || !again}>{busy ? "Saving…" : invite.reset ? "Save new password" : "Create account"}</AuthButton>
      </form>
      <p className="mt-6 text-center text-[16px] text-label-2">Sign in with this email and password on any phone or tablet.</p>
    </AuthScreen>
  );
}
