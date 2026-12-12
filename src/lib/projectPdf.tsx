/* eslint-disable @typescript-eslint/no-explicit-any */
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import ProjectQuotePdf from "@/components/pdf/ProjectQuotePdf";
import { loadBranding, loadImage, type Img } from "@/lib/branding";
import { publicImage } from "@/lib/publicImage";
import { technicalsOf } from "@/lib/projectQuote";

export async function renderProjectQuotePdf(q: any): Promise<Buffer> {
  // photos live in S3; fetch them all in parallel (a missing one is simply left out). Same pictures as the Word document.
  const [{ logo }, cover, offerImages, techImages] = await Promise.all([
    loadBranding(),
    loadImage(q.coverImage),
    Promise.all((q.offers ?? []).map(async (o: any) => (await Promise.all((o.images ?? []).map(loadImage))).filter(Boolean) as Img[])),
    Promise.all(technicalsOf(q).map((t) => loadImage(t.image ?? null))),
  ]);
  return renderToBuffer(
    <ProjectQuotePdf q={q} logo={logo} cover={cover} letterhead={publicImage("docx/letterhead.png")} decor={publicImage("docx/cover-decor.png")} offerImages={offerImages} techImages={techImages} />,
  );
}
