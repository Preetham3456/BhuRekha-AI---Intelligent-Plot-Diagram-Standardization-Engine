import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT, PROMPT_VERSION, buildUserPrompt } from "./prompts";
import { RawExtraction, type RawExtractionT } from "./rawExtraction";

export class AiConfigError extends Error {}
export class AiBusyError extends Error {}
export class AiInvalidError extends Error {}

export interface ExtractResult {
  raw: RawExtractionT;
  rawText: string;
  model: string;
  promptVersion: string;
}

// True for "too many requests" (429) and "model overloaded" (503).
export function isBusyError(e: unknown): boolean {
  const status = (e as { status?: number } | null)?.status;
  if (status === 429 || status === 503) return true;
  const msg = String((e as Error | null)?.message ?? e);
  return /\b(429|503)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand/i.test(msg);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parseAndValidate(text: string): { ok: true; data: RawExtractionT } | { ok: false; error: string } {
  const clean = text.replace(/```json|```/g, "").trim();
  let json: unknown;
  try {
    json = JSON.parse(clean);
  } catch {
    return { ok: false, error: "the reply was not valid JSON" };
  }
  const r = RawExtraction.safeParse(json);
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
  sourceType: string,
  hint?: string
) {
  const res = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [{ inlineData: { mimeType, data: base64 } }, { text: buildUserPrompt(sourceType, hint) }],
      },
    ],
    config: { systemInstruction: SYSTEM_PROMPT, responseMimeType: "application/json", temperature: 0 },
  });
  return res.text ?? "";
}

// One model: wait and retry if busy (twice), retry once if the reply is malformed.
async function runModel(ai: GoogleGenAI, model: string, base64: string, mimeType: string, sourceType: string) {
  const delays = [2000, 5000];
  let busyTries = 0;
  let repaired = false;
  let hint: string | undefined;

  for (;;) {
    let text: string;
    try {
      text = await callOnce(ai, model, base64, mimeType, sourceType, hint);
    } catch (e) {
      if (isBusyError(e) && busyTries < delays.length) {
        await sleep(delays[busyTries++]);
        continue;
      }
      throw e;
    }
    const v = parseAndValidate(text);
    if (v.ok) return { raw: v.data, rawText: text };
    if (!repaired) {
      repaired = true;
      hint = v.error;
      continue;
    }
    throw new AiInvalidError(`The AI reply could not be used: ${v.error}`);
  }
}

// base64 = the image without the "data:..." prefix
export async function extractPlot(base64: string, mimeType: string, sourceType: string): Promise<ExtractResult> {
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
      const r = await runModel(ai, model, base64, mimeType, sourceType);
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