"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CalendarClock, FileText, Users, BookOpen, Settings as Gear, ShieldCheck, LogOut, UserRound } from "lucide-react";
import { useHydrated, useStore } from "@/lib/store";
import { useEffect } from "react";
import TeamGate from "./TeamGate";
import UpdateBar from "./UpdateBar";
import { installTracking } from "@/lib/team/track";
import { signOut, useTeam } from "@/lib/team/client";

// Every change made in the app goes to the change log (admin dashboard).
if (typeof window !== "undefined") installTracking();

const tabs = [
  { href: "/", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/schedule", label: "Schedule", Icon: CalendarClock },
  { href: "/estimates", label: "Estimates", Icon: FileText },
  { href: "/customers", label: "Customers", Icon: Users },
  { href: "/price-book", label: "Price Book", Icon: BookOpen },
  { href: "/settings", label: "Settings", Icon: Gear },
];

const isActive = (href: string, path: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const hydrated = useHydrated();
  const settings = useStore((s) => s.settings);
  const me = useTeam((s) => s.user);

  useEffect(() => {
    document.documentElement.style.setProperty("--accent", settings.brandColor || "#0071e3");
  }, [settings.brandColor]);

  // Phones: bottom tabs only on top-level screens. Tablets: sidebar always.
  const topLevel = tabs.some((t) => t.href === path);

  // Sign-in, invite and admin pages stand on their own: no app chrome, no sign-in check.
  if (["/admin", "/login", "/invite"].some((p) => path === p || path.startsWith(`${p}/`)))
    return (
      <>
        {children}
        <UpdateBar />
      </>
    );

  if (!hydrated) return <div className="min-h-dvh" aria-busy="true" />;

  return (
    <TeamGate>
    <div className="min-h-dvh">
      {/* Tablet / desktop sidebar */}
      <aside className="pt-safe fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sep bg-[#f9f9fb] md:flex">
        <div className="flex items-center gap-3 px-5 pt-7 pb-6">
          {settings.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={settings.logoDataUrl} alt="" className="h-10 w-10 rounded-xl object-contain" />
          ) : (
            <div className="grid size-10 place-items-center rounded-xl bg-accent text-[18px] font-bold text-white">
              {settings.companyName.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate text-[17px] font-bold">{settings.companyName}</div>
            <div className="text-[13px] text-label-2">Estimates</div>
          </div>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {tabs.map(({ href, label, Icon }) => {
            const active = isActive(href, path);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`tap flex items-center gap-3 rounded-xl px-3 py-3 text-[17px] font-medium ${
                  active ? "bg-accent text-white" : "text-label hover:bg-fill"
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2.2 : 1.8} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-2 px-3 pb-6">
          {settings.samplePrices && (
            <Link href="/price-book" className="rounded-xl bg-orange/10 p-3 text-[13px] text-[#b25e00]">
              <b>Sample prices.</b> Import your real price list in Price Book.
            </Link>
          )}
          {me && (
            <div className="flex items-center gap-2 rounded-xl bg-fill px-3 py-2.5">
              <UserRound size={20} className="shrink-0 text-label-2" />
              <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{me.name}</span>
              <button onClick={() => void signOut()} className="tap flex items-center gap-1 text-[14px] font-medium text-blue">
                <LogOut size={16} /> Sign out
              </button>
            </div>
          )}
          <Link href="/admin" className="tap flex items-center gap-2 rounded-xl px-3 py-2 text-[15px] font-medium text-label-2 hover:bg-fill">
            <ShieldCheck size={18} /> Admin
          </Link>
        </div>
      </aside>

      <div className={`md:pl-64 ${topLevel ? "pb-28 md:pb-10" : ""}`}>{children}</div>

      {/* Phone bottom tabs */}
      {topLevel && (
        <nav className="glass pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-sep md:hidden">
          <div className="grid grid-cols-5">
            {tabs.map(({ href, label, Icon }) => {
              const active = isActive(href, path);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[10px] font-medium ${active ? "text-accent" : "text-label-3"}`}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={24} strokeWidth={active ? 2.2 : 1.8} />
                  {label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
      <UpdateBar aboveTabs={topLevel} sidebar />
    </div>
    </TeamGate>
  );
}
