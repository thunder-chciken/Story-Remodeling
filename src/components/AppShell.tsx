"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CalendarClock, FileText, Users, BookOpen, Settings as Gear } from "lucide-react";
import { useHydrated, useStore } from "@/lib/store";
import { useEffect } from "react";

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

  useEffect(() => {
    document.documentElement.style.setProperty("--accent", settings.brandColor || "#0071e3");
  }, [settings.brandColor]);

  // Phones: bottom tabs only on top-level screens. Tablets: sidebar always.
  const topLevel = tabs.some((t) => t.href === path);

  if (!hydrated) return <div className="min-h-dvh" aria-busy="true" />;

  return (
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
        {settings.samplePrices && (
          <Link href="/price-book" className="mx-3 mt-auto mb-6 rounded-xl bg-orange/10 p-3 text-[13px] text-[#b25e00]">
            <b>Sample prices.</b> Import your real price list in Price Book.
          </Link>
        )}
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
    </div>
  );
}
