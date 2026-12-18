import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import type { Customer, Estimate, Line, Section, SectionTemplate, Settings } from "../types";
import { estimateTotals, lineTotal, money, qtyLabel, sectionTotals } from "../calc";
import { MEASURES, TRADES } from "../types";
import type { Trade } from "../types";

/** Each trade heading gets its own color so customers can find Plumbing, Painting and so on at a glance. */
const TRADE_COLORS: Record<Trade, string> = {
  Demolition: "#c62828",
  "Framing & Carpentry": "#b7791f",
  Plumbing: "#0277bd",
  Electrical: "#c77700",
  HVAC: "#00838f",
  "Insulation & Drywall": "#6d6d72",
  Tile: "#5e35b1",
  Flooring: "#8d6e63",
  "Cabinets & Countertops": "#2e7d32",
  "Fixtures & Hardware": "#546e7a",
  "Doors, Trim & Windows": "#ad1457",
  Painting: "#d84315",
  Exterior: "#558b2f",
  "Cleanup & Disposal": "#455a64",
  "Permits & Fees": "#37474f",
  Other: "#616161",
};

/** Colors for the owner's own headings that aren't a trade name. */
const HEADING_COLORS: Record<string, string> = {
  "Shower & Tub Options": TRADE_COLORS.Tile,
  "Vanity & Top": TRADE_COLORS["Cabinets & Countertops"],
  "Drywall & Painting": TRADE_COLORS.Painting,
  "Dumpster Rental": TRADE_COLORS["Cleanup & Disposal"],
};

type Heading = { name: string; color: string; lines: Line[] };

/**
 * The headings a section prints under, in order: the template's own headings (e.g. Jason's bathroom list),
 * then a trade heading for anything added from the price book that isn't under one of them.
 */
function sectionHeadings(sec: Section, tpl: SectionTemplate | undefined): Heading[] {
  const groups = tpl?.groups ?? [];
  const keyOf = (l: Line) => groups.find((g) => (l.priceItemId && g.itemIds.includes(l.priceItemId)) || (l.group && g.name === l.group))?.name ?? l.trade;
  const order = [...groups.map((g) => g.name), ...TRADES.filter((t) => !groups.some((g) => g.name === t))];
  const lines = sec.lines.filter((l) => l.qty > 0);
  return order
    .map((name) => {
      const list = lines.filter((l) => keyOf(l) === name);
      const color = HEADING_COLORS[name] ?? TRADE_COLORS[name as Trade] ?? TRADE_COLORS[list[0]?.trade ?? "Other"] ?? TRADE_COLORS.Other;
      return { name, color, lines: list };
    })
    .filter((h) => h.lines.length);
}

/** The color mixed with white, for the heading's light background. */
function tint(hex: string, keep = 0.12) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(255 - (255 - c) * keep);
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

export type PdfDetail = "full" | "summary";

const INK = "#1c1c1e";
const MUTED = "#6c6c70";
const LINE = "#e5e5ea";
const SOFT = "#f5f5f7";

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 44, fontSize: 9.5, color: INK, fontFamily: "Helvetica", lineHeight: 1.35 },
  header: { alignItems: "center", marginBottom: 16 },
  logo: { width: 130, height: 117, objectFit: "contain" },
  wordmark: { fontSize: 20, fontFamily: "Helvetica-Bold", lineHeight: 1.2 },
  tagline: { fontSize: 8.5, color: MUTED, marginTop: 2 },
  company: { textAlign: "center", fontSize: 8.5, color: MUTED, marginTop: 6 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderBottomWidth: 2, paddingBottom: 8, marginBottom: 14 },
  title: { fontSize: 26, fontFamily: "Helvetica-Bold", lineHeight: 1.2 },
  meta: { flexDirection: "row", gap: 18 },
  metaLabel: { fontSize: 7.5, color: MUTED, textTransform: "uppercase", letterSpacing: 0.6 },
  metaValue: { fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 1 },
  parties: { flexDirection: "row", gap: 16, marginBottom: 16 },
  party: { flex: 1, backgroundColor: SOFT, borderRadius: 6, padding: 10 },
  partyName: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 3 },
  note: { marginBottom: 16, fontSize: 9.5, color: INK },
  section: { marginBottom: 14 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6, paddingHorizontal: 8, borderRadius: 4, color: "#fff" },
  sectionName: { fontSize: 11.5, fontFamily: "Helvetica-Bold" },
  tradeHead: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingVertical: 3, paddingHorizontal: 6, borderLeftWidth: 3, borderRadius: 2 },
  tradeName: { fontSize: 8.5, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.5 },
  row: { flexDirection: "row", paddingVertical: 3.5, paddingHorizontal: 8, borderBottomWidth: 0.4, borderBottomColor: LINE },
  cItem: { flex: 1, paddingRight: 8 },
  cQty: { width: 64, textAlign: "right" },
  cPrice: { width: 70, textAlign: "right" },
  cAmt: { width: 74, textAlign: "right", fontFamily: "Helvetica-Bold" },
  colHead: { flexDirection: "row", paddingHorizontal: 8, paddingTop: 5, fontSize: 7.5, color: MUTED, textTransform: "uppercase" },
  measures: { marginTop: 4, paddingHorizontal: 8, fontSize: 8.5, color: MUTED },
  sectionNotes: { marginTop: 5, paddingHorizontal: 8, fontSize: 8.5, color: MUTED, fontStyle: "italic" },
  sectionTotal: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 8, paddingTop: 5, fontFamily: "Helvetica-Bold" },
  summaryWrap: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, gap: 20 },
  sectionSummary: { flex: 1 },
  totals: { width: 220, borderRadius: 6, backgroundColor: SOFT, padding: 12 },
  tRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.5 },
  grand: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1.2, marginTop: 5, paddingTop: 6 },
  grandText: { fontSize: 14, fontFamily: "Helvetica-Bold" },
  terms: { marginTop: 18, fontSize: 8, color: MUTED, lineHeight: 1.5 },
  h3: { fontSize: 9, fontFamily: "Helvetica-Bold", color: INK, marginBottom: 3, textTransform: "uppercase", letterSpacing: 0.5 },
  sign: { flexDirection: "row", gap: 24, marginTop: 26 },
  signBox: { flex: 1, borderTopWidth: 0.8, paddingTop: 4, fontSize: 8, color: MUTED },
  footer: { position: "absolute", bottom: 24, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: MUTED },
});

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export function EstimatePDF({
  est,
  customer,
  settings,
  detail = "full",
  templates = [],
}: {
  est: Estimate;
  customer?: Customer;
  settings: Settings;
  detail?: PdfDetail;
  templates?: SectionTemplate[];
}) {
  const brand = settings.brandColor || INK;
  const totals = estimateTotals(est, settings);
  const created = new Date(est.createdAt);
  const valid = new Date(created.getTime() + settings.validDays * 86400000);
  const companyLines = [settings.address, settings.phone, settings.email, settings.website].filter(Boolean);

  return (
    <Document title={`Estimate ${est.number} - ${customer?.name ?? ""}`} author={settings.companyName} creator={settings.companyName}>
      <Page size="LETTER" style={s.page} wrap>
        {/* Header: the logo centered on top, contact details under it */}
        <View style={s.header}>
          {settings.logoDataUrl ? (
            // eslint-disable-next-line jsx-a11y/alt-text
            <Image src={settings.logoDataUrl} style={s.logo} />
          ) : (
            <View style={{ alignItems: "center" }}>
              <Text style={[s.wordmark, { color: brand }]}>{settings.companyName}</Text>
              {settings.tagline ? <Text style={s.tagline}>{settings.tagline}</Text> : null}
            </View>
          )}
          {companyLines.length ? <Text style={s.company}>{companyLines.join("   ·   ")}</Text> : null}
        </View>

        {/* Title + meta */}
        <View style={[s.titleRow, { borderBottomColor: brand }]}>
          <Text style={[s.title, { color: brand }]}>ESTIMATE</Text>
          <View style={s.meta}>
            <View>
              <Text style={s.metaLabel}>Estimate #</Text>
              <Text style={s.metaValue}>{est.number}</Text>
            </View>
            <View>
              <Text style={s.metaLabel}>Date</Text>
              <Text style={s.metaValue}>{fmtDate(created)}</Text>
            </View>
            <View>
              <Text style={s.metaLabel}>Valid until</Text>
              <Text style={s.metaValue}>{fmtDate(valid)}</Text>
            </View>
          </View>
        </View>

        {/* Parties */}
        <View style={s.parties}>
          <View style={s.party}>
            <Text style={s.metaLabel}>Prepared for</Text>
            <Text style={s.partyName}>{customer?.name ?? ""}</Text>
            {customer?.phone ? <Text>{customer.phone}</Text> : null}
            {customer?.email ? <Text>{customer.email}</Text> : null}
          </View>
          <View style={s.party}>
            <Text style={s.metaLabel}>Job address</Text>
            <Text style={s.partyName}>{est.jobAddress || customer?.address || ""}</Text>
            {est.title ? <Text>{est.title}</Text> : null}
          </View>
        </View>

        {est.notes ? <Text style={s.note}>{est.notes}</Text> : null}

        {/* Sections */}
        {est.sections.map((sec, i) => {
          const st = sectionTotals(sec);
          const headings = sectionHeadings(sec, templates.find((t) => t.id === sec.templateId));
          const lines = sec.lines.filter((l) => l.qty > 0);
          if (!lines.length && !sec.notes) return null;
          return (
            <View key={sec.id} style={s.section} wrap>
              <View style={[s.sectionHead, { backgroundColor: brand }]} wrap={false} minPresenceAhead={60}>
                <Text style={s.sectionName}>
                  {String(i + 1).padStart(2, "0")}  {sec.name}
                </Text>
                <Text style={s.sectionName}>{money(st.subtotal)}</Text>
              </View>
              {(() => {
                const m = MEASURES.filter((x) => (sec.measures?.[x.key] ?? 0) > 0).map((x) => `${x.label} ${qtyLabel(sec.measures![x.key]!)} ${x.unit}`);
                return m.length ? <Text style={s.measures}>Measurements: {m.join("  ·  ")}</Text> : null;
              })()}
              {detail === "full" && (
                <View style={s.colHead}>
                  <Text style={s.cItem}>Description</Text>
                  <Text style={s.cQty}>Qty</Text>
                  <Text style={s.cPrice}>Unit price</Text>
                  <Text style={s.cAmt}>Amount</Text>
                </View>
              )}
              {headings.map((h) => (
                <View key={h.name} wrap>
                  <View style={[s.tradeHead, { backgroundColor: tint(h.color), borderLeftColor: h.color }]} wrap={false} minPresenceAhead={20}>
                    <Text style={[s.tradeName, { color: h.color }]}>{h.name}</Text>
                    {detail === "summary" ? (
                      <Text style={[s.tradeName, { color: h.color }]}>{money(h.lines.reduce((a, l) => a + lineTotal(l), 0))}</Text>
                    ) : null}
                  </View>
                  {h.lines.map((l) => (
                      <View key={l.id} style={s.row} wrap={false}>
                        <Text style={s.cItem}>{l.name}</Text>
                        {detail === "full" ? (
                          <>
                            <Text style={s.cQty}>
                              {qtyLabel(l.qty)} {l.unit === "each" || l.unit === "job" || l.unit === "allowance" ? "" : l.unit}
                            </Text>
                            <Text style={s.cPrice}>{money(l.unitPrice)}</Text>
                            <Text style={s.cAmt}>{money(lineTotal(l))}</Text>
                          </>
                        ) : (
                          <Text style={s.cQty}>
                            {qtyLabel(l.qty)} {l.unit === "each" || l.unit === "job" || l.unit === "allowance" ? "" : l.unit}
                          </Text>
                        )}
                      </View>
                    ))}
                </View>
              ))}
              {sec.notes ? <Text style={s.sectionNotes}>Note: {sec.notes}</Text> : null}
              <View style={s.sectionTotal}>
                <Text>
                  {sec.name} subtotal   {money(st.subtotal)}
                </Text>
              </View>
            </View>
          );
        })}

        {/* Summary */}
        <View style={s.summaryWrap} wrap={false}>
          <View style={s.sectionSummary}>
            <Text style={s.h3}>Project summary</Text>
            {est.sections.map((sec) => (
              <View key={sec.id} style={s.tRow}>
                <Text>{sec.name}</Text>
                <Text>{money(sectionTotals(sec).subtotal)}</Text>
              </View>
            ))}
          </View>
          <View style={s.totals}>
            <View style={s.tRow}>
              <Text>Subtotal</Text>
              <Text>{money(totals.subtotal)}</Text>
            </View>
            {totals.discount > 0 ? (
              <View style={s.tRow}>
                <Text>Discount</Text>
                <Text>-{money(totals.discount)}</Text>
              </View>
            ) : null}
            {settings.taxRatePct > 0 ? (
              <View style={s.tRow}>
                <Text>Tax ({settings.taxRatePct}%)</Text>
                <Text>{money(totals.tax)}</Text>
              </View>
            ) : null}
            <View style={[s.grand, { borderTopColor: brand }]}>
              <Text style={s.grandText}>Total</Text>
              <Text style={[s.grandText, { color: brand }]}>{money(totals.total)}</Text>
            </View>
            {settings.depositPct > 0 ? (
              <View style={[s.tRow, { marginTop: 4 }]}>
                <Text>Deposit due ({settings.depositPct}%)</Text>
                <Text>{money(totals.deposit)}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Terms + acceptance */}
        <View wrap={false}>
          {settings.terms ? (
            <View style={s.terms}>
              <Text style={s.h3}>Terms</Text>
              <Text>{settings.terms}</Text>
            </View>
          ) : null}
          <View style={s.sign}>
            <Text style={s.signBox}>Customer signature</Text>
            <Text style={s.signBox}>Date</Text>
            <Text style={s.signBox}>{settings.companyName}</Text>
          </View>
        </View>

        <View style={s.footer} fixed>
          <Text>
            {settings.companyName} · Estimate #{est.number}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
