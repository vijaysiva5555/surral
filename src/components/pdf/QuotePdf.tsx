/* eslint-disable @typescript-eslint/no-explicit-any, jsx-a11y/alt-text */
/* PDF of a quotation. It reproduces the live preview (components/QuotePreview.tsx) — same blocks, colours and
   proportions: every size here is the preview's px value × 0.75 (preview = 794 px wide, A4 = 595 pt). */
import React from "react";
import { Document, Page, Text, View, Image, StyleSheet, Font } from "@react-pdf/renderer";
import { lineTotal, lineUnit, displayNumber, isHeading, lineNumbers } from "@/lib/quoteCalc";
import { inr } from "@/lib/format";
import { fit } from "@/lib/imageSize";
import {
  QUOTE_COLORS, PREVIEW_WIDTH, PX, QUOTE_COLS, QUOTE_HEADS, hasDiscount, quoteColumnIdx, pctLabel as pct, quoteMeta, quoteTotalRows,
  hasBank, firstPackageIndex, footerContact, companyContact, customerAddress, subItemParts, consistsList, consistsHeading, consistsTable, hasConsists, type ConsistsRow,
} from "@/lib/quoteLayout";

Font.registerHyphenationCallback((w) => [w]);

const { BRAND, NAVY, INK, MUTED, FAINT, LINE, ZEBRA, SOFT, HEAD_LINE } = QUOTE_COLORS;
const p = (px: number) => Math.round(px * PX * 100) / 100;
const B = "Helvetica-Bold";
const BI = "Helvetica-BoldOblique";   // the company name
const GUTTER = p(34);
const FOOTER_H = p(52);   // the footer band pinned to the bottom of every page

// column widths in pt; the description column takes what is left of the content width
const CONTENT = p(PREVIEW_WIDTH) - 2 * GUTTER;
/** widths of the printed columns (by their index in QUOTE_COLS); without Disc. the description is wider */
function colWidths(idx: number[]) {
  const fixed = idx.reduce((a, i) => a + p(QUOTE_COLS[i]), 0);
  return Object.fromEntries(idx.map((i) => [i, QUOTE_COLS[i] ? p(QUOTE_COLS[i]) : CONTENT - fixed])) as Record<number, number>;
}
const RIGHT = new Set([5, 7, 8]);

const s = StyleSheet.create({
  page: { paddingTop: p(28), paddingBottom: FOOTER_H + p(16), fontFamily: "Helvetica", color: INK, backgroundColor: "#fff" },
  cap: { fontSize: p(8), fontFamily: B, letterSpacing: p(0.9), color: MUTED },
  section: { paddingHorizontal: GUTTER },
  heading: { fontSize: p(8), fontFamily: B, letterSpacing: p(0.9), color: BRAND, borderBottomWidth: p(2), borderBottomColor: BRAND, paddingBottom: p(3), alignSelf: "flex-start" },
  th: { backgroundColor: NAVY, color: "#fff", fontFamily: B, fontSize: p(8.5), letterSpacing: p(0.4), paddingVertical: p(7), paddingHorizontal: p(4), borderRightWidth: 0.75, borderRightColor: HEAD_LINE, justifyContent: "center" },
  td: { paddingVertical: p(6), paddingHorizontal: p(5), fontSize: p(10.5) },
});

const Cap = ({ children, style }: { children: React.ReactNode; style?: any }) => <Text style={[s.cap, style]}>{String(children).toUpperCase()}</Text>;
const Heading = ({ children }: { children: string }) => <Text style={s.heading}>{children.toUpperCase()}</Text>;

export default function QuotePdf({ q, logo, graco, images = [] }: { q: any; logo?: any; graco?: any; images?: any[] }) {
  const co = q.company ?? {}, cu = q.customer ?? {}, t = q.totals ?? {};
  const lines: any[] = q.lines ?? [];
  const nos = lineNumbers(lines);   // S.No starts again below every heading
  const idx = quoteColumnIdx(hasDiscount(lines));   // no Disc. column when nothing is discounted
  const COLS = colWidths(idx);
  const terms: any[] = q.terms ?? [];
  const firstPk = firstPackageIndex(q);
  const contact = companyContact(co);

  return (
    <Document title={`Quotation ${displayNumber(q)}`} author={co.name}>
      <Page size="A4" style={s.page}>
        {/* accent edge (every page) */}
        <View fixed style={{ position: "absolute", top: 0, left: 0, right: 0, height: p(6), flexDirection: "row" }}>
          <View style={{ width: p(132), backgroundColor: BRAND }} />
          <View style={{ flex: 1, backgroundColor: NAVY }} />
        </View>

        {/* running header on continuation pages */}
        <View fixed style={s.section} render={({ pageNumber }) => pageNumber > 1 ? (
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: p(10), paddingBottom: p(5), borderBottomWidth: 0.75, borderBottomColor: LINE }}>
            <Text style={{ fontFamily: BI, fontSize: p(9.5), color: NAVY }}>{co.name}</Text>
            <Text style={{ fontSize: p(9.5), color: MUTED }}>Quotation {displayNumber(q)} · {cu.name}</Text>
          </View>) : null} />

        <View style={s.section}>
          {/* ---- letterhead ---- */}
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: p(84) }}>{logo && <Image src={{ data: logo.data, format: logo.format }} style={fit(logo, p(82), p(70))} />}</View>
            <View style={{ flex: 1, alignItems: "center", marginHorizontal: p(14) }}>
              <Text style={{ fontSize: p(21), fontFamily: BI, letterSpacing: p(0.2), color: NAVY, lineHeight: 1.15, textAlign: "center" }}>{co.name}</Text>
              {!!co.tagline && <Text style={{ fontSize: p(8.5), fontFamily: B, letterSpacing: p(0.5), color: BRAND, marginTop: p(4), textAlign: "center" }}>{String(co.tagline).toUpperCase()}</Text>}
            </View>
            <View style={{ width: p(84), alignItems: "flex-end" }}>{graco && <Image src={{ data: graco.data, format: graco.format }} style={fit(graco, p(82), p(58))} />}</View>
          </View>

          {/* ---- contact block: address, then phone / web / GSTIN ---- */}
          <View style={{ borderTopWidth: 0.75, borderBottomWidth: 0.75, borderColor: LINE, marginTop: p(12), paddingVertical: p(6), alignItems: "center" }}>
            {!!contact.address && <Text style={{ fontSize: p(8.5), color: MUTED, textAlign: "center" }}>{contact.address}</Text>}
            {contact.items.length > 0 && (
              <Text style={{ fontSize: p(8.5), color: MUTED, textAlign: "center", marginTop: p(3) }}>
                {contact.items.map((it, i) => (
                  <Text key={i}>{i ? "    ·    " : ""}<Text style={it.bold ? { fontFamily: B, color: INK } : {}}>{it.text}</Text></Text>
                ))}
              </Text>
            )}
          </View>

          {/* ---- title + customer on the left, one details box on the right ---- */}
          <View style={{ flexDirection: "row", alignItems: "flex-start", marginTop: p(16) }}>
            <View style={{ flex: 1, marginRight: p(24) }}>
              <Text style={{ fontSize: p(22), fontFamily: B, letterSpacing: p(3.4), color: NAVY }}>QUOTATION</Text>
              <Cap style={{ marginTop: p(4) }}>Sales Quotation</Cap>
              <View style={{ marginTop: p(16) }}>
                <Heading>To</Heading>
                <Text style={{ fontSize: p(12.5), fontFamily: B, marginTop: p(6) }}>{cu.name ? `M/s. ${cu.name}` : ""}</Text>
                <View style={{ marginTop: p(3) }}>
                  {customerAddress(cu).map((l, i) => <Text key={i} style={{ fontSize: p(10), lineHeight: 1.55, color: MUTED }}>{l}</Text>)}
                  {!!cu.gstin && <Text style={{ fontSize: p(10), lineHeight: 1.55, color: INK }}>GSTIN: <Text style={{ fontFamily: B }}>{cu.gstin}</Text></Text>}
                  {!!cu.contact?.name && (
                    <Text style={{ fontSize: p(10), lineHeight: 1.55, color: INK, marginTop: p(3) }}>
                      Kind Attn: <Text style={{ fontFamily: B }}>{cu.contact.name}</Text>{cu.contact.phone ? ` · ${cu.contact.phone}` : ""}
                    </Text>
                  )}
                </View>
              </View>
            </View>
            <View style={{ width: p(280), borderWidth: 0.75, borderColor: LINE, backgroundColor: SOFT }}>
              {quoteMeta(q).map(([k, v], i) => (
                <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: p(5), paddingHorizontal: p(9), borderTopWidth: i ? 0.75 : 0, borderTopColor: LINE }}>
                  <Cap>{k}</Cap>
                  <Text style={{ fontSize: p(9.5), fontFamily: B, textAlign: "right", marginLeft: p(10), flexShrink: 1 }}>{v}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* ---- items ---- */}
        <View style={[s.section, { paddingTop: p(14) }]}>
          <View fixed style={{ flexDirection: "row" }}>
            {idx.map((i) => (
              <View key={QUOTE_HEADS[i]} style={[s.th, { width: COLS[i] }, i === QUOTE_HEADS.length - 1 ? { borderRightWidth: 0 } : {}]}>
                <Text style={{ textAlign: RIGHT.has(i) ? "right" : "center" }}>{QUOTE_HEADS[i].toUpperCase()}</Text>
              </View>
            ))}
          </View>
          {lines.map((l: any, i: number) => {
            if (isHeading(l)) return (   // a group title across the row, e.g. "Consumable Spares (Ex-Stock in Chennai)"
              <View key={l.id ?? i} wrap={false} minPresenceAhead={p(30)} style={{ flexDirection: "row", backgroundColor: SOFT, borderBottomWidth: 0.75, borderBottomColor: LINE }}>
                <View style={[s.td, { width: COLS[0] }]} />
                <View style={[s.td, { flex: 1 }]}><Text style={{ fontFamily: B, color: BRAND }}>{l.description}</Text></View>
              </View>
            );
            const cells: [string, any][] = [
              [nos[i], { textAlign: "center", color: MUTED }],
              [l.code ?? "", { textAlign: "center", fontSize: p(9.5) }],
              [l.description ?? "", { fontFamily: B }],
              [l.hsn ?? "", { textAlign: "center", fontSize: p(9.5) }],
              [String(l.qty ?? ""), { textAlign: "center" }],
              [inr(l.basicPrice), { textAlign: "right" }],
              [l.discountPct ? pct(l.discountPct) : "—", { textAlign: "center", color: MUTED }],
              [inr(lineUnit(l)), { textAlign: "right" }],
              [inr(lineTotal(l)), { textAlign: "right", fontFamily: B, color: NAVY }],
            ];
            return (
              <View key={l.id ?? i} wrap={false}>
                <View style={{ flexDirection: "row", backgroundColor: i % 2 ? ZEBRA : "#fff", borderBottomWidth: 0.75, borderBottomColor: LINE }}>
                  {idx.map((c) => <View key={c} style={[s.td, { width: COLS[c] }]}><Text style={cells[c][1]}>{cells[c][0]}</Text></View>)}
                </View>
                {hasConsists(l) && (
                  <View style={{ flexDirection: "row", backgroundColor: SOFT, borderBottomWidth: 0.75, borderBottomColor: LINE }}>
                    <View style={consistsTable(l).length ? { flex: 1, paddingTop: p(6), paddingBottom: p(8), paddingHorizontal: p(10) } : { width: p(300), paddingTop: p(6), paddingBottom: p(8), paddingHorizontal: p(10) }}>
                      <Cap style={{ color: BRAND, marginBottom: p(3) }}>Consists of</Cap>
                      {consistsTable(l).length > 0 && <ConsistsTablePdf rows={consistsTable(l)} />}
                      {consistsList(l).map((x: string, k: number) => {
                        const head = consistsHeading(x);
                        if (head) return <Text key={k} style={{ fontSize: p(9.5), fontFamily: B, color: BRAND, lineHeight: 1.5, marginTop: k ? p(3) : 0 }}>{head}</Text>;
                        const [mark, text] = subItemParts(x);
                        return (
                          <View key={k} style={{ flexDirection: "row" }}>
                            <Text style={{ width: p(16), fontSize: p(9.5), fontFamily: B, color: BRAND, lineHeight: 1.5 }}>{mark}</Text>
                            <Text style={{ fontSize: p(9.5), color: MUTED, lineHeight: 1.5, flex: 1 }}>{text}</Text>
                          </View>
                        );
                      })}
                    </View>
                    {!!q.image && i === firstPk && (
                      <View style={[{ alignItems: "center", justifyContent: "center", padding: p(8) }, consistsTable(l).length ? { width: p(234) } : { flex: 1 }]}>
                        <Image src={q.image} style={{ maxWidth: p(218), maxHeight: p(168), objectFit: "contain" }} />
                        <Text style={{ fontSize: p(7.5), color: MUTED, marginTop: p(3), textAlign: "center" }}>{q.imageCaption || "Image is for illustrative purpose only"}</Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* ---- uploaded images (same grid as the preview: 3 per row, never split across pages) ---- */}
        {images.length > 0 && (
          <View style={[s.section, { paddingTop: p(14) }]}>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {images.map((img, i) => (
                <View key={i} wrap={false} style={{ width: p(234), marginRight: i % 3 === 2 ? 0 : p(10), marginBottom: p(10) }}>
                  <View style={{ height: p(170), borderWidth: 0.75, borderColor: LINE, alignItems: "center", justifyContent: "center" }}>
                    <Image src={{ data: img.data, format: img.format }} style={fit(img, p(226), p(162))} />
                  </View>
                  {!!img.caption && <Text style={{ fontSize: p(8.5), color: INK, textAlign: "center", marginTop: p(4), lineHeight: 1.3 }}>{img.caption}</Text>}
                </View>
              ))}
            </View>
            <Text style={{ fontSize: p(7.5), color: MUTED }}>{q.imageCaption || "Images are for illustrative purpose only"}</Text>
          </View>
        )}

        {/* ---- terms + totals ---- */}
        <View style={[s.section, { flexDirection: "row", paddingTop: p(16) }]} wrap={false}>
          <View style={{ flex: 1, marginRight: p(20) }}>
            <Heading>{"Terms & Conditions"}</Heading>
            <View style={{ marginTop: p(6) }}>
              {terms.map((tm: any, i: number) => (
                <View key={i} style={{ flexDirection: "row" }}>
                  <Text style={{ width: p(18), fontSize: p(9.5), lineHeight: 1.65, color: FAINT }}>{i + 1}.</Text>
                  <Text style={{ flex: 1, fontSize: p(9.5), lineHeight: 1.65, color: MUTED }}>
                    {tm.label ? <Text style={{ fontFamily: B, color: INK }}>{tm.label}: </Text> : null}{tm.value}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <View style={{ width: p(286) }}>
            <View style={{ borderWidth: 0.75, borderColor: LINE }}>
              {quoteTotalRows(q).map(([k, v, b]) => (
                <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: p(5), paddingHorizontal: p(9), borderBottomWidth: 0.75, borderBottomColor: LINE }}>
                  <Text style={{ fontSize: p(10), color: b ? INK : MUTED, fontFamily: b ? B : "Helvetica" }}>{k}</Text>
                  <Text style={{ fontSize: p(10), fontFamily: b ? B : "Helvetica" }}>{inr(v)}</Text>
                </View>
              ))}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: NAVY, paddingVertical: p(8), paddingHorizontal: p(9) }}>
                <Text style={{ fontSize: p(9.5), fontFamily: B, letterSpacing: p(1), color: "#fff" }}>TOTAL</Text>
                {/* the built-in PDF fonts have no ₹ glyph, so the PDF prints "Rs." where the preview shows ₹ */}
                <Text style={{ fontSize: p(13), fontFamily: B, color: "#fff" }}>Rs. {inr(t.total)}</Text>
              </View>
            </View>
            <View style={{ marginTop: p(8), borderLeftWidth: p(3), borderLeftColor: BRAND, backgroundColor: SOFT, paddingVertical: p(6), paddingHorizontal: p(8) }}>
              <Cap>Amount in words</Cap>
              <Text style={{ fontSize: p(9.5), fontFamily: B, lineHeight: 1.5, marginTop: p(1) }}>{t.words || "—"}</Text>
            </View>
          </View>
        </View>

        {/* ---- bank + signature ---- */}
        <View style={[s.section, { flexDirection: "row", justifyContent: "space-between", paddingTop: p(18) }]} wrap={false}>
          {hasBank(co) ? (
            <View style={{ flex: 1, marginRight: p(24) }}>
              <Cap style={{ color: BRAND, marginBottom: p(4) }}>Bank Details</Cap>
              {!!co.bank.name && <Text style={{ fontSize: p(9.5), lineHeight: 1.7, fontFamily: B, color: INK }}>{co.bank.name}</Text>}
              {!!co.bank.branch && <Text style={{ fontSize: p(9.5), lineHeight: 1.7, color: MUTED }}>Branch: {co.bank.branch}</Text>}
              {!!co.bank.accountNo && <Text style={{ fontSize: p(9.5), lineHeight: 1.7, color: MUTED }}>A/c No: {co.bank.accountNo}</Text>}
              {!!co.bank.ifsc && <Text style={{ fontSize: p(9.5), lineHeight: 1.7, color: MUTED }}>IFSC: {co.bank.ifsc}</Text>}
            </View>
          ) : <View style={{ flex: 1 }} />}
          <View style={{ width: p(220), alignItems: "center" }}>
            <Text style={{ fontSize: p(10), fontFamily: B, textAlign: "center" }}>For <Text style={{ fontFamily: BI }}>{co.name}</Text></Text>
            <View style={{ height: p(34) }} />
            <View style={{ borderTopWidth: 0.75, borderTopColor: INK, paddingTop: p(4), width: "100%" }}>
              <Text style={{ fontSize: p(9.5), color: MUTED, textAlign: "center" }}>Authorised Signatory</Text>
            </View>
          </View>
        </View>

        {/* ---- footer band, pinned to the bottom of every page; the thank-you line prints on the last page only ---- */}
        <View fixed style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: FOOTER_H, backgroundColor: SOFT, borderTopWidth: 0.75, borderTopColor: LINE }}>
          <Text style={{ position: "absolute", top: p(8), left: GUTTER, right: GUTTER, fontSize: p(10), fontFamily: B, color: NAVY, textAlign: "center" }}
            render={({ pageNumber, totalPages }) => (pageNumber === totalPages ? "Thank you for your business!" : "")} />
          <Text style={{ position: "absolute", top: p(23), left: GUTTER, right: GUTTER, fontSize: p(8), color: MUTED, textAlign: "center" }}>{footerContact(q) || " "}</Text>
          <Text style={{ position: "absolute", top: p(36), left: GUTTER, right: GUTTER, fontSize: p(7.5), color: FAINT, textAlign: "center" }}
            render={({ pageNumber, totalPages }) => `${displayNumber(q)}  ·  Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

/** "Consists of" in BOM format: S.No, Make, Description, Qty, Unit Price, Total from the line's BOM (same columns as the preview) */
const CT = { no: p(26), make: p(70), qty: p(46), unit: p(66), total: p(72) };
function ConsistsTablePdf({ rows }: { rows: ConsistsRow[] }) {
  const cell = { fontSize: p(9), color: MUTED, paddingVertical: p(2), paddingHorizontal: p(3) };
  const head = { fontSize: p(7.5), fontFamily: B, color: BRAND, letterSpacing: p(0.4), paddingVertical: p(2), paddingHorizontal: p(3) };
  return (
    <View>
      <View style={{ flexDirection: "row", borderBottomWidth: 0.75, borderBottomColor: LINE }}>
        <Text style={[head, { width: CT.no, textAlign: "center" }]}>S.NO</Text>
        <Text style={[head, { width: CT.make }]}>MAKE</Text>
        <Text style={[head, { flex: 1 }]}>DESCRIPTION</Text>
        <Text style={[head, { width: CT.qty, textAlign: "center" }]}>QTY</Text>
        <Text style={[head, { width: CT.unit, textAlign: "right" }]}>UNIT PRICE</Text>
        <Text style={[head, { width: CT.total, textAlign: "right" }]}>TOTAL</Text>
      </View>
      {rows.map((r, k) => ("heading" in r ? (
        <Text key={k} style={{ fontSize: p(9.5), fontFamily: B, color: BRAND, marginTop: p(3), paddingHorizontal: p(3) }}>{r.heading}</Text>
      ) : (
        <View key={k} wrap={false} style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: LINE }}>
          <Text style={[cell, { width: CT.no, textAlign: "center", fontFamily: B, color: BRAND }]}>{r.no}.</Text>
          <Text style={[cell, { width: CT.make }]}>{r.make}</Text>
          <Text style={[cell, { flex: 1 }]}>{r.description}</Text>
          <Text style={[cell, { width: CT.qty, textAlign: "center" }]}>{r.qty}</Text>
          <Text style={[cell, { width: CT.unit, textAlign: "right" }]}>{inr(r.unit)}</Text>
          <Text style={[cell, { width: CT.total, textAlign: "right" }]}>{inr(r.total)}</Text>
        </View>
      )))}
    </View>
  );
}
