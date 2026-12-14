"use client";

import { useEffect, useState } from "react";
import { flushActivity, goToLogin, ping } from "@/lib/team/client";

/**
 * The app is invite-only: the server already sends signed-out visitors to /login. As the app
 * opens, this double-checks that the device is still signed in (a deleted user or a device the
 * admin signed out goes back to /login), then keeps checking every minute and sends the change log.
 * With no internet it lets the app open, so estimates still work in the field.
 */
export default function TeamGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    const check = async () => {
      const r = await ping();
      if (!live) return;
      if (r === "out") return void goToLogin();
      if (r === "pending") return void window.location.replace("/login"); // shows "waiting for approval"
      setReady(true);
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

  if (!ready) return <div className="min-h-dvh" aria-busy="true" />;
  return <>{children}</>;
}
