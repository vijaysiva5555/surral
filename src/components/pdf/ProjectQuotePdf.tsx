/* eslint-disable @typescript-eslint/no-explicit-any, jsx-a11y/alt-text */
/* The project quotation as a PDF, laid out exactly like the Word document (src/lib/projectDocx.ts): US Letter, a cover
   page, then pages with the letterhead banner on top and the Web / E-Mail line at the bottom – the letter with the
   summary table, one TECHNICAL DESCRIPTION per item, the COMMERCIAL OFFER (each offer on its own page), the OFFER TOTAL
   with exclusions, TERMS & CONDITIONS and the warranty. Sizes are the Word ones (twips / 20 = points); Arial is
   Helvetica here, Times New Roman is Times, and Century Gothic (table headings) is Helvetica. Change both together. */
import React from "react";
import { Document, Page, Text, View, Image, Link, StyleSheet, Font, Svg, Path, Rect, Circle } from "@react-pdf/renderer";
import { inr } from "@/lib/format";
import { displayNumber } from "@/lib/quoteCalc";
import { fit } from "@/lib/imageSize";
import { INLINE_TERMS, PAGE_TERMS, lineAmount, lineGross, pctText, supplyLists, technicalsOf, type SupplyRow } from "@/lib/projectQuote";

Font.registerHyphenationCallback((w) => [w]);

// ---- page and type (as projectDocx.ts) ----
const PAGE_W = 612, PAGE_H = 792;                  // US Letter
const MARGIN = 72, W = PAGE_W - 2 * MARGIN;        // 468 pt of text width
const TOP = 132.5;                                 // body starts below the letterhead
const BLUE = "#0070C0", GREEN = "#D6E3BC", LINE_BLUE = "#4BACC6", YELLOW = "#FFFF00";
const B = "Helvetica-Bold", BI = "Helvetica-BoldOblique", TIMES = "Times-Roman";
const BORDER = { borderColor: "#000", borderWidth: 0.5 };

type Img = { data: Buffer; format: "png" | "jpg"; width: number; height: number };
const Pic = ({ img, w, h }: { img: Img; w: number; h: number }) => <Image src={{ data: img.data, format: img.format }} style={fit(img, w, h)} />;

const s = StyleSheet.create({
  page: { paddingTop: TOP, paddingBottom: MARGIN, paddingHorizontal: MARGIN, fontFamily: "Helvetica", fontSize: 11, color: "#000" },
  heading: { fontFamily: B, fontSize: 12, color: BLUE },
  bold: { fontFamily: B },
});

// ---- bullets (the Word document uses Wingdings arrow, square and diamond bullets) ----
const Arrow = () => (
  <Svg width={9} height={9} viewBox="0 0 10 10"><Path d="M0.5 0.8 L9.5 5 L0.5 9.2 L3 5 Z" fill="#000" /></Svg>
);
const Square = () => <Svg width={5} height={5} viewBox="0 0 5 5"><Rect x={0} y={0} width={5} height={5} fill="#000" /></Svg>;
const Diamond = () => (
  <Svg width={10} height={10} viewBox="0 0 10 10">
    <Path d="M5 0 L7.2 2.6 L5 4.4 L2.8 2.6 Z M5 5.6 L7.2 7.4 L5 10 L2.8 7.4 Z M0 5 L2.6 2.8 L4.4 5 L2.6 7.2 Z M5.6 5 L7.4 2.8 L10 5 L7.4 7.2 Z" fill="#000" />
  </Svg>
);
type BulletKind = "arrow" | "square" | "diamond" | "dot";
/** a bulleted paragraph: level 0 bullet at 18 pt, text at 36 pt; level 1 bullet at 54 pt, text at 72 pt (as Word) */
function Bullet({ kind, level = 0, size = 11, before = 0, after = 0, children }: { kind: BulletKind; level?: number; size?: number; before?: number; after?: number; children: React.ReactNode }) {
  const left = level ? 54 : 18;
  return (
    <View style={{ flexDirection: "row", marginTop: before, marginBottom: after }} wrap={false}>
      <View style={{ width: left + 18, paddingLeft: left, paddingTop: kind === "square" || kind === "dot" ? size * 0.42 : size * 0.18 }}>
        {kind === "arrow" ? <Arrow /> : kind === "square" ? <Square /> : kind === "diamond" ? <Diamond /> : <Svg width={5} height={5} viewBox="0 0 5 5"><Circle cx={2.5} cy={2.5} r={2.2} fill="#000" /></Svg>}
      </View>
      <Text style={{ flex: 1, fontSize: size }}>{children}</Text>
    </View>
  );
}

// ---- tables: black 0.5 pt grid, cells padded 1.5 pt top / bottom and 4 pt left / right ----
type CellOpt = { w: number; align?: "left" | "center" | "right"; fill?: string; top?: boolean; minH?: number; pad?: number; grid?: boolean };
function Cell({ w, align = "left", fill, top, minH, pad = 4, grid = true, children }: CellOpt & { children?: React.ReactNode }) {
  return (
    <View style={{
      width: w, minHeight: minH, paddingVertical: 1.5, paddingHorizontal: pad, backgroundColor: fill,
      justifyContent: top ? "flex-start" : "center", alignItems: align === "center" ? "center" : align === "right" ? "flex-end" : "stretch",
      ...(grid ? { borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: "#000" } : {}),
    }}>
      {typeof children === "string" ? <Text style={{ textAlign: align }}>{children}</Text> : children}
    </View>
  );
}
/** a table: the outer top and left edges here, every cell draws its own right and bottom edge */
const Table = ({ children, style }: { children: React.ReactNode; style?: any }) => <View style={[{ borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: "#000" }, style]}>{children}</View>;
const Row = ({ children, minH, keep = true }: { children: React.ReactNode; minH?: number; keep?: boolean }) => <View style={{ flexDirection: "row", minHeight: minH }} wrap={!keep}>{children}</View>;
const T = ({ children, style }: { children: React.ReactNode; style?: any }) => <Text style={style}>{children}</Text>;

const upper = (v: string) => String(v ?? "").toUpperCase();
const url = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);
function dmy(d: string | Date | undefined) {
  if (!d) return "";
  const x = new Date(d);
  return `${String(x.getUTCDate()).padStart(2, "0")}.${String(x.getUTCMonth() + 1).padStart(2, "0")}.${x.getUTCFullYear()}`;
}

export type ProjectPdfImages = { logo?: Img | null; letterhead?: Img | null; decor?: Img | null; cover?: Img | null; offerImages?: Img[][]; techImages?: (Img | null)[] };

export default function ProjectQuotePdf({ q, logo, letterhead, decor, cover, offerImages = [], techImages = [] }: { q: any } & ProjectPdfImages) {
  const co = q.company ?? {}, cu = q.customer ?? {}, t = q.totals ?? {};
  const offers: any[] = q.offers ?? [], extras: any[] = q.extras ?? [], technicals = technicalsOf(q);
  const coName: string = co.name ?? "", coUpper = upper(coName).replace(/\.$/, "");
  const email: string = co.email ?? "", website: string = co.website ?? "";
  const number = displayNumber(q);

  // ---- letter ----
  const L = { fontFamily: B, fontSize: 12 };
  const addr: string[] = (cu.addressLines ?? []).map((l: string, i: number, all: string[]) => (i === all.length - 1 && cu.pincode && !String(l).includes(cu.pincode) ? `${l} - ${cu.pincode}` : l));
  const SW = [120, 115, 155, 78];
  const G = { fontSize: 11 };
  const equip = (title: string, items: string[]) => (
    <>
      <Text style={[s.bold, G]}>{title}</Text>
      {items.map((x, i) => <Bullet key={i} kind="square">{x}</Bullet>)}
    </>
  );

  // ---- commercial offer ----
  const OW = [40, 185, 40, 95, 108];
  const PRICE_HEAD = ["S.No.", "Description", "Qty.", "Unit Price in Rs.", "Total Price in Rs."];
  const Head = ({ labels, widths }: { labels: string[]; widths: number[] }) => (
    <Row minH={28}>{labels.map((h, i) => <Cell key={i} w={widths[i]} fill={GREEN} align="center"><T style={[s.bold, { textAlign: "center" }]}>{h}</T></Cell>)}</Row>
  );
  const PriceRow = ({ no, l, amount = lineGross(l) }: { no: string; l: any; amount?: number }) => (
    <Row minH={23}>
      <Cell w={OW[0]} align="center"><T style={{ fontSize: 12 }}>{no}</T></Cell>
      <Cell w={OW[1]}><T style={{ fontSize: 12 }}>{l.description ?? ""}</T></Cell>
      <Cell w={OW[2]} align="center"><T style={{ fontSize: 12, textAlign: "center" }}>{l.qty ?? ""}</T></Cell>
      <Cell w={OW[3]} align="right"><T style={{ fontSize: 12 }}>{inr(Number(l.unitPrice) || 0)}</T></Cell>
      <Cell w={OW[4]} align="right"><T style={{ fontSize: 12 }}>{inr(amount)}</T></Cell>
    </Row>
  );
  const OfferRef = () => <Bullet kind="diamond" after={18}><Text style={s.bold}>Offer Ref: - </Text>{number}</Bullet>;
  const CW = [40, W - 90, 50], PW = [40, 185, 50, 90, 103];
  const SupplyTable = ({ list, priced, withHead }: { list: SupplyRow[]; priced: boolean; withHead: boolean }) => {
    const widths = priced ? PW : CW;
    const labels = priced ? ["S.No:", "Description", "Qty.", "Unit Price in Rs", "Total Price in Rs"] : ["S.No:", "Description", "Qty."];
    return (
      <Table>
        {withHead && <Row>{labels.map((h, i) => <Cell key={i} w={widths[i]} align={i === 0 ? "left" : "center"}>{h}</Cell>)}</Row>}
        {list.map((r, i) => (r.heading ? (
          <Row key={i}><Cell w={W}><T style={s.bold}>{r.description}</T></Cell></Row>
        ) : (
          <Row key={i}>
            <Cell w={widths[0]} align="center">{r.no}</Cell>
            <Cell w={widths[1]}>{r.description}</Cell>
            <Cell w={widths[2]} align="center">{r.qty}</Cell>
            {priced && <Cell w={widths[3]} align="right">{r.unitPrice ? inr(r.unitPrice) : ""}</Cell>}
            {priced && <Cell w={widths[4]} align="right">{r.amount ? inr(r.amount) : ""}</Cell>}
          </Row>
        )))}
      </Table>
    );
  };

  // ---- offer total ----
  const totalLines = [...offers.flatMap((o) => o.items ?? []), ...extras];
  const words = String(t.words ?? "").replace(/^Rupees\s*/i, "").replace(/\.?$/, ".");
  const withDis = totalLines.some((l) => Number(l.discountPct) > 0);   // a "Dis" column only when some line has a discount
  const TW = withDis ? [40, 160, 40, 85, 40, 103] : OW;
  const last = TW.length - 1, front = TW.slice(0, last).reduce((x, y) => x + y, 0);
  const hl = { backgroundColor: YELLOW };

  // ---- terms ----
  const terms: any[] = (q.terms ?? []).filter((tm: any) => tm.label || tm.value);
  const pointLines = (value: string) => String(value ?? "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const SUB = /^[•·\-–]\s*/;   // a line starting with a bullet is a sub-point of the line above
  const points = (value: string, gap = 0, size = 11) => pointLines(value).map((line, i) => (SUB.test(line)
    ? <Bullet key={i} kind="dot" level={1} size={size}>{line.replace(SUB, "")}</Bullet>
    : <Bullet key={i} kind="arrow" size={size} after={gap}>{line}</Bullet>));
  const IND = 72;
  const doubleLine = (
    <View>
      <View style={{ height: 2.25, backgroundColor: LINE_BLUE }} />
      <View style={{ height: 0.75 }} />
      <View style={{ height: 0.75, backgroundColor: LINE_BLUE }} />
    </View>
  );

  return (
    <Document title={`Project Quotation ${number}`} author={coName}>
      {/* =================== cover page (no letterhead or footer) =================== */}
      <Page size="LETTER" style={{ padding: 0, fontFamily: "Helvetica" }}>
        {decor && <Image fixed src={{ data: decor.data, format: decor.format }} style={{ position: "absolute", top: 0, left: 0, width: PAGE_W, height: PAGE_H - 1 }} />}
        {cover && (() => {
          const box = { x: 0.58 * 72, y: 3.97 * 72, w: 7.63 * 72, h: 6.9 * 72 }, f = fit(cover, box.w, box.h);
          return <Image src={{ data: cover.data, format: cover.format }} style={{ position: "absolute", left: box.x + (box.w - f.width) / 2, top: box.y + (box.h - f.height) / 2, width: f.width, height: f.height }} />;
        })()}
        <View style={{ flexDirection: "row", alignItems: "center", marginTop: 78, marginHorizontal: 30 }}>
          <View style={{ width: 165 }} />
          <View style={{ width: 45, alignItems: "flex-end", paddingHorizontal: 2 }}>{logo && <Pic img={logo} w={44} h={46} />}</View>
          <View style={{ flex: 1, paddingHorizontal: 2 }}>
            <Text style={{ fontFamily: BI, fontSize: 16, color: BLUE, textAlign: "center" }}>{coUpper}</Text>
            <Text style={{ fontFamily: TIMES, fontSize: 11, textAlign: "center" }}>Designing, Drafting, Manufacturing, Installation and Commissioning of</Text>
            {!!q.systemName && <Text style={{ fontFamily: TIMES, fontSize: 11, textAlign: "center" }}>{q.systemName}</Text>}
          </View>
        </View>
      </Page>

      <Page size="LETTER" style={s.page}>
        {/* ---- letterhead and footer on every page ---- */}
        <View fixed style={{ position: "absolute", top: 21, left: MARGIN, right: MARGIN }}>
          <View style={{ alignItems: "center", paddingBottom: 1 }}>
            {letterhead ? <Pic img={letterhead} w={468} h={100} /> : <Text style={{ fontFamily: B, fontSize: 16, color: BLUE }}>{coName}</Text>}
          </View>
          {doubleLine}
        </View>
        <View fixed style={{ position: "absolute", bottom: 38, left: MARGIN, right: MARGIN }}>
          {doubleLine}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 2, fontFamily: TIMES, fontSize: 11 }}>
            <Text>Web: {website ? <Link src={url(website)} style={{ color: "#0563C1" }}>{website}</Link> : null}</Text>
            {/* the e-mail comes from the Company page; without one the footer shows the website only */}
            {!!email && <Text>E-Mail: <Link src={`mailto:${email}`} style={{ color: "#0563C1" }}>{email}</Link></Text>}
          </View>
        </View>

        {/* =================== letter =================== */}
        <Text style={[L, { marginBottom: 14 }]}>Date: - {dmy(q.date)}</Text>
        <Text style={L}>Customer Name: - {cu.name ?? ""}</Text>
        {addr.map((a, i) => <Text key={i} style={[L, { marginLeft: 108 }]}>{a}</Text>)}
        <View style={{ height: 14 + 12 }} />
        {(cu.contact?.name || cu.contact?.phone) && (
          <>
            <Text style={L}>Kind Attn: - {cu.contact?.name ?? ""}</Text>
            {!!cu.contact?.phone && <Text style={{ fontSize: 12, marginLeft: 75 }}>({cu.contact.phone})</Text>}
            <View style={{ height: 14 + 12 }} />
          </>
        )}
        <Text style={{ fontSize: 12, marginBottom: 28 }}><Text style={s.bold}>Offer Ref: - </Text>{number}</Text>
        {!!q.subject && <Text style={{ fontSize: 12, marginBottom: 24 }}><Text style={s.bold}>Subject: </Text>{q.subject}</Text>}
        <Text style={[L, { marginBottom: 14 }]}>Dear Sir,</Text>
        <Text style={{ marginBottom: 42, textIndent: 48 }}>
          {q.intro || `As discussed with you we offered for ${q.subject || "the system"}. Please go through same.`}
        </Text>
        <Text style={{ fontSize: 12 }}>Yours faithfully,</Text>
        <Text style={{ fontSize: 12 }}>For <Text style={s.bold}>{coUpper}.,</Text></Text>
        {!!q.signerName && <Text style={L}>{q.signerName}</Text>}
        {!!q.signerPhone && <Text style={L}>{q.signerPhone}</Text>}
        {!!q.signerEmail && <Link src={`mailto:${q.signerEmail}`} style={[L, { color: "#0563C1" }]}>{q.signerEmail}</Link>}
        <View style={{ height: 18 + 11 }} />

        {/* summary table: name / modifications / number / date, prepared & approved, the two equipment lists */}
        <Table>
          <Row>{["Name", "Modifications", "Quotation No", "Date"].map((h, i) => <Cell key={h} w={SW[i]} align="center"><T style={[s.bold, { fontSize: 12 }]}>{h}</T></Cell>)}</Row>
          <Row>
            <Cell w={SW[0]} /><Cell w={SW[1]} />
            <Cell w={SW[2]}><T style={G}>{number}</T></Cell>
            <Cell w={SW[3]}><T style={[s.bold, G]}>{dmy(q.date)}</T></Cell>
          </Row>
          <Row minH={15}><Cell w={SW[0]} /><Cell w={SW[1]} /><Cell w={SW[2]} /><Cell w={SW[3]} /></Row>
          <Row>
            <Cell w={SW[0] + SW[1]}><T style={G}><Text style={s.bold}>Prepared by: </Text>{q.preparedBy || q.createdByName || ""}</T></Cell>
            <Cell w={SW[2] + SW[3]}><T style={G}><Text style={s.bold}>Approved by: </Text>{q.approvedBy || ""}</T></Cell>
          </Row>
          <Row minH={75}>
            <Cell w={SW[0] + SW[1]} top>{equip("Details: Graco Equipment’s", q.equipmentGraco ?? [])}</Cell>
            <Cell w={SW[2] + SW[3]} top>{equip("Details: Surral Equipment’s", q.equipmentSurral ?? [])}</Cell>
          </Row>
        </Table>

        {/* =================== technical descriptions: spec table with the photo beside it =================== */}
        {technicals.map((tech, ti) => {
          const img = techImages[ti];
          return (
            <View key={ti} break={ti === 0} wrap={false} style={{ marginTop: ti === 0 ? 0 : 24 }}>
              <Text style={{ marginBottom: 10 }}><Text style={s.heading}>TECHNICAL DESCRIPTION: - </Text>{tech.title ?? ""}</Text>
              <View style={{ flexDirection: "row" }}>
                <View style={{ width: 290 }}>
                  <Table>
                    <Row><Cell w={290} fill={BLUE} align="center"><T style={{ fontFamily: B, fontSize: 16, color: "#fff", textAlign: "center" }}>Technical Specifications</T></Cell></Row>
                    {(tech.specs ?? []).map((sp: any, i: number) => (
                      <Row key={i}>
                        <Cell w={145} align="center"><T style={{ textAlign: "center" }}>{sp.label ?? ""}</T></Cell>
                        <Cell w={145} align="center"><T style={{ textAlign: "center" }}>{sp.value ?? ""}</T></Cell>
                      </Row>
                    ))}
                    <Row><Cell w={290} align="center"><T style={{ textAlign: "center" }}>Image is for illustrative purposes only.</T></Cell></Row>
                  </Table>
                </View>
                <View style={{ width: W - 290, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}>{img && <Pic img={img} w={160} h={210} />}</View>
              </View>
            </View>
          );
        })}

        {/* =================== commercial offer: each offer on its own page =================== */}
        {offers.map((o, oi) => {
          const items: any[] = o.items ?? [];
          const { graco, surral } = supplyLists(o, oi);
          const pics = offerImages[oi] ?? [];
          const supply = (part: typeof graco, title: string, withHead: boolean) => (
            <>
              {part.sub && (
                <Table style={{ marginTop: 10 }}>
                  <Head labels={PRICE_HEAD} widths={OW} />
                  <PriceRow no={part.sub.no} l={{ ...part.sub, unitPrice: part.sub.amount }} amount={part.sub.amount} />
                </Table>
              )}
              {part.list.length > 0 && (
                <>
                  <Text style={[s.heading, { marginTop: part.sub ? 10 : 20, marginBottom: 6 }]} minPresenceAhead={40}>{title}</Text>
                  <SupplyTable list={part.list} priced={part.priced} withHead={withHead || part.priced} />
                </>
              )}
            </>
          );
          return (
            <View key={oi} break>
              {oi === 0 && (
                <>
                  <Text style={[s.heading, { marginBottom: 4 }]}>COMMERCIAL OFFER</Text>
                  <OfferRef />
                </>
              )}
              {!!o.title && <Text style={{ fontFamily: B, marginBottom: 10 }}><Text style={hl}>{o.title}</Text></Text>}
              <Table>
                <Head labels={PRICE_HEAD} widths={OW} />
                {items.map((l, ii) => <PriceRow key={ii} no={items.length > 1 ? `${oi + 1}.${ii + 1}` : String(oi + 1)} l={l} />)}
              </Table>
              {supply(graco, "Graco Supply Consists of: -", true)}
              {supply(surral, "Surral Supply Consists of: -", false)}
              {pics.length > 0 && (
                <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 10 }}>
                  {pics.map((img, gi) => (
                    <View key={gi} wrap={false} style={{ width: W / 2, alignItems: "center", paddingVertical: 2 }}><Pic img={img} w={230} h={170} /></View>
                  ))}
                </View>
              )}
            </View>
          );
        })}

        {/* =================== offer total =================== */}
        <View break>
          <Text style={[s.heading, { marginBottom: 4 }]}>OFFER TOTAL</Text>
          <OfferRef />
          <Table>
            <Head labels={withDis ? ["S.No.", "Description", "Qty.", "Unit Price in Rs.", "Dis", "Total Price in Rs."] : PRICE_HEAD} widths={TW} />
            {totalLines.map((l, i) => (
              <Row key={i} minH={23}>
                <Cell w={TW[0]} align="center"><T style={{ fontSize: 12 }}>{String(i + 1)}</T></Cell>
                <Cell w={TW[1]}><T style={{ fontSize: 12 }}>{l.description ?? ""}</T></Cell>
                <Cell w={TW[2]} align="center"><T style={{ fontSize: 12, textAlign: "center" }}>{l.qty ?? ""}</T></Cell>
                <Cell w={TW[3]} align="right"><T style={{ fontSize: 12 }}>{inr(Number(l.unitPrice) || 0)}</T></Cell>
                {withDis && <Cell w={TW[4]} align="center"><T style={{ fontSize: 12 }}>{Number(l.discountPct) > 0 ? pctText(l.discountPct) : ""}</T></Cell>}
                <Cell w={TW[last]} align="right"><T style={{ fontSize: 12 }}>{inr(lineAmount(l))}</T></Cell>
              </Row>
            ))}
            <Row>
              <Cell w={front} align="right"><T style={{ fontFamily: B, fontSize: 13, textAlign: "right" }}><Text style={hl}>Total</Text></T></Cell>
              <Cell w={TW[last]} align="right"><T style={{ fontFamily: B, fontSize: 13, textAlign: "right" }}><Text style={hl}>{inr(t.total ?? 0)}</Text></T></Cell>
            </Row>
            <Row minH={25}><Cell w={W}><T style={{ fontFamily: B, fontSize: 14 }}><Text style={hl}>Rupees: {words}</Text></T></Cell></Row>
          </Table>
          <Text style={{ fontFamily: B, marginTop: 20, marginBottom: 24 }}><Text style={hl}>{t.gstNote || "GST 18% Extra"}</Text></Text>

          {(q.exclusions ?? []).length > 0 && (
            <>
              <Text style={[s.heading, { marginTop: 12, marginBottom: 6 }]} minPresenceAhead={30}>Exclusions: -</Text>
              {(q.exclusions as string[]).map((x, i) => <Bullet key={i} kind="arrow">{x}</Bullet>)}
            </>
          )}
        </View>

        {/* =================== terms & conditions =================== */}
        <View break>
          <Text style={[s.heading, { marginBottom: 6 }]}>TERMS &amp; CONDITIONS: -</Text>
          <Text style={{ marginLeft: IND }}>Above-mentioned prices are Ex, Chennai. Order to be placed on</Text>
          <Text style={[s.bold, { marginLeft: IND }]}>M/s. {coName},</Text>
          {(co.addressLines ?? []).map((a: string, i: number) => <Text key={i} style={{ marginLeft: IND }}>{a}</Text>)}
          {!!co.gstin && <Text style={{ marginLeft: IND }}>GSTIN: - {co.gstin}</Text>}
          {!!email && <Text style={{ marginLeft: IND }}>E-Mail: - <Link src={`mailto:${email}`} style={[s.bold, { color: "#0563C1" }]}>{email}</Link></Text>}
          {terms.filter((x) => INLINE_TERMS.test(String(x.label).trim())).map((tm, i) => {
            const vals = pointLines(tm.value), tax = /tax/i.test(tm.label);
            return (
              <React.Fragment key={i}>
                <Bullet kind="arrow" before={3}>{tax ? `${tm.label}: - ` : `${tm.label}: `}<Text style={tax ? s.bold : undefined}>{vals[0] ?? ""}</Text></Bullet>
                {vals.slice(1).map((more, j) => <Text key={j} style={{ marginLeft: 36 }}>{more}</Text>)}
              </React.Fragment>
            );
          })}
          {terms.filter((x) => !INLINE_TERMS.test(String(x.label).trim()) && !PAGE_TERMS.test(String(x.label).trim())).map((tm, i) => (
            <View key={i}>
              {!!tm.label && <Text style={[s.heading, { marginTop: 14, marginBottom: 2 }]} minPresenceAhead={30}>{upper(tm.label)}: -</Text>}
              {points(tm.value)}
            </View>
          ))}
          <Bullet kind="diamond" size={12} before={18}><Text style={s.bold}>All typographical and Clerical errors are subject to correction.</Text></Bullet>
        </View>

        {/* the warranty starts on a page of its own, set in 10 pt as in the Word document */}
        {terms.filter((x) => PAGE_TERMS.test(String(x.label).trim())).map((tm, i) => (
          <View key={i} break>
            <Text style={[s.heading, { marginBottom: 8 }]}>{upper(tm.label)}: -</Text>
            {points(tm.value, 4, 10)}
          </View>
        ))}
      </Page>
    </Document>
  );
}
