"use client";

import { useEffect, useState } from "react";
import { viewing } from "@/lib/team/view";
import { useParams, useRouter } from "next/navigation";
import { Download, Mail, MessageSquare, Share2, CheckCircle2, Loader2, Maximize2, Pencil, Send } from "lucide-react";
import PdfPages from "@/components/PdfPages";
import { scheduleFollowUp } from "@/lib/schedule/followup";
import { useCustomer, useEstimate, useStore } from "@/lib/store";
import { estimateTotals, money } from "@/lib/calc";
import { blobToBase64, makeEstimatePdf, pdfFileName } from "@/lib/pdf/make";
import type { PdfDetail } from "@/lib/pdf/EstimatePDF";
import { Button, Field, Group, NavBar, TextArea } from "@/components/ui";

type Toast = { kind: "ok" | "err"; text: string } | null;

export default function SendPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const est = useEstimate(id);
  const customer = useCustomer(est?.customerId);
  const settings = useStore((s) => s.settings);
  const templates = useStore((s) => s.templates);
  const logEvent = useStore((s) => s.logEvent);

  const [detail, setDetail] = useState<PdfDetail>("full");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string>("");
  const [builtFor, setBuiltFor] = useState<PdfDetail | null>(null);
  const building = builtFor !== detail;
  const [to, setTo] = useState(customer?.email ?? "");
  // Every estimate email also goes to these (Settings → Copy emails to).
  const [copies, setCopies] = useState(settings.copyTo ?? "");
  const ccList = copies.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const firstName = (customer?.name ?? "").split(" ")[0] || "there";
  const [message, setMessage] = useState(
    `Hi ${firstName},\n\nThank you for having us out. Your estimate from ${settings.companyName} is attached. Take a look and let us know if you have any questions — we're happy to walk through it with you.\n\nThank you,\n${settings.companyName}${settings.phone ? `\n${settings.phone}` : ""}`,
  );
  const [sending, setSending] = useState(false);
  // The PDF pops up first, full screen; "Looks good, send" closes it and leaves the send options.
  const [previewOpen, setPreviewOpen] = useState(true);
  const [toast, setToast] = useState<Toast>(null);
  // Shown after an email goes out: who it went to and when.
  const [sent, setSent] = useState<{ to: string; cc: string[]; at: Date } | null>(null);

  // Build the PDF whenever the detail level changes; edits happen on the estimate screen.
  useEffect(() => {
    if (!est) return;
    let cancelled = false;
    makeEstimatePdf(est, customer, settings, detail, templates)
      .then((b) => {
        if (cancelled) return;
        setBlob(b);
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(b);
        });
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setToast({ kind: "err", text: "Could not build the PDF. Check the logo image in Settings." });
      })
      .finally(() => {
        if (!cancelled) setBuiltFor(detail);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!previewOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPreviewOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [previewOpen]);

  if (!est) return null;
  const totals = estimateTotals(est, settings);
  const filename = pdfFileName(est, customer);
  const file = () => (blob ? new File([blob], filename, { type: "application/pdf" }) : null);

  const download = () => {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    logEvent(est.id, { kind: "download" });
  };

  const sendEmail = async () => {
    if (!blob) return;
    if (viewing()) return setToast({ kind: "err", text: "View only: you're looking at someone else's app, so nothing is sent." });
    setSending(true);
    try {
      const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c1c1e">${message
        .split("\n")
        .map((l) => (l ? l.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!) : "&nbsp;"))
        .join("<br>")}<p style="margin-top:20px;color:#6c6c70;font-size:13px">Estimate #${est.number} · Total ${money(totals.total)}</p></div>`;
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(settings.sendKey ? { "x-app-key": settings.sendKey } : {}) },
        body: JSON.stringify({
          to,
          subject: `Your estimate from ${settings.companyName} (#${est.number})`,
          html,
          text: message,
          cc: ccList,
          filename,
          pdfBase64: await blobToBase64(blob),
          replyTo: settings.email || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        logEvent(est.id, { kind: "email", to });
        setSent({ to, cc: ccList.filter((x) => x.toLowerCase() !== to.toLowerCase()), at: new Date() });
        // A 3-day follow-up on the Schedule that also emails Matt and Jason (Settings → Copy emails to).
        const remindTo = (settings.copyTo ?? "").split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
        scheduleFollowUp({
          estimateId: est.id,
          number: est.number,
          customerName: customer?.name ?? "",
          phone: customer?.phone,
          total: money(totals.total),
          remindTo: remindTo.length ? remindTo : ccList,
        }).catch(() => {});
      } else if (data.code === "not_configured") {
        // Fallback: share the PDF through the device (Mail, Messages, etc.)
        setToast({ kind: "err", text: "Email isn't set up on the server yet. Use Share to send it from this tablet." });
      } else {
        setToast({ kind: "err", text: data.error ?? "Email failed. Try again." });
      }
    } catch {
      setToast({ kind: "err", text: "No connection. Try again when you have signal, or use Share." });
    } finally {
      setSending(false);
    }
  };

  const share = async (kind: "text" | "share") => {
    const f = file();
    const text = kind === "text" ? `Hi ${firstName}, here is your estimate from ${settings.companyName}. Total ${money(totals.total)}. Any questions, just reply!` : message;
    if (f && navigator.canShare?.({ files: [f] })) {
      try {
        await navigator.share({ files: [f], title: `Estimate #${est.number}`, text });
        logEvent(est.id, { kind, to: kind === "text" ? phone : undefined });
        setToast({ kind: "ok", text: "Shared" });
      } catch {
        /* user cancelled */
      }
      return;
    }
    if (kind === "text" && phone) {
      // No file sharing on this device: open Messages with the note, and download the PDF to attach.
      download();
      const isApple = /iPad|iPhone|Macintosh/.test(navigator.userAgent);
      window.location.assign(`sms:${phone.replace(/[^\d+]/g, "")}${isApple ? "&" : "?"}body=${encodeURIComponent(text)}`);
      logEvent(est.id, { kind: "text", to: phone });
      return;
    }
    download();
    setToast({ kind: "err", text: "Sharing isn't available here, so the PDF was downloaded instead." });
  };

  const done = est.events.length > 0;
  const spinner = (
    <div className="grid h-[50dvh] place-items-center">
      <Loader2 className="animate-spin text-label-3" size={32} />
    </div>
  );
  const detailToggle = (
    <div className="flex shrink-0 rounded-xl bg-[#e3e3e8] p-0.5" role="tablist" aria-label="PDF detail">
      {(
        [
          ["full", "Itemized"],
          ["summary", "No unit prices"],
        ] as const
      ).map(([k, label]) => (
        <button
          key={k}
          onClick={() => setDetail(k)}
          aria-selected={detail === k}
          role="tab"
          className={`rounded-[10px] px-3 py-1.5 text-[14px] font-semibold ${detail === k ? "bg-card shadow-sm" : "text-label-2"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <main className="min-h-dvh pb-16">
      <NavBar title="Review & Send" back={`/estimates/${est.id}`} backLabel="Estimate" />

      <div className="lg:grid lg:grid-cols-[1fr_420px] lg:gap-2">
        {/* Preview */}
        <div className="px-4 pt-4 md:px-8 lg:pr-2">
          <div className="mb-3 flex items-center justify-between gap-3">
            {detailToggle}
            <button onClick={() => setPreviewOpen(true)} className="tap flex items-center gap-1.5 text-[15px] font-semibold text-blue">
              <Maximize2 size={16} /> Full screen
            </button>
          </div>
          <div className="max-h-[70dvh] overflow-y-auto rounded-2xl bg-[#e3e3e8] p-3 lg:max-h-[calc(100dvh-9rem)]">
            {blob && !building && !previewOpen ? <PdfPages key={url} blob={blob} /> : spinner}
          </div>
        </div>

        {/* Send panel */}
        <div className="pt-4">
          <div className="mx-4 mb-4 rounded-2xl bg-card p-4 md:mx-8 lg:mx-4">
            <div className="text-[13px] text-label-2">Estimate #{est.number} for {customer?.name}</div>
            <div className="text-[30px] font-bold tracking-tight tabular-nums">{money(totals.total)}</div>
            {settings.depositPct > 0 && <div className="text-[14px] text-label-2">Deposit {money(totals.deposit)}</div>}
          </div>

          <Group title="Email" className="lg:mx-4!">
            <Field label="To" type="email" inputMode="email" value={to} onChange={setTo} placeholder="customer@email.com" />
            <Field label="Copies" type="email" inputMode="email" value={copies} onChange={setCopies} placeholder="you@email.com" />
            <TextArea value={message} onChange={setMessage} rows={6} />
          </Group>
          <div className="mx-4 mb-6 md:mx-8 lg:mx-4">
            <Button className="w-full" onClick={sendEmail} disabled={!blob || sending || !to}>
              {sending ? <Loader2 className="animate-spin" size={20} /> : <Mail size={20} />} Email PDF
            </Button>
          </div>

          <Group title="Text" className="lg:mx-4!" footer="Opens the share sheet. Pick Messages and the PDF is attached.">
            <Field label="Mobile" type="tel" inputMode="tel" value={phone} onChange={setPhone} placeholder="(555) 555-5555" />
          </Group>
          <div className="mx-4 mb-6 grid grid-cols-3 gap-2 md:mx-8 lg:mx-4">
            <Button variant="secondary" onClick={() => share("text")} disabled={!blob}>
              <MessageSquare size={19} /> Text
            </Button>
            <Button variant="secondary" onClick={() => share("share")} disabled={!blob}>
              <Share2 size={19} /> Share
            </Button>
            <Button variant="secondary" onClick={download} disabled={!blob}>
              <Download size={19} /> Save
            </Button>
          </div>

          {done && (
            <Group title="History" className="lg:mx-4!">
              {[...est.events].reverse().map((ev, i) => (
                <div key={i} className="flex items-center gap-3 border-b border-sep px-4 py-2.5 text-[15px] last:border-0">
                  <CheckCircle2 size={18} className="text-green" />
                  <span className="flex-1 capitalize">
                    {ev.kind === "text" ? "Text opened" : ev.kind}
                    {ev.to ? ` · ${ev.to}` : ""}
                  </span>
                  <span className="text-[13px] text-label-2">{new Date(ev.at).toLocaleString()}</span>
                </div>
              ))}
            </Group>
          )}
          <div className="mx-4 md:mx-8 lg:mx-4">
            <Button variant="plain" className="w-full" onClick={() => router.push(`/estimates/${est.id}`)}>
              Back to editing
            </Button>
          </div>
        </div>
      </div>

      {previewOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#3a3a3c]" role="dialog" aria-modal="true" aria-label="Estimate preview">
          <div className="pt-safe bg-bg shadow-sm">
            <div className="mx-auto flex max-w-[860px] items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[20px] font-bold">Preview</div>
                <div className="truncate text-[14px] text-label-2">
                  Estimate #{est.number}
                  {customer?.name ? ` · ${customer.name}` : ""} · {money(totals.total)}
                </div>
              </div>
              {detailToggle}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-4">
            <div className="mx-auto max-w-[820px]">{blob && !building ? <PdfPages key={url} blob={blob} /> : spinner}</div>
          </div>
          <div className="pb-safe bg-bg shadow-[0_-1px_0_rgba(0,0,0,0.08)]">
            <div className="mx-auto grid max-w-[820px] grid-cols-2 gap-3 px-4 py-3">
              <Button variant="secondary" onClick={() => router.push(`/estimates/${est.id}`)}>
                <Pencil size={19} /> Make changes
              </Button>
              <Button onClick={() => setPreviewOpen(false)} disabled={!blob || building}>
                <Send size={19} /> Looks good, send
              </Button>
            </div>
          </div>
        </div>
      )}

      {sent && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Email sent">
          <div className="animate-fade w-full max-w-[420px] rounded-2xl bg-white p-6 text-center shadow-2xl">
            <CheckCircle2 size={64} className="mx-auto text-[#248a3d]" aria-hidden />
            <h2 className="mt-3 text-[26px] font-bold">Email sent</h2>
            <p className="mt-1 text-[17px] text-label-2">
              Estimate #{est.number} · {money(totals.total)} ·{" "}
              {sent.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
            </p>
            <div className="mt-5 space-y-2 rounded-xl bg-[#f2f2f7] p-4 text-left text-[16px]">
              <p>
                <span className="font-semibold">To:</span> {sent.to}
              </p>
              {sent.cc.length ? (
                <p>
                  <span className="font-semibold">Copies:</span> {sent.cc.join(", ")}
                </p>
              ) : null}
            </div>
            <div className="mt-6 grid gap-3">
              <Button onClick={() => router.push(`/estimates/${est.id}`)}>Done</Button>
              <Button variant="secondary" onClick={() => setSent(null)}>
                Stay on this page
              </Button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4" role="status">
          <div className={`animate-fade rounded-full px-5 py-3 text-[15px] font-semibold text-white shadow-xl ${toast.kind === "ok" ? "bg-[#248a3d]" : "bg-[#1c1c1e]"}`}>
            {toast.text}
          </div>
        </div>
      )}
    </main>
  );
}
