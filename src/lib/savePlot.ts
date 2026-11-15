import type { SupabaseClient } from "@supabase/supabase-js";

export interface SaveInput {
  plot: { plot_id: string; style_version: string; [k: string]: unknown };
  corrections: { field: string; aiValue: string; correctedValue: string }[];
  source: string;              // "ai_draft" or "manual"
  rawExtraction?: unknown;     // the AI's original output, if any
  model?: string;
  promptVersion?: string;
}

// Pure function: decides what rows to write. Easy to test, no database needed.
export function buildSaveRows(input: SaveInput) {
  const { plot } = input;
  return {
    plotRow: {
      listing_ref: plot.plot_id,
      verified_geometry: plot,
      verification_state: "verified",
      style_version: plot.style_version,
    },
    extractionRow:
      input.source === "ai_draft" && input.rawExtraction
        ? {
            model: input.model ?? null,
            prompt_version: input.promptVersion ?? null,
            raw_json: input.rawExtraction,
          }
        : null,
    correctionRows: input.corrections.map((c) => ({
      field: c.field,
      ai_value: c.aiValue,
      corrected_value: c.correctedValue,
    })),
    versionRow: { version: 1, geometry: plot, style_version: plot.style_version },
  };
}

// Writes everything. If any step fails, the new plot is removed (children cascade).
export async function savePlot(client: SupabaseClient, input: SaveInput) {
  const rows = buildSaveRows(input);

  const { data: plot, error } = await client
    .from("plots")
    .insert(rows.plotRow)
    .select("id")
    .single();
  if (error || !plot) throw new Error(error?.message ?? "Could not save plot");

  const plotId = plot.id as string;
  try {
    const steps = [
      client.from("plot_versions").insert({ plot_id: plotId, ...rows.versionRow }),
    ];
    if (rows.extractionRow) {
      steps.push(client.from("plot_extractions").insert({ plot_id: plotId, ...rows.extractionRow }));
    }
    if (rows.correctionRows.length > 0) {
      steps.push(
        client.from("plot_corrections").insert(rows.correctionRows.map((r) => ({ plot_id: plotId, ...r })))
      );
    }
    for (const res of await Promise.all(steps)) {
      if (res.error) throw new Error(res.error.message);
    }
  } catch (e) {
    await client.from("plots").delete().eq("id", plotId);
    throw e;
  }
  return plotId;
}

// Re-approval: keep the same plot, add the next version.
export async function saveNewVersion(client: SupabaseClient, plotId: string, input: SaveInput) {
  const rows = buildSaveRows(input);

  const { data: last, error: e1 } = await client
    .from("plot_versions")
    .select("version")
    .eq("plot_id", plotId)
    .order("version", { ascending: false })
    .limit(1);
  if (e1) throw new Error(e1.message);
  const next = (last?.[0]?.version ?? 0) + 1;

  const { error: e2 } = await client
    .from("plot_versions")
    .insert({ plot_id: plotId, version: next, geometry: input.plot, style_version: input.plot.style_version });
  if (e2) throw new Error(e2.message);

  const { error: e3 } = await client
    .from("plots")
    .update({
      verified_geometry: input.plot,
      verification_state: "verified",
      style_version: input.plot.style_version,
      updated_at: new Date().toISOString(),
    })
    .eq("id", plotId);
  if (e3) throw new Error(e3.message);

  if (rows.correctionRows.length > 0) {
    const { error: e4 } = await client
      .from("plot_corrections")
      .insert(rows.correctionRows.map((r) => ({ plot_id: plotId, ...r })));
    if (e4) throw new Error(e4.message);
  }
  return next;
}