"use client";

import { useMemo, useState } from "react";
import { UserPlus, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Customer } from "@/lib/types";
import { Button, Field, Group, Row, SearchBar } from "./ui";

/** Pick an existing customer or add a new one, then confirm the job address. */
export default function CustomerPicker({ onDone, initialCustomerId }: { onDone: (customer: Customer, jobAddress: string) => void; initialCustomerId?: string }) {
  const customers = useStore((s) => s.customers);
  const addCustomer = useStore((s) => s.addCustomer);
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<"pick" | "new" | "address">(initialCustomerId ? "address" : customers.length ? "pick" : "new");
  const [picked, setPicked] = useState<Customer | undefined>(customers.find((c) => c.id === initialCustomerId));
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "" });
  const [jobAddress, setJobAddress] = useState(picked?.address ?? "");

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const digits = t.replace(/\D/g, "");
    return customers.filter(
      (c) =>
        !t ||
        c.name.toLowerCase().includes(t) ||
        c.email.toLowerCase().includes(t) ||
        c.address.toLowerCase().includes(t) ||
        (digits.length >= 3 && c.phone.replace(/\D/g, "").includes(digits)),
    );
  }, [customers, q]);

  const dup = useMemo(() => {
    const p = form.phone.replace(/\D/g, "");
    const e = form.email.trim().toLowerCase();
    return customers.find((c) => (p.length >= 7 && c.phone.replace(/\D/g, "") === p) || (e && c.email.toLowerCase() === e));
  }, [customers, form.phone, form.email]);

  if (mode === "address" && picked) {
    return (
      <div>
        <Group title="Customer">
          <Row>
            <div className="flex-1">
              <div className="text-[17px] font-semibold">{picked.name}</div>
              <div className="text-[14px] text-label-2">{[picked.phone, picked.email].filter(Boolean).join(" · ")}</div>
            </div>
          </Row>
        </Group>
        <Group title="Job address" footer="Where the work will be done. Defaults to the customer's address.">
          <Field label="Address" value={jobAddress} onChange={setJobAddress} placeholder="123 Main St, City" autoComplete="street-address" />
        </Group>
        <div className="px-4">
          <Button className="w-full" onClick={() => onDone(picked, jobAddress.trim())}>
            Start Estimate
          </Button>
        </div>
      </div>
    );
  }

  if (mode === "new") {
    const valid = form.name.trim().length > 1;
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          const c = addCustomer({ name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), address: form.address.trim(), notes: "" });
          setPicked(c);
          setJobAddress(c.address);
          setMode("address");
        }}
      >
        <Group title="New customer">
          <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} placeholder="Jane Smith" autoComplete="name" />
          <Field label="Mobile" type="tel" inputMode="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="(555) 555-5555" autoComplete="tel" />
          <Field label="Email" type="email" inputMode="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="jane@email.com" autoComplete="email" />
          <Field label="Address" value={form.address} onChange={(v) => setForm({ ...form, address: v })} placeholder="123 Main St, City" autoComplete="street-address" />
        </Group>
        {dup && (
          <Group title="Already a customer?">
            <Row
              onClick={() => {
                setPicked(dup);
                setJobAddress(dup.address);
                setMode("address");
              }}
            >
              <div className="flex-1">
                <div className="font-semibold">Use {dup.name}</div>
                <div className="text-[14px] text-label-2">Same phone or email found</div>
              </div>
              <ChevronRight size={20} className="text-label-3" />
            </Row>
          </Group>
        )}
        <div className="flex flex-col gap-2 px-4">
          <Button type="submit" disabled={!valid}>
            Save & Continue
          </Button>
          {customers.length > 0 && (
            <Button variant="plain" onClick={() => setMode("pick")}>
              Choose existing customer
            </Button>
          )}
        </div>
      </form>
    );
  }

  return (
    <div>
      <SearchBar value={q} onChange={setQ} placeholder="Search name, phone, address" />
      <Group>
        <Row onClick={() => setMode("new")}>
          <span className="grid size-9 place-items-center rounded-full bg-accent text-white">
            <UserPlus size={18} />
          </span>
          <span className="flex-1 text-[17px] font-semibold text-accent">New customer</span>
        </Row>
      </Group>
      <Group title={`${list.length} customer${list.length === 1 ? "" : "s"}`}>
        {list.slice(0, 60).map((c) => (
          <Row
            key={c.id}
            onClick={() => {
              setPicked(c);
              setJobAddress(c.address);
              setMode("address");
            }}
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-[17px]">{c.name}</div>
              <div className="truncate text-[14px] text-label-2">{c.address || c.phone || c.email}</div>
            </div>
            <ChevronRight size={20} className="text-label-3" />
          </Row>
        ))}
        {list.length === 0 && <div className="px-4 py-6 text-center text-label-2">No match</div>}
      </Group>
    </div>
  );
}
