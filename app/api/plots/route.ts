import { NextResponse } from "next/server";
import { getSignedInUser } from "../../../src/lib/supabase/server";
import { PlotGeometry } from "../../../src/lib/schema";
import { savePlot, saveNewVersion } from "../../../src/lib/savePlot";
import { renderAndStore } from "../../../src/lib/renderAssets";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const { supabase, user } = await getSignedInUser();
  if (!user) return NextResponse.json({ ok: false, message: "Sign in to save plots." }, { status: 401 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = PlotGeometry.safeParse(body?.plot);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, message: "Plot data is invalid" }, { status: 400 });
  }
  if (parsed.data.verification_state !== "verified") {
    return NextResponse.json({ ok: false, message: "Only verified plots can be saved" }, { status: 400 });
  }
  if (body.plotId !== undefined && !(typeof body.plotId === "string" && UUID.test(body.plotId))) {
    return NextResponse.json({ ok: false, message: "Invalid plot id" }, { status: 400 });
  }

  const input = {
    plot: parsed.data,
    corrections: Array.isArray(body.corrections) ? body.corrections : [],
    source: typeof body.source === "string" ? body.source : "manual",
    rawExtraction: body.rawExtraction,
    model: typeof body.model === "string" ? body.model : undefined,
    promptVersion: typeof body.promptVersion === "string" ? body.promptVersion : undefined,
  };

  try {
    let id: string;
    let version: number;
    if (body.plotId) {
      id = body.plotId as string;
      version = await saveNewVersion(supabase, id, input);
    } else {
      id = await savePlot(supabase, input);
      version = 1;
    }

    // The verified data is already safe. A drawing failure must not undo it.
    let render = null;
    let renderError: string | null = null;
    try {
      render = await renderAndStore(supabase, id, parsed.data, version);
    } catch (e) {
      console.error("Plot saved but its diagrams could not be rendered", e);
      renderError = "render_failed";
    }
    return NextResponse.json({ ok: true, id, version, render, renderError });
  } catch (e) {
    console.error("Saving verified plot failed", e);
    return NextResponse.json(
      { ok: false, message: "The database could not be reached. Check the Supabase project URL and status, then try again." },
      { status: 500 }
    );
  }
}
