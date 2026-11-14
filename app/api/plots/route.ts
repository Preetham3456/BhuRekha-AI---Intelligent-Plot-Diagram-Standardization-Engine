import { NextResponse } from "next/server";
import { supabase } from "../../../src/lib/db";
import { PlotGeometry } from "../../../src/lib/schema";
import { savePlot } from "../../../src/lib/savePlot";

export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  // Re-check on the server: never trust the browser.
  const parsed = PlotGeometry.safeParse(body?.plot);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Plot data is invalid" }, { status: 400 });
  }
  if (parsed.data.verification_state !== "verified") {
    return NextResponse.json({ ok: false, message: "Only verified plots can be saved" }, { status: 400 });
  }

  try {
    const id = await savePlot(supabase, {
      plot: parsed.data,
      corrections: Array.isArray(body.corrections) ? body.corrections : [],
      source: body.source ?? "manual",
      rawExtraction: body.rawExtraction,
      model: body.model,
      promptVersion: body.promptVersion,
    });
    return NextResponse.json({ ok: true, id });
  } catch (e) {
    return NextResponse.json({ ok: false, message: String(e) }, { status: 500 });
  }
}