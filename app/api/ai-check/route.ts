import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getSignedInUser } from "../../../src/lib/supabase/server";

export async function GET() {
  const { user } = await getSignedInUser();
  if (!user) return NextResponse.json({ ok: false, message: "Sign in required." }, { status: 401 });
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) {
    return NextResponse.json({ ok: false, message: "GEMINI_API_KEY or GEMINI_MODEL missing" }, { status: 500 });
  }
  try {
    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model,
      contents: "Reply with exactly one word: ready",
    });
    return NextResponse.json({ ok: true, model, reply: res.text });
  } catch (e) {
    console.error("Gemini connection check failed", e);
    return NextResponse.json({ ok: false, message: "Could not reach the configured AI model." }, { status: 502 });
  }
}
