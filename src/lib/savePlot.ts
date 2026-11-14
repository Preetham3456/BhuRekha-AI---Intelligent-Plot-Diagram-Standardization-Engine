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