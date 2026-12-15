"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

const MINE = process.env.APP_VERSION ?? "dev";

/**
 * When a newer version of the app goes live, a bar slides up at the bottom: "The app was just
 * updated" with a big "Click to refresh" button. Checks every minute and whenever the app comes
 * back on screen. It never reloads by itself, so nobody loses what they're typing.
 */
export default function UpdateBar({ aboveTabs = false, sidebar = false }: { aboveTabs?: boolean; sidebar?: boolean }) {
  const [newer, setNewer] = useState(false);

  useEffect(() => {
    if (MINE === "dev") return; // on my computer there's nothing to compare
    let live = true;
    const check = async () => {
      if (!navigator.onLine) return;
      try {
        const r = await fetch("/api/version", { cache: "no-store" });
        const { version } = (await r.json()) as { version?: string };
        if (live && version && version !== "dev" && version !== MINE) setNewer(true);
      } catch {
        // Offline or a hiccup: try again next time.
      }
    };
    void check();
    const id = setInterval(() => void check(), 60_000);
    const onVis = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    return () => {
      live = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onVis);
    };
  }, []);

  if (!newer) return null;
  return (
    <div
      role="status"
      className={`pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-3 ${sidebar ? "md:pl-64" : ""} ${aboveTabs ? "bottom-24 md:bottom-6" : "bottom-6"}`}
    >
      <div className="pointer-events-auto flex w-full max-w-xl flex-wrap items-center gap-3 rounded-2xl bg-[#1c1c1e] p-3 pl-5 text-white shadow-2xl sm:flex-nowrap">
        <RefreshCw size={24} className="shrink-0 text-[#64d2ff]" />
        <div className="min-w-0 flex-1">
          <div className="text-[17px] font-bold">The app was just updated</div>
          <div className="text-[15px] text-white/75">Refresh to get the newest version.</div>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="tap w-full rounded-xl bg-accent px-5 py-3 text-[17px] font-semibold text-white sm:w-auto"
        >
          Click to refresh
        </button>
      </div>
    </div>
  );
}
