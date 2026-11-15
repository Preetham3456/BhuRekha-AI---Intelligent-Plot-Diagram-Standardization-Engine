import { NextResponse } from "next/server";
import { createHash } from "crypto";
import sharp from "sharp";
import { extractPlot, AiBusyError, AiConfigError, AiInvalidError, type ExtractResult } from "../../../src/lib/ai/extractPlot";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB upload limit
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const SOURCES = ["rough_sketch", "sale_deed", "survey"];

// Remembers results while the server runs, so the same sketch never uses quota twice.
const g = globalThis as unknown as { __extractCache?: Map<string, ExtractResult> };
const cache = (g.__extractCache ??= new Map<string, ExtractResult>());

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, message: "Could not read the upload" }, { status: 400 });
  }

  const file = form.get("file");
  const sourceType = String(form.get("sourceType") ?? "rough_sketch");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, message: "No file received" }, { status: 400 });
  }
  if (!ALLOWED.includes(file.type)) {
    return NextResponse.json({ ok: false, message: "Please upload a JPG, PNG or WebP image" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, message: "Image is larger than 8 MB" }, { status: 400 });
  }
  if (!SOURCES.includes(sourceType)) {
    return NextResponse.json({ ok: false, message: "Unknown source type" }, { status: 400 });
  }

  // Shrink to about 1500 px wide, fix phone rotation, save as JPEG.
  let small: Buffer;
  try {
    small = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate()
      .resize({ width: 1500, withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    return NextResponse.json({ ok: false, message: "This file could not be read as an image" }, { status: 400 });
  }

  const hash = createHash("sha256").update(small).update(sourceType).digest("hex");
  const hit = cache.get(hash);
  if (hit) {
    return NextResponse.json({ ok: true, cached: true, hash, ...hit });
  }

  try {
    const result = await extractPlot(small.toString("base64"), "image/jpeg", sourceType);
    cache.set(hash, result);
    return NextResponse.json({ ok: true, cached: false, hash, ...result });
  } catch (e) {
    if (e instanceof AiBusyError) {
      return NextResponse.json({ ok: false, busy: true, message: e.message }, { status: 503 });
    }
    if (e instanceof AiInvalidError) {
      return NextResponse.json(
        { ok: false, message: "The AI reply could not be understood. Try again or use manual entry." },
        { status: 502 }
      );
    }
    if (e instanceof AiConfigError) {
      return NextResponse.json({ ok: false, message: e.message }, { status: 500 });
    }
    return NextResponse.json({ ok: false, message: "AI request failed: " + String(e) }, { status: 500 });
  }
}