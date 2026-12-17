"use client";

import { useRef, useState } from "react";
import {
  ImagePlus,
  Download,
  Upload,
  Sparkles,
  Trash2,
  Loader2,
} from "lucide-react";
import { hasDemo, loadDemo, removeDemo } from "@/lib/demo";
import Link from "next/link";
import { signOut, useTeam } from "@/lib/team/client";
import { useStore } from "@/lib/store";
import { Button, Field, Group, LargeHeader, TextArea } from "@/components/ui";

/** Converts any uploaded image to a PNG data URL (max 600px wide) so it works in the PDF. */
async function toPngDataUrl(file: File): Promise<string> {
  const src = URL.createObjectURL(file);
  const img = new Image();
  img.src = src;
  await img.decode();
  const scale = Math.min(1, 600 / img.naturalWidth);
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * scale) || 600;
  c.height = Math.round(img.naturalHeight * scale) || 240;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(src);
  return c.toDataURL("image/png");
}

const num = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

export default function SettingsPage() {
  const settings = useStore((s) => s.settings);
  const { updateSettings, importAll } = useStore.getState();
  const logoRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof settings) => (v: string) =>
    updateSettings({ [k]: v });

  const backup = () => {
    const s = useStore.getState();
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: s.settings,
      priceItems: s.priceItems,
      templates: s.templates,
      customers: s.customers,
      estimates: s.estimates,
    };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }),
    );
    a.download = `story-remodeling-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const restore = async (f?: File) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (
        !data ||
        !Array.isArray(data.estimates) ||
        !Array.isArray(data.priceItems)
      )
        throw new Error("bad");
      if (
        !window.confirm(
          `Replace everything on this device with the backup from ${data.exportedAt?.slice(0, 10) ?? "file"}? (${data.customers?.length ?? 0} customers, ${data.estimates.length} estimates)`,
        )
      )
        return;
      importAll({
        settings: data.settings,
        priceItems: data.priceItems,
        templates: data.templates,
        customers: data.customers,
        estimates: data.estimates,
      });
      window.alert("Backup restored.");
    } catch {
      window.alert("That file isn't a Story Remodeling backup.");
    } finally {
      if (backupRef.current) backupRef.current.value = "";
    }
  };

  return (
    <main className="pb-10">
      <LargeHeader
        title="Settings"
        subtitle="Shows on every estimate and PDF"
      />
      <div className="lg:grid lg:grid-cols-2">
        <div>
          <Group title="Logo">
            <div className="flex items-center gap-4 p-4">
              <div className="grid h-20 w-40 place-items-center overflow-hidden rounded-xl bg-fill">
                {settings.logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={settings.logoDataUrl}
                    alt="Company logo"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[13px] text-label-3">No logo</span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  variant="secondary"
                  onClick={() => logoRef.current?.click()}
                  className="min-h-[40px]! text-[15px]!"
                >
                  <ImagePlus size={18} />{" "}
                  {settings.logoDataUrl ? "Change" : "Upload"}
                </Button>
                {settings.logoDataUrl && (
                  <button
                    onClick={() => updateSettings({ logoDataUrl: "" })}
                    className="text-[14px] text-red"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) updateSettings({ logoDataUrl: await toPngDataUrl(f) });
                }}
              />
            </div>
          </Group>
          <Group title="Company">
            <Field
              label="Name"
              value={settings.companyName}
              onChange={set("companyName")}
            />
            <Field
              label="Tagline"
              value={settings.tagline}
              onChange={set("tagline")}
              placeholder="Kitchens · Baths · Painting"
            />
            <Field
              label="Phone"
              type="tel"
              value={settings.phone}
              onChange={set("phone")}
              placeholder="(555) 555-5555"
            />
            <Field
              label="Email"
              type="email"
              value={settings.email}
              onChange={set("email")}
              placeholder="office@storyremodeling.com"
            />
            <Field
              label="Copy emails to"
              type="email"
              value={settings.copyTo}
              onChange={set("copyTo")}
              placeholder="you@email.com, partner@email.com"
            />
            <Field
              label="Address"
              value={settings.address}
              onChange={set("address")}
              placeholder="Street, City, State ZIP"
            />
            <Field
              label="Website"
              value={settings.website}
              onChange={set("website")}
              placeholder="storyremodeling.com"
            />
            <Field
              label="License #"
              value={settings.license}
              onChange={set("license")}
              placeholder="Optional"
            />
            <label className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-28 shrink-0 text-[17px]">Brand color</span>
              <input
                type="color"
                value={settings.brandColor}
                onChange={(e) => updateSettings({ brandColor: e.target.value })}
                className="h-9 w-14 rounded-lg"
              />
              <span className="flex-1 text-right text-label-2 uppercase">
                {settings.brandColor}
              </span>
            </label>
          </Group>
        </div>
        <div>
          <Group
            title="Pricing"
            footer="Tax applies only to items marked taxable. Confirm Oklahoma sales tax rules with your accountant."
          >
            <Field
              label="Tax rate %"
              value={String(settings.taxRatePct)}
              inputMode="decimal"
              onChange={(v) => updateSettings({ taxRatePct: num(v) })}
            />
            <Field
              label="Deposit %"
              value={String(settings.depositPct)}
              inputMode="decimal"
              onChange={(v) => updateSettings({ depositPct: num(v) })}
            />
            <Field
              label="Valid for (days)"
              value={String(settings.validDays)}
              inputMode="numeric"
              onChange={(v) =>
                updateSettings({ validDays: Math.round(num(v)) })
              }
            />
            <Field
              label="Next estimate #"
              value={String(settings.nextNumber)}
              inputMode="numeric"
              onChange={(v) =>
                updateSettings({ nextNumber: Math.max(1, Math.round(num(v))) })
              }
            />
          </Group>
          <Group
            title="Terms on the estimate"
            footer="Have your attorney review this wording."
          >
            <TextArea value={settings.terms} onChange={set("terms")} rows={7} />
          </Group>
          <Group
            title="Backup"
            footer="Everything is saved on this tablet. Make a backup now and then (AirDrop or email it to yourself) until cloud sync is turned on."
          >
            <div className="grid grid-cols-2 gap-2 p-3">
              <Button variant="secondary" onClick={backup}>
                <Download size={18} /> Backup
              </Button>
              <Button
                variant="secondary"
                onClick={() => backupRef.current?.click()}
              >
                <Upload size={18} /> Restore
              </Button>
            </div>
            <input
              ref={backupRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => restore(e.target.files?.[0])}
            />
          </Group>
          <SampleJobs />
          <Account />
          <Group
            title="Email sending"
            footer="Only needed if the server has APP_SEND_KEY set."
          >
            <Field
              label="Device key"
              value={settings.sendKey}
              onChange={set("sendKey")}
              placeholder="Optional"
              type="password"
            />
          </Group>
        </div>
      </div>
    </main>
  );
}

/** Who is signed in on this device, and the way to the admin dashboard. */
function Account() {
  const me = useTeam((s) => s.user);
  return (
    <Group title="Account" footer="The admin dashboard shows every change, who is signed in where, and the user list.">
      {me && (
        <div className="flex items-center gap-3 border-b border-sep px-4 py-3">
          <span className="min-w-0 flex-1 text-[17px]">
            Signed in as <b>{me.name}</b>
          </span>
          <button onClick={() => void signOut()} className="tap text-[17px] font-medium text-blue">
            Sign out
          </button>
        </div>
      )}
      <Link href="/admin" className="flex items-center px-4 py-3 text-[17px] font-medium text-blue active:bg-fill">
        Open admin dashboard
      </Link>
    </Group>
  );
}

/** Five made-up jobs (customers, estimates, reminders) for trying the app. */
function SampleJobs() {
  const loaded = useStore((s) =>
    s.customers.some((c) => c.id.startsWith("demo-")),
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const run = async (fn: () => Promise<string | null | void>, done: string) => {
    setBusy(true);
    setMsg("");
    const err = await fn();
    setBusy(false);
    setMsg(err || done);
  };
  return (
    <Group
      title="Sample jobs"
      footer={
        msg ||
        "Five made-up customers with estimates and reminders on the schedule, for trying the app. Remove them in one tap."
      }
    >
      <div className="p-3">
        {loaded ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => run(removeDemo, "Sample jobs removed.")}
          >
            {busy ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Trash2 size={18} />
            )}{" "}
            Remove sample jobs
          </Button>
        ) : (
          <Button
            variant="secondary"
            disabled={busy || hasDemo()}
            onClick={() =>
              run(
                loadDemo,
                "Added 5 sample jobs. See Estimates, Customers and Schedule.",
              )
            }
          >
            {busy ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Sparkles size={18} />
            )}{" "}
            Load 5 sample jobs
          </Button>
        )}
      </div>
    </Group>
  );
}
