import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Suspense } from "react";
import AppShell from "@/components/AppShell";

// All data lives on the device (client-side), so skip Next's server instant-navigation checks.
export const instant = false;

export const metadata: Metadata = {
  title: "Story Remodeling Estimates",
  description: "Walk the job, build the estimate, send it before you leave.",
  appleWebApp: { capable: true, title: "Estimates", statusBarStyle: "default" },
  icons: { apple: "/pwa-icon/180", icon: "/pwa-icon/192" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f2f2f7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">
        <Suspense fallback={<div className="min-h-dvh" />}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
