import { GoogleGenAI } from "@google/genai";
import type { ZodType } from "zod";
import {
  SYSTEM_PROMPT,
  DETECT_PARCELS_PROMPT,
  PROMPT_VERSION,
  buildUserPrompt,
  buildDetectPrompt,
} from "./prompts";
import { RawExtraction, DetectedParcels, type RawExtractionT, type DetectedParcelsT } from "./rawExtraction";

export class AiConfigError extends Error {}
export class AiBusyError extends Error {}
export class AiInvalidError extends Error {}

export interface ExtractResult {
  raw: RawExtractionT;
  rawText: string;
  model: string;
  promptVersion: string;
}

export interface DetectResult {
  parcels: DetectedParcelsT["parcels"];
  model: string;
  promptVersion: string;
}

const AI_TIMEOUT_MS = 30_000;

export class AiTimeoutError extends Error {}

// True for "too many requests" (429), "model overloaded" (503), or a stalled/timed-out request.
export function isBusyError(e: unknown): boolean {
  if (e instanceof AiTimeoutError) return true;
  const status = (e as { status?: number } | null)?.status;
  if (status === 429 || status === 503) return true;
  const msg = String((e as Error | null)?.message ?? e);
  return /\b(429|503)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|timed out/i.test(msg);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.finally(() => {
      if (timer) clearTimeout(timer);
    }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new AiTimeoutError(`AI request timed out after ${ms}ms`)), ms);
    }),
  ]);
}

function parseAndValidate<T>(
  text: string,
  schema: ZodType<T>
): { ok: true; data: T } | { ok: false; error: string } {
  const clean = text.replace(/```json|```/g, "").trim();
  let json: unknown;
  try {
    json = JSON.parse(clean);
  } catch {
    return { ok: false, error: "the reply was not valid JSON" };
  }
  const r = schema.safeParse(json);
  if (!r.success) {
    const why = r.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    return { ok: false, error: why };
  }
  return { ok: true, data: r.data };
}

async function callOnce(
  ai: GoogleGenAI,
  model: string,
  base64: string,
  mimeType: string,
  systemInstruction: string,
  userPrompt: string
) {
  const res = await withTimeout(
    ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [{ inlineData: { mimeType, data: base64 } }, { text: userPrompt }],
        },
      ],
      config: { systemInstruction, responseMimeType: "application/json", temperature: 0 },
    }),
    AI_TIMEOUT_MS
  );
  return res.text ?? "";
}

// One model: wait and retry if busy (twice), retry once if the reply is malformed.
async function runModel<T>(
  ai: GoogleGenAI,
  model: string,
  base64: string,
  mimeType: string,
  systemInstruction: string,
  promptFor: (hint?: string) => string,
  schema: ZodType<T>
) {
  const delays = [2000, 5000];
  let busyTries = 0;
  let repaired = false;
  let hint: string | undefined;

  for (;;) {
    let text: string;
    try {
      text = await callOnce(ai, model, base64, mimeType, systemInstruction, promptFor(hint));
    } catch (e) {
      if (isBusyError(e) && busyTries < delays.length) {
        await sleep(delays[busyTries++]);
        continue;
      }
      throw e;
    }
    const v = parseAndValidate(text, schema);
    if (v.ok) return { data: v.data, rawText: text };
    if (!repaired) {
      repaired = true;
      hint = v.error;
      continue;
    }
    throw new AiInvalidError(`The AI reply could not be used: ${v.error}`);
  }
}

async function runWithFallback<T>(
  base64: string,
  mimeType: string,
  systemInstruction: string,
  promptFor: (hint?: string) => string,
  schema: ZodType<T>
) {
  const apiKey = process.env.GEMINI_API_KEY;
  const primary = process.env.GEMINI_MODEL;
  const fallback = process.env.GEMINI_FALLBACK_MODEL;
  if (!apiKey || !primary) {
    throw new AiConfigError("GEMINI_API_KEY or GEMINI_MODEL is missing in .env.local");
  }

  const ai = new GoogleGenAI({ apiKey });
  const models = [primary, ...(fallback && fallback !== primary ? [fallback] : [])];

  let lastErr: unknown;
  for (const model of models) {
    try {
      const r = await runModel(ai, model, base64, mimeType, systemInstruction, promptFor, schema);
      return { ...r, model, promptVersion: PROMPT_VERSION };
    } catch (e) {
      lastErr = e;
      if (e instanceof AiInvalidError || isBusyError(e)) continue; // try the next model
      throw e;
    }
  }
  if (isBusyError(lastErr)) {
    throw new AiBusyError("The AI is busy right now. Try again in a minute, or use manual entry.");
  }
  throw lastErr;
}

// Step 1 for multi-parcel survey sketches: list parcel labels before full extraction.
export async function detectParcels(base64: string, mimeType: string): Promise<DetectResult> {
  const r = await runWithFallback(
    base64,
    mimeType,
    DETECT_PARCELS_PROMPT,
    (hint) => buildDetectPrompt(hint),
    DetectedParcels
  );
  return { parcels: r.data.parcels, model: r.model, promptVersion: r.promptVersion };
}

// base64 = the image without the "data:..." prefix
export async function extractPlot(
  base64: string,
  mimeType: string,
  sourceType: string,
  subjectParcel?: string
): Promise<ExtractResult> {
  const r = await runWithFallback(
    base64,
    mimeType,
    SYSTEM_PROMPT,
    (hint) => buildUserPrompt(sourceType, hint, subjectParcel),
    RawExtraction
  );
  return { raw: r.data, rawText: r.rawText, model: r.model, promptVersion: r.promptVersion };
}