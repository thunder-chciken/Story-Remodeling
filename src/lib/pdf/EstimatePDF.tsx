import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";
import type { Customer, Estimate, Settings } from "../types";
import { estimateTotals, lineTotal, money, qtyLabel, sectionTotals, tradeTotals } from "../calc";
import { MEASURES, TRADES } from "../types";

export type PdfDetail = "full" | "summary";

const INK = "#1c1c1e";
const MUTED = "#6c6c70";
const LINE = "#e5e5ea";
const SOFT = "#f5f5f7";

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 44, fontSize: 9.5, color: INK, fontFamily: "Helvetica", lineHeight: 1.35 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 },
  logo: { width: 150, height: 60, objectFit: "contain", objectPositionX: 0 },
  wordmark: { fontSize: 20, fontFamily: "Helvetica-Bold", lineHeight: 1.2 },
  tagline: { fontSize: 8.5, color: MUTED, marginTop: 2 },
  company: { textAlign: "right", fontSize: 8.5, color: MUTED, lineHeight: 1.5 },
  companyName: { fontSize: 10, fontFamily: "Helvetica-Bold", color: INK },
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
  tradeHead: { flexDirection: "row", justifyContent: "space-between", marginTop: 7, paddingHorizontal: 8, paddingBottom: 2, borderBottomWidth: 0.6, borderBottomColor: LINE },
  tradeName: { fontSize: 8.5, fontFamily: "Helvetica-Bold", color: MUTED, textTransform: "uppercase", letterSpacing: 0.5 },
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

export function EstimatePDF({ est, customer, settings, detail = "full" }: { est: Estimate; customer?: Customer; settings: Settings; detail?: PdfDetail }) {
  const brand = settings.brandColor || INK;
  const totals = estimateTotals(est, settings);
  const created = new Date(est.createdAt);
  const valid = new Date(created.getTime() + settings.validDays * 86400000);
  const companyLines = [settings.address, settings.phone, settings.email, settings.website, settings.license && `License ${settings.license}`].filter(Boolean);

  return (
    <Document title={`Estimate ${est.number} - ${customer?.name ?? ""}`} author={settings.companyName} creator={settings.companyName}>
      <Page size="LETTER" style={s.page} wrap>
        {/* Header */}
        <View style={s.header} fixed={false}>
          <View>
            {settings.logoDataUrl ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={settings.logoDataUrl} style={s.logo} />
            ) : (
              <View>
                <Text style={[s.wordmark, { color: brand }]}>{settings.companyName}</Text>
                {settings.tagline ? <Text style={s.tagline}>{settings.tagline}</Text> : null}
              </View>
            )}
          </View>
          <View style={s.company}>
            <Text style={s.companyName}>{settings.companyName}</Text>
            {companyLines.map((l, i) => (
              <Text key={i}>{l}</Text>
            ))}
          </View>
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
          const byTrade = tradeTotals(sec);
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
              {TRADES.filter((t) => byTrade.has(t)).map((trade) => (
                <View key={trade} wrap>
                  <View style={s.tradeHead} wrap={false} minPresenceAhead={20}>
                    <Text style={s.tradeName}>{trade}</Text>
                    {detail === "summary" ? <Text style={s.tradeName}>{money(byTrade.get(trade)!.total)}</Text> : null}
                  </View>
                  {lines
                    .filter((l) => l.trade === trade)
                    .map((l) => (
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
