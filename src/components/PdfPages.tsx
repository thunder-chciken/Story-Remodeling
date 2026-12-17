"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

/**
 * Draws every page of a PDF as pictures, so the preview shows on any device. A plain <iframe> shows only
 * an "Open" button in browsers set to download PDFs, and only the first page on iPhone.
 * The worker file in /public is copied from pdfjs-dist; keep the two at the same version.
 */
export default function PdfPages({ blob }: { blob: Blob }) {
  const pages = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ok" | "err">("loading");

  useEffect(() => {
    const el = pages.current;
    if (!el) return;
    let cancelled = false;
    let destroy: (() => unknown) | undefined;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
        destroy = () => task.destroy();
        const doc = await task.promise;
        const width = el.clientWidth || 600;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const drawn: HTMLCanvasElement[] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const vp = page.getViewport({ scale: (width / page.getViewport({ scale: 1 }).width) * dpr });
          const c = document.createElement("canvas");
          c.width = Math.floor(vp.width);
          c.height = Math.floor(vp.height);
          c.className = "block h-auto w-full rounded-md bg-white shadow-lg";
          c.setAttribute("role", "img");
          c.setAttribute("aria-label", `Estimate page ${i} of ${doc.numPages}`);
          await page.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          if (cancelled) return;
          drawn.push(c);
        }
        el.replaceChildren(...drawn);
        setState("ok");
      } catch (e) {
        if (cancelled) return; // a newer PDF replaced this one mid-draw
        console.error(e);
        setState("err");
      }
    })();
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [blob]);

  return (
    <div className="relative">
      {state === "loading" && (
        <div className="grid h-[50dvh] place-items-center">
          <Loader2 className="animate-spin text-label-3" size={32} />
        </div>
      )}
      {state === "err" && <p className="py-16 text-center text-[16px] text-label-2">Couldn&apos;t show the preview. Use Save to open the PDF.</p>}
      <div ref={pages} className="space-y-4" />
    </div>
  );
}
