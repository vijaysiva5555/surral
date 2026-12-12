/* Server only. A picture shipped with the app in /public (the Word / PDF letterhead and cover decoration). */
import fs from "node:fs";
import path from "node:path";
import { imageSize } from "@/lib/imageSize";
import type { Img } from "@/lib/branding";

export function publicImage(file: string): Img | null {
  try { const data = fs.readFileSync(path.join(process.cwd(), "public", file)); return { data, format: file.endsWith(".png") ? "png" : "jpg", ...imageSize(data) }; } catch { return null; }
}
