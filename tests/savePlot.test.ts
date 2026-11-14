import { describe, it, expect } from "vitest";
import { buildSaveRows } from "../src/lib/savePlot";

const plot = { plot_id: "SMP-1", style_version: "v1", zone: "residential" };

describe("buildSaveRows", () => {
  it("manual plot: no extraction row, one version", () => {
    const r = buildSaveRows({ plot, corrections: [], source: "manual" });
    expect(r.extractionRow).toBeNull();
    expect(r.versionRow.version).toBe(1);
    expect(r.plotRow.verification_state).toBe("verified");
  });

  it("AI plot: keeps raw output and corrections", () => {
    const r = buildSaveRows({
      plot,
      corrections: [{ field: "side_west", aiValue: "68 ft", correctedValue: "58 ft" }],
      source: "ai_draft",
      rawExtraction: { west: 68 },
      model: "gemini-flash",
    });
    expect(r.extractionRow?.raw_json).toEqual({ west: 68 });
    expect(r.correctionRows[0]).toEqual({ field: "side_west", ai_value: "68 ft", corrected_value: "58 ft" });
  });
});