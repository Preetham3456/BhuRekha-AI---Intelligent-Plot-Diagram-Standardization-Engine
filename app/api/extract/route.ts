import { NextResponse } from "next/server";
import { createHash } from "crypto";
import sharp from "sharp";
import {
  extractPlot,
  detectParcels,
  AiBusyError,
  AiConfigError,
  AiInvalidError,
  type ExtractResult,
  type DetectResult,
} from "../../../src/lib/ai/extractPlot";
import { PROMPT_VERSION } from "../../../src/lib/ai/prompts";
import { getSignedInUser } from "../../../src/lib/supabase/server";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB upload limit
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const SOURCES = ["rough_sketch", "sale_deed", "survey"];
const ACTIONS = ["extract", "detect"];

// Remembers results while the server runs, so the same sketch never uses quota twice.
const g = globalThis as unknown as {
  __extractCache?: Map<string, ExtractResult>;
  __detectCache?: Map<string, DetectResult>;
};
const extractCache = (g.__extractCache ??= new Map<string, ExtractResult>());
const detectCache = (g.__detectCache ??= new Map<string, DetectResult>());

export async function POST(req: Request) {
  const { user } = await getSignedInUser();
  if (!user) return NextResponse.json({ ok: false, message: "Sign in to use plot extraction." }, { status: 401 });
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, message: "Could not read the upload" }, { status: 400 });
  }

  const file = form.get("file");
  const sourceType = String(form.get("sourceType") ?? "rough_sketch");
  const action = String(form.get("action") ?? "extract");
  const subjectParcel = String(form.get("subjectParcel") ?? "").trim() || undefined;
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
  if (!ACTIONS.includes(action)) {
    return NextResponse.json({ ok: false, message: "Unknown action" }, { status: 400 });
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

  const keyParts =
    action === "detect"
      ? `${user.id}:${PROMPT_VERSION}:detect:${sourceType}`
      : `${user.id}:${PROMPT_VERSION}:extract:${sourceType}:${subjectParcel ?? ""}`;
  const hash = createHash("sha256").update(small).update(keyParts).digest("hex");

  if (action === "detect") {
    const hit = detectCache.get(hash);
    if (hit) {
      return NextResponse.json({ ok: true, action: "detect", cached: true, hash, ...hit });
    }
  } else {
    const hit = extractCache.get(hash);
    if (hit) {
      return NextResponse.json({ ok: true, action: "extract", cached: true, hash, ...hit });
    }
  }

  try {
    if (action === "detect") {
      const result = await detectParcels(small.toString("base64"), "image/jpeg");
      detectCache.set(hash, result);
      return NextResponse.json({ ok: true, action: "detect", cached: false, hash, ...result });
    }
    const result = await extractPlot(small.toString("base64"), "image/jpeg", sourceType, subjectParcel);
    extractCache.set(hash, result);
    return NextResponse.json({ ok: true, action: "extract", cached: false, hash, ...result });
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
    console.error("AI extraction failed", e);
    return NextResponse.json(
      { ok: false, message: "The AI request failed. Try again, or enter the plot details manually." },
      { status: 500 }
    );
  }
}
