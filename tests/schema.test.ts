import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PlotGeometry } from "../src/lib/schema";

const files = ["rect", "trapezoid", "corner", "three_side_road"];

describe("sample plots match the schema", () => {
  for (const name of files) {
    it(`${name}.json is valid`, () => {
      const data = JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8"));
      const result = PlotGeometry.safeParse(data);
      if (!result.success) console.log(result.error.issues);
      expect(result.success).toBe(true);
    });
  }
});

describe("schema rejects bad data", () => {
  const base = JSON.parse(readFileSync("fixtures/rect.json", "utf8"));

  it("rejects an unknown zone", () => {
    expect(PlotGeometry.safeParse({ ...base, zone: "magic" }).success).toBe(false);
  });

  it("rejects a zero-length boundary", () => {
    const bad = { ...base, boundaries: [{ ...base.boundaries[0], length: 0 }] };
    expect(PlotGeometry.safeParse(bad).success).toBe(false);
  });

  it("accepts null for unknown values", () => {
    const unknown = { ...base, facing: null, plot_number: null, area: { value: null, unit: "sq_yd", confidence: null } };
    expect(PlotGeometry.safeParse(unknown).success).toBe(true);
  });
});