"use client";

import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import CustomerPicker from "./CustomerPicker";
import { Sheet } from "./ui";

export default function NewEstimateSheet({ open, onClose, customerId }: { open: boolean; onClose: () => void; customerId?: string }) {
  const router = useRouter();
  const createEstimate = useStore((s) => s.createEstimate);
  return (
    <Sheet open={open} onClose={onClose} title="New Estimate" tall>
      <CustomerPicker
        initialCustomerId={customerId}
        onDone={(c, addr) => {
          const est = createEstimate(c.id, addr);
          onClose();
          router.push(`/estimates/${est.id}?add=1`);
        }}
      />
    </Sheet>
  );
}
