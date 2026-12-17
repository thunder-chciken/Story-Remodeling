"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Shared look for the sign-in and invite pages: big fields, readable on a phone in the field. */
export const authField =
  "h-14 w-full rounded-2xl bg-card px-5 text-[19px] ring-1 ring-sep outline-none focus:ring-2 focus:ring-accent disabled:text-label-2";

export function AuthScreen({ title, sub, children }: { title: string; sub?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="pt-safe grid min-h-dvh place-items-center bg-bg px-5 py-10">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/story-logo.png" alt="Story Remodeling & Restoration" width={480} height={432} className="mx-auto mb-3 h-auto w-[200px]" />
        <h1 className="mb-1 text-center text-[30px] font-bold">{title}</h1>
        {sub && <p className="mb-6 text-center text-[17px] text-label-2">{sub}</p>}
        {children}
      </div>
    </main>
  );
}

/** Password box with a Show / Hide button. */
export function PasswordInput({ label, value, onChange, autoComplete, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        aria-label={label}
        placeholder={label}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 200))}
        className={`${authField} pr-24`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="tap absolute inset-y-0 right-2 my-auto flex h-10 items-center gap-1 rounded-xl px-3 text-[16px] font-medium text-blue"
      >
        {show ? <EyeOff size={20} /> : <Eye size={20} />} {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

export const AuthError = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 min-h-6 text-center text-[17px] font-semibold text-red" role="alert">
    {children}
  </p>
);

export const AuthButton = ({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) => (
  <button disabled={disabled} className="tap mt-2 h-14 w-full rounded-2xl bg-accent text-[19px] font-semibold text-white disabled:opacity-40">
    {children}
  </button>
);
