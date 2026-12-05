"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, UserPlus, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { estimateTotals, money0 } from "@/lib/calc";
import { Button, Empty, Field, Group, LargeHeader, Row, SearchBar, Sheet } from "@/components/ui";

export default function CustomersPage() {
  const router = useRouter();
  const customers = useStore((s) => s.customers);
  const estimates = useStore((s) => s.estimates);
  const settings = useStore((s) => s.settings);
  const addCustomer = useStore((s) => s.addCustomer);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "" });

  const stats = useMemo(() => {
    const m = new Map<string, { count: number; total: number }>();
    for (const e of estimates) {
      const cur = m.get(e.customerId) ?? { count: 0, total: 0 };
      cur.count++;
      cur.total += estimateTotals(e, settings).total;
      m.set(e.customerId, cur);
    }
    return m;
  }, [estimates, settings]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const digits = t.replace(/\D/g, "");
    return [...customers]
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter(
        (c) =>
          !t ||
          c.name.toLowerCase().includes(t) ||
          c.email.toLowerCase().includes(t) ||
          c.address.toLowerCase().includes(t) ||
          (digits.length >= 3 && c.phone.replace(/\D/g, "").includes(digits)),
      );
  }, [customers, q]);

  return (
    <main>
      <LargeHeader
        title="Customers"
        subtitle={`${customers.length} total`}
        right={
          <Button onClick={() => setOpen(true)} className="min-h-[40px]! rounded-full! px-4! text-[15px]!">
            <UserPlus size={18} /> Add
          </Button>
        }
      />
      {customers.length === 0 ? (
        <Empty icon={<Users size={30} />} title="No customers yet" text="Customers are saved automatically when you start an estimate." />
      ) : (
        <>
          <SearchBar value={q} onChange={setQ} placeholder="Search name, phone, email, address" />
          <Group>
            {list.map((c) => {
              const st = stats.get(c.id);
              return (
                <Row key={c.id} onClick={() => router.push(`/customers/${c.id}`)}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-fill text-[15px] font-semibold text-label-2">
                    {c.name
                      .split(" ")
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[17px] font-semibold">{c.name}</div>
                    <div className="truncate text-[14px] text-label-2">{[c.phone, c.address].filter(Boolean).join(" · ") || c.email}</div>
                  </div>
                  {st && (
                    <div className="text-right text-[13px] text-label-2">
                      <div className="text-[15px] font-semibold text-label tabular-nums">{money0(st.total)}</div>
                      {st.count} estimate{st.count > 1 ? "s" : ""}
                    </div>
                  )}
                  <ChevronRight size={20} className="text-label-3" />
                </Row>
              );
            })}
          </Group>
        </>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="New Customer">
        <Group>
          <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Jane Smith" />
          <Field label="Mobile" type="tel" inputMode="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="(555) 555-5555" />
          <Field label="Email" type="email" inputMode="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="jane@email.com" />
          <Field label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} placeholder="123 Main St, City" />
        </Group>
        <div className="px-4 md:px-8">
          <Button
            className="w-full"
            disabled={form.name.trim().length < 2}
            onClick={() => {
              const c = addCustomer({ ...form, name: form.name.trim(), notes: "" });
              setForm({ name: "", phone: "", email: "", address: "" });
              setOpen(false);
              router.push(`/customers/${c.id}`);
            }}
          >
            Save Customer
          </Button>
        </div>
      </Sheet>
    </main>
  );
}
