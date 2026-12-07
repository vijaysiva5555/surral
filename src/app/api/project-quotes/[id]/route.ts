/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbConnect } from "@/lib/db";
import { guard, guardAccess, handle } from "@/lib/api";
import { audit } from "@/lib/audit";
import { change, diffChanges, snap } from "@/lib/auditDiff";
import { quoteStatusLabel, quoteStatusPatchSchema } from "@/lib/quoteStatus";
import { gstNoteOf, offerImageKeys, projectQuoteInputSchema, projectTotals, snapProjectCustomer } from "@/lib/projectQuote";
import { releaseProjectImages } from "@/lib/projectImages";
import { displayNumber } from "@/lib/quoteCalc";
import { ProjectQuote } from "@/models/ProjectQuote";
import { numberOwner, takenMessage } from "@/lib/quoteNumber";
import { Customer } from "@/models/Customer";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = (_: NextRequest, ctx: Ctx) => handle(async () => {
  const params = await ctx.params;
  await guard();
  await dbConnect();
  const q: any = await ProjectQuote.findById(params.id).lean();
  if (!q) return NextResponse.json({ error: "Project offer not found" }, { status: 404 });
  return NextResponse.json({ item: q });
});

export const PUT = (req: NextRequest, ctx: Ctx) => handle(async () => {
  const params = await ctx.params;
  const session = await guardAccess("projectQuotes");
  const input = projectQuoteInputSchema.parse(await req.json());
  await dbConnect();
  const q: any = await ProjectQuote.findById(params.id);
  if (!q) return NextResponse.json({ error: "Project offer not found" }, { status: 404 });
  if (session.user.role !== "admin" && q.createdBy !== session.user.id) {
    return NextResponse.json({ error: "You can only edit your own offers" }, { status: 403 });
  }

  const { number: typed, ...rest } = input;
  const newNumber = typed && typed !== q.number ? typed : "";
  if (newNumber) {
    const owner = await numberOwner(newNumber, { kind: "project", id: String(q._id) });
    if (owner) return NextResponse.json({ error: takenMessage(newNumber, owner) }, { status: 409 });
  }
  const before = snap(q);
  let cu = q.customer;
  if (String(q.customerId) !== input.customerId) {
    const c = await Customer.findById(input.customerId).lean<any>();
    if (!c) return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    cu = snapProjectCustomer(c, input.contact);
    q.customerId = c._id;
  } else {
    cu = { ...cu, contact: input.contact };
  }

  const oldImages = offerImageKeys(q.offers, q);
  q.set({
    ...rest,
    ...(newNumber ? { number: newNumber } : {}),
    date: new Date(input.date + "T12:00:00Z"),
    customer: cu,
    totals: projectTotals(input.offers, gstNoteOf(input.terms), input.extras),
  });
  await q.save();
  if (newNumber) await ProjectQuote.updateMany({ seq: q.seq, _id: { $ne: q._id } }, { $set: { number: newNumber } });   // its revisions share the number
  const kept = new Set(offerImageKeys(input.offers, input));
  await releaseProjectImages(oldImages.filter((k) => !kept.has(k)), q._id);   // images removed from the offers
  await audit(session, "update", "projectQuote", params.id, `Edited project offer ${displayNumber(q)}`, diffChanges(before, q));
  return NextResponse.json({ item: q });
});

export const PATCH = (req: NextRequest, ctx: Ctx) => handle(async () => {
  const params = await ctx.params;
  const session = await guardAccess("projectQuotes");
  const { status } = z.object({ status: quoteStatusPatchSchema }).parse(await req.json());
  await dbConnect();
  const q: any = await ProjectQuote.findById(params.id);
  if (!q) return NextResponse.json({ error: "Project offer not found" }, { status: 404 });
  if (session.user.role !== "admin" && q.createdBy !== session.user.id) {
    return NextResponse.json({ error: "You can only change your own offers" }, { status: 403 });
  }
  const old = q.status;
  q.status = status;
  await q.save();
  await audit(session, "status", "projectQuote", params.id, `${displayNumber(q)}: ${quoteStatusLabel(old)} → ${quoteStatusLabel(status)}`, change("Status", old, status, "status"));
  return NextResponse.json({ item: { _id: q._id, status } });
});

export const DELETE = (_: NextRequest, ctx: Ctx) => handle(async () => {
  const params = await ctx.params;
  const session = await guardAccess("projectQuotes");
  await dbConnect();
  const q: any = await ProjectQuote.findById(params.id);
  if (!q) return NextResponse.json({ ok: true });
  if (session.user.role !== "admin" && !(q.createdBy === session.user.id && q.status === "draft")) {
    return NextResponse.json({ error: "Only admins can delete sent offers" }, { status: 403 });
  }
  await q.deleteOne();
  await releaseProjectImages(offerImageKeys(q.offers, q), q._id);   // photos a revision still uses are kept
  await audit(session, "delete", "projectQuote", params.id, `Deleted project offer ${displayNumber(q)}`, diffChanges(q, null, { only: ["customer.name", "subject", "date", "status", "totals.total"] }));
  return NextResponse.json({ ok: true });
});
