"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, Minus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { parseMeasure, qtyLabel } from "@/lib/calc";

/* ---------- Navigation header ---------- */

export function LargeHeader({ title, subtitle, right }: { title: string; subtitle?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="pt-safe px-5 pt-6 pb-3 md:px-8 md:pt-8">
      <div className="flex min-h-9 items-center justify-end gap-2">{right}</div>
      <h1 className="text-[34px] leading-tight font-bold tracking-tight">{title}</h1>
      {subtitle && <div className="mt-0.5 text-[15px] text-label-2">{subtitle}</div>}
    </header>
  );
}

export function NavBar({ title, back, backLabel = "Back", right }: { title?: string; back?: string | (() => void); backLabel?: string; right?: React.ReactNode }) {
  const router = useRouter();
  const goBack = () => {
    if (typeof back === "function") back();
    else if (typeof back === "string") router.push(back);
    else router.back();
  };
  return (
    <div className="glass pt-safe sticky top-0 z-20 border-b border-sep/70">
      <div className="grid h-12 grid-cols-[1fr_auto_1fr] items-center px-2">
        <button onClick={goBack} className="tap flex items-center gap-0.5 justify-self-start rounded-lg px-1 py-1 text-[17px] text-blue">
          <ChevronLeft size={26} strokeWidth={2.2} />
          <span className="max-w-[9rem] truncate">{backLabel}</span>
        </button>
        <div className="max-w-[50vw] truncate text-center text-[17px] font-semibold">{title}</div>
        <div className="flex items-center gap-1 justify-self-end">{right}</div>
      </div>
    </div>
  );
}

/* ---------- Grouped lists ---------- */

export function Group({ title, footer, children, className = "" }: { title?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`mx-4 mb-6 md:mx-8 ${className}`}>
      {title && <h2 className="mb-1.5 px-4 text-[13px] font-medium tracking-wide text-label-2 uppercase">{title}</h2>}
      <div className="overflow-hidden rounded-2xl bg-card">{children}</div>
      {footer && <p className="mt-1.5 px-4 text-[13px] text-label-2">{footer}</p>}
    </section>
  );
}

export function Row({
  children,
  onClick,
  className = "",
  divider = true,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  divider?: boolean;
}) {
  const Cmp = onClick ? "button" : "div";
  return (
    <Cmp
      onClick={onClick}
      className={`relative flex w-full items-center gap-3 px-4 py-3 text-left ${onClick ? "active:bg-fill" : ""} ${className} ${
        divider ? "after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep last:after:hidden" : ""
      }`}
    >
      {children}
    </Cmp>
  );
}

/* ---------- Buttons ---------- */

export function Button({
  children,
  onClick,
  variant = "primary",
  className = "",
  disabled,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "plain" | "danger";
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const styles = {
    primary: "bg-accent text-white",
    secondary: "bg-card text-accent ring-1 ring-sep",
    plain: "text-blue",
    danger: "bg-card text-red ring-1 ring-sep",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`tap inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-5 text-[17px] font-semibold disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

/* ---------- Bottom sheet ---------- */

export function Sheet({ open, onClose, title, children, tall }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; tall?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  // Drawn at the top of the page so a sticky or layered parent can't put page content over it.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="animate-fade absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        className={`animate-sheet pb-safe relative flex w-full max-w-xl flex-col rounded-t-[20px] bg-bg shadow-2xl sm:rounded-[20px] ${
          tall ? "h-[92dvh]" : "max-h-[92dvh]"
        }`}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-label-3/50 sm:hidden" />
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <h3 className="text-[20px] font-bold">{title}</h3>
          <button onClick={onClose} className="tap grid size-8 place-items-center rounded-full bg-sep/80 text-label-2" aria-label="Close">
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto pb-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Quantity stepper ---------- */

export function Stepper({ value, onChange, step = 1 }: { value: number; onChange: (v: number) => void; step?: number }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);
  const commit = () => {
    const n = parseFloat(draft);
    onChange(Number.isFinite(n) ? n : 0);
    setEditing(false);
  };
  const active = value > 0;
  return (
    <div className={`flex h-10 items-center rounded-full ${active ? "bg-accent text-white" : "bg-fill text-label"}`}>
      <button
        onClick={() => onChange(Math.max(0, value - step))}
        className="tap grid h-10 w-10 place-items-center rounded-full disabled:opacity-30"
        disabled={value <= 0}
        aria-label="Less"
      >
        <Minus size={18} strokeWidth={2.5} />
      </button>
      {editing ? (
        <input
          ref={ref}
          inputMode="decimal"
          className="h-8 w-14 rounded-md bg-white text-center text-label outline-none"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            // Update the total as you type; a blank or 0 is applied when you leave the box.
            const n = parseFloat(e.target.value);
            if (Number.isFinite(n) && n > 0) onChange(n);
          }}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
          aria-label="Quantity"
        />
      ) : (
        <button
          onClick={() => {
            setDraft(value ? String(value) : "");
            setEditing(true);
          }}
          className="min-w-10 px-1 text-center text-[17px] font-semibold tabular-nums"
          aria-label="Type quantity"
        >
          {qtyLabel(value)}
        </button>
      )}
      <button onClick={() => onChange(value + step)} className="tap grid h-10 w-10 place-items-center rounded-full" aria-label="More">
        <Plus size={18} strokeWidth={2.5} />
      </button>
    </div>
  );
}

/**
 * Typed measurement box for sq ft / lin ft items. Takes "120" or "10x12+8x6".
 * Commits on blur or Enter; an unreadable entry shakes back to the old value.
 */
export function MeasureField({
  value,
  onChange,
  unit,
  label = "Measurement",
  compact = false,
}: {
  value: number;
  onChange: (v: number) => void;
  unit: string;
  label?: string;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const shown = draft ?? (value ? qtyLabel(value) : "");
  const commit = () => {
    if (draft === null) return;
    const n = parseMeasure(draft);
    if (Number.isNaN(n) || n < 0) {
      setBad(true);
      setTimeout(() => setBad(false), 900);
    } else onChange(n);
    setDraft(null);
  };
  const active = value > 0;
  return (
    <label
      className={`flex h-10 items-center gap-1 rounded-full pr-3 pl-1 ring-2 transition-colors ${
        bad ? "ring-red" : active ? "bg-accent/10 ring-accent" : "bg-fill ring-transparent focus-within:ring-accent"
      } ${compact ? "w-[132px]" : "w-[150px]"}`}
    >
      <input
        inputMode="decimal"
        enterKeyHint="done"
        value={shown}
        placeholder="0"
        onChange={(e) => {
          setDraft(e.target.value);
          // Update the total as you type; a blank or 0 is applied when you leave the box.
          const n = parseMeasure(e.target.value);
          if (!Number.isNaN(n) && n > 0) onChange(n);
        }}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setDraft(null);
            e.currentTarget.blur();
          }
        }}
        className="h-9 min-w-0 flex-1 rounded-full bg-transparent px-2 text-right text-[17px] font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-label-3"
        aria-label={`${label} in ${unit}`}
      />
      <span className="shrink-0 text-[14px] text-label-2">{unit}</span>
    </label>
  );
}

/* ---------- Form fields ---------- */

export function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  inputMode,
  autoComplete,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
}) {
  return (
    <label className="relative flex items-center gap-3 px-4 py-2.5 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:bg-sep last:after:hidden">
      <span className="w-28 shrink-0 text-[17px]">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-1 text-right text-[17px] text-label-2 outline-none placeholder:text-label-3 focus:text-label"
      />
    </label>
  );
}

export function TextArea({ value, onChange, placeholder, rows = 4 }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <textarea
      value={value}
      rows={rows}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="block w-full resize-none bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-label-3"
    />
  );
}

export function SearchBar({ value, onChange, placeholder = "Search" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="mx-4 mb-4 md:mx-8">
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-xl bg-[#e3e3e8] px-4 text-[17px] outline-none placeholder:text-label-2"
      />
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-10 py-16 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-full bg-card text-label-3">{icon}</div>
      <p className="text-[20px] font-semibold">{title}</p>
      <p className="mt-1 text-[15px] text-label-2">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function StatusPill({ status }: { status: "draft" | "sent" | "approved" | "declined" }) {
  const map = {
    draft: "bg-fill text-label-2",
    sent: "bg-blue/10 text-blue",
    approved: "bg-green/15 text-[#248a3d]",
    declined: "bg-red/10 text-red",
  } as const;
  return <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold capitalize ${map[status]}`}>{status}</span>;
}
