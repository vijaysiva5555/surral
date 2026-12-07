/* Server only. Revisions of a project quotation share the same S3 photos (offers, technical descriptions, cover),
   so a photo is deleted from S3 only once no other project quotation still uses it. */
import { ProjectQuote } from "@/models/ProjectQuote";
import { offerImageKeys } from "./projectQuote";
import { deleteObjects } from "./s3";

export async function releaseProjectImages(keys: string[], quoteId: unknown) {
  const unique = [...new Set(keys.filter(Boolean))];
  if (!unique.length) return;
  const others = await ProjectQuote.find({
    _id: { $ne: quoteId },
    $or: [{ "offers.images": { $in: unique } }, { "technicals.image": { $in: unique } }, { coverImage: { $in: unique } }],
  }).select("offers.images technicals.image coverImage").lean<any[]>();
  const stillUsed = new Set(others.flatMap((q) => offerImageKeys(q.offers, q)));
  await deleteObjects(unique.filter((k) => !stillUsed.has(k)));
}
