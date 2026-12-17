"use client";

import { useEffect, useState } from "react";
import { Eye, X } from "lucide-react";
import { flushActivity, goToLogin, ping } from "@/lib/team/client";
import { applyView, exitView, restoreIfEmpty, startCopies, viewing, type Viewing } from "@/lib/team/view";

/**
 * The app is invite-only: the server already sends signed-out visitors to /login. As the app
 * opens, this double-checks that the device is still signed in (a deleted user or a device the
 * admin signed out goes back to /login), then keeps checking every minute, sends the change log
 * and a copy of this device's data. With no internet it lets the app open, so estimates still
 * work in the field. In a tab where the admin opened someone's app, it shows their data, view only.
 */
export default function TeamGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<Viewing | null>(null);
  const [viewError, setViewError] = useState("");

  useEffect(() => {
    let live = true;
    let first = true;
    const check = async () => {
      const r = await ping();
      if (!live) return;
      if (r === "out") return void goToLogin();
      if (r === "pending") return void window.location.replace("/login"); // shows "waiting for approval"
      if (first) {
        first = false;
        const v = viewing();
        if (v) {
          const err = await applyView(v);
          if (!live) return;
          if (err) return setViewError(err);
          setView(viewing());
        } else {
          if (await restoreIfEmpty()) return; // reloading with the person's work
          startCopies();
        }
        setReady(true);
      }
      void flushActivity();
    };
    void check();
    const id = setInterval(() => void check(), 60_000);
    const onVis = () => (document.visibilityState === "visible" ? void check() : void flushActivity(true));
    const onHide = () => void flushActivity(true);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
    return () => {
      live = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);

  if (viewError)
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-5 text-center">
        <div>
          <p className="mb-4 text-[19px]">{viewError}</p>
          <button onClick={exitView} className="tap rounded-2xl bg-accent px-6 py-3 text-[17px] font-semibold text-white">
            Back to Admin
          </button>
        </div>
      </main>
    );
  if (!ready) return <div className="min-h-dvh" aria-busy="true" />;
  return (
    <>
      {view && <ViewBanner view={view} />}
      {view && <div className="h-12" aria-hidden />}
      {children}
    </>
  );
}

function ViewBanner({ view }: { view: Viewing }) {
  const when = new Date(view.updatedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <div className="pointer-events-none fixed inset-x-0 top-2 z-[60] flex justify-center px-3">
      <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-full bg-orange py-2 pr-2 pl-4 text-white shadow-lg">
        <Eye size={20} className="shrink-0" />
        <span className="min-w-0 truncate text-[16px]">
          <b>Viewing {view.userName}&apos;s app</b> · view only · {view.device} · copy from {when}
        </span>
        <button onClick={exitView} className="tap flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[15px] font-semibold text-[#b25e00]">
          <X size={16} /> Exit
        </button>
      </div>
    </div>
  );
}
