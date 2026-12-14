"use client";

import Link from "next/link";
import { useState } from "react";
import { AuthButton, AuthError, AuthScreen, authField, PasswordInput } from "@/components/AuthForm";

/** Invite-only sign-in: only people the admin invited have an email + password here. */
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return window.location.replace("/");
      setMsg(d.message ?? "Couldn't sign in.");
      setPassword("");
    } catch {
      setMsg("No internet connection. Try again when you're online.");
    }
    setBusy(false);
  };

  return (
    <AuthScreen title="Sign in" sub="This app is invite-only.">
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
      <p className="mt-6 text-center text-[16px] text-label-2">No account? You need an invite email from the owner. Forgot your password? Ask for a new link.</p>
      <Link href="/admin" className="mt-6 block text-center text-[16px] text-blue">
        Admin
      </Link>
    </AuthScreen>
  );
}
