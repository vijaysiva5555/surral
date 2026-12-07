/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/db";
import { guardAccess, handle } from "@/lib/api";
import { audit } from "@/lib/audit";
import { change } from "@/lib/auditDiff";
import { quoteStatusLabel } from "@/lib/quoteStatus";
import { displayNumber } from "@/lib/quoteCalc";
import { ProjectQuote } from "@/models/ProjectQuote";

/** Raise a revision: same number, Rev n+1, dated today, as a draft; the quotation it came from becomes "superseded".
    Like equipment / spare revisions, it keeps the original preparer and shares the photos. */
export const POST = (_: Request, ctx: { params: Promise<{ id: string }> }) => handle(async () => {
  const params = await ctx.params;
  const session = await guardAccess("projectQuotes");
  await dbConnect();
  const src: any = await ProjectQuote.findById(params.id).lean();
  if (!src) return NextResponse.json({ error: "Project offer not found" }, { status: 404 });
  if (session.user.role !== "admin" && src.createdBy !== session.user.id) {
    return NextResponse.json({ error: "You can only revise your own offers" }, { status: 403 });
  }

  const { _id, createdAt, updatedAt, __v, shareToken, shareExpiresAt, shareViews, shareLastViewedAt, ...rest } = src;
  const last: any = await ProjectQuote.findOne({ seq: src.seq }).sort({ revision: -1 }).select("revision").lean();
  const today = new Date(new Date().toISOString().slice(0, 10) + "T12:00:00Z");
  const doc = await ProjectQuote.create({
    ...rest, revision: (last?.revision ?? 0) + 1, status: "draft", date: today,
    createdBy: session.user.id, createdByName: session.user.name,
  });
  await ProjectQuote.updateOne({ _id: src._id }, { status: "superseded" });
  if (src.status !== "superseded") await audit(session, "status", "projectQuote", params.id, `${displayNumber(src)}: ${quoteStatusLabel(src.status)} → Superseded (revised)`, change("Status", src.status, "superseded", "status"));
  await audit(session, "revise", "projectQuote", String(doc._id), `Revised project offer ${src.number} → ${displayNumber(doc)}`);
  return NextResponse.json({ item: { _id: doc._id } }, { status: 201 });
});
