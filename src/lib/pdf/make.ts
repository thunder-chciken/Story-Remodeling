"use client";

import { createElement } from "react";
import type { Customer, Estimate, SectionTemplate, Settings } from "../types";
import type { PdfDetail } from "./EstimatePDF";

/** The Story Remodeling logo, used on the PDF when no logo was uploaded in Settings. */
async function defaultLogo(): Promise<string> {
  try {
    const b = await fetch("/story-logo.png").then((r) => (r.ok ? r.blob() : null));
    if (!b) return "";
    return await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.onerror = () => res("");
      fr.readAsDataURL(b);
    });
  } catch {
    return "";
  }
}

/** Builds the estimate PDF in the browser. Loaded on demand so the main app stays light. */
export async function makeEstimatePdf(
  est: Estimate,
  customer: Customer | undefined,
  settings: Settings,
  detail: PdfDetail,
  templates: SectionTemplate[] = [],
): Promise<Blob> {
  const [{ pdf }, { EstimatePDF }] = await Promise.all([import("@react-pdf/renderer"), import("./EstimatePDF")]);
  if (!settings.logoDataUrl) settings = { ...settings, logoDataUrl: await defaultLogo() };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const doc = createElement(EstimatePDF, { est, customer, settings, detail, templates }) as any;
  return pdf(doc).toBlob();
}

export function pdfFileName(est: Estimate, customer?: Customer) {
  const name = (customer?.name ?? "Customer").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  return `Story-Remodeling-Estimate-${est.number}-${name}.pdf`;
}

export async function blobToBase64(b: Blob): Promise<string> {
  const buf = new Uint8Array(await b.arrayBuffer());
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) bin += String.fromCharCode(...buf.subarray(i, i + chunk));
  return btoa(bin);
}
