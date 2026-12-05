"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronRight, Mail, MapPin, Phone, Plus } from "lucide-react";
import { useCustomer, useStore } from "@/lib/store";
import { estimateTotals, money0 } from "@/lib/calc";
import NewEstimateSheet from "@/components/NewEstimate";
import { Button, Field, Group, NavBar, Row, StatusPill, TextArea } from "@/components/ui";

export default function CustomerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const c = useCustomer(id);
  const allEstimates = useStore((s) => s.estimates);
  const settings = useStore((s) => s.settings);
  const { updateCustomer, removeCustomer } = useStore.getState();
  const [open, setOpen] = useState(false);

  const estimates = useMemo(
    () => allEstimates.filter((e) => e.customerId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allEstimates, id],
  );

  if (!c) {
    return (
      <div className="p-10 text-center">
        <p className="mb-4 text-label-2">Customer not found.</p>
        <Button onClick={() => router.push("/customers")}>Back</Button>
      </div>
    );
  }

  const quoted = estimates.reduce((a, e) => a + estimateTotals(e, settings).total, 0);
  const won = estimates.filter((e) => e.status === "approved").reduce((a, e) => a + estimateTotals(e, settings).total, 0);

  return (
    <main className="pb-16">
      <NavBar title={c.name} back="/customers" backLabel="Customers" />
      <div className="px-4 pt-6 pb-4 md:px-8">
        <h1 className="text-[30px] font-bold tracking-tight">{c.name}</h1>
        <p className="text-[15px] text-label-2">Customer since {new Date(c.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:max-w-md">
          {c.phone && (
            <a href={`tel:${c.phone}`} className="tap flex flex-col items-center gap-1 rounded-2xl bg-card py-3 text-[13px] font-semibold text-blue">
              <Phone size={20} /> Call
            </a>
          )}
          {c.email && (
            <a href={`mailto:${c.email}`} className="tap flex flex-col items-center gap-1 rounded-2xl bg-card py-3 text-[13px] font-semibold text-blue">
              <Mail size={20} /> Email
            </a>
          )}
          {c.address && (
            <a
              href={`https://maps.apple.com/?q=${encodeURIComponent(c.address)}`}
              target="_blank"
              rel="noreferrer"
              className="tap flex flex-col items-center gap-1 rounded-2xl bg-card py-3 text-[13px] font-semibold text-blue"
            >
              <MapPin size={20} /> Map
            </a>
          )}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-2">
        <div>
          <Group title="Contact">
            <Field label="Name" value={c.name} onChange={(v) => updateCustomer(c.id, { name: v })} />
            <Field label="Mobile" type="tel" inputMode="tel" value={c.phone} onChange={(v) => updateCustomer(c.id, { phone: v })} placeholder="(555) 555-5555" />
            <Field label="Email" type="email" inputMode="email" value={c.email} onChange={(v) => updateCustomer(c.id, { email: v })} placeholder="name@email.com" />
            <Field label="Address" value={c.address} onChange={(v) => updateCustomer(c.id, { address: v })} placeholder="123 Main St" />
          </Group>
          <Group title="Notes">
            <TextArea value={c.notes} onChange={(v) => updateCustomer(c.id, { notes: v })} placeholder="Gate code, dog's name, best time to call…" />
          </Group>
        </div>
        <div>
          <Group title={`Estimates · ${money0(quoted)} quoted · ${money0(won)} approved`}>
            {estimates.map((e) => (
              <Row key={e.id} onClick={() => router.push(`/estimates/${e.id}`)}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">#{e.number}</span>
                    <StatusPill status={e.status} />
                  </div>
                  <div className="truncate text-[14px] text-label-2">{e.sections.map((s) => s.name).join(", ") || "No sections"}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{money0(estimateTotals(e, settings).total)}</div>
                  <div className="text-[12px] text-label-3">{new Date(e.createdAt).toLocaleDateString()}</div>
                </div>
                <ChevronRight size={20} className="text-label-3" />
              </Row>
            ))}
            <Row onClick={() => setOpen(true)}>
              <Plus size={20} className="text-blue" />
              <span className="flex-1 font-semibold text-blue">New estimate for {c.name.split(" ")[0]}</span>
            </Row>
          </Group>
          <div className="mx-4 md:mx-8">
            <Button
              variant="danger"
              className="w-full"
              onClick={() => {
                if (window.confirm(`Delete ${c.name} and their ${estimates.length} estimate(s)? This can't be undone.`)) {
                  removeCustomer(c.id);
                  router.push("/customers");
                }
              }}
            >
              Delete Customer
            </Button>
          </div>
        </div>
      </div>
      <NewEstimateSheet open={open} onClose={() => setOpen(false)} customerId={c.id} />
    </main>
  );
}
