import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PlotGeometry } from "../src/lib/schema";
import { renderPlot } from "../src/lib/render/renderPlot";
import { fmtFtIn } from "../src/lib/format";

const load = (name: string) =>
  PlotGeometry.parse(JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8")));

describe("formatting", () => {
  it("formats feet-inches", () => {
    expect(fmtFtIn(60)).toBe(`60'-0"`);
    expect(fmtFtIn(12.5)).toBe(`12'-6"`);
  });
});

describe("renderPlot", () => {
  const rect = load("rect");

  it("is deterministic: same data gives identical SVG", () => {
    expect(renderPlot(rect, { mode: "thumbnail" })).toBe(renderPlot(rect, { mode: "thumbnail" }));
    expect(renderPlot(rect, { mode: "detailed" })).toBe(renderPlot(rect, { mode: "detailed" }));
  });

  it("shows area, dimensions, road, facing and the zone", () => {
    const svg = renderPlot(rect, { mode: "thumbnail" });
    expect(svg).toContain("600 SQ YD");
    expect(svg).toContain("60&apos;-0&quot;"); // the quote marks are written safely in the SVG
    expect(svg).toContain("40 FT ROAD");
    expect(svg).toContain("SOUTH FACING");
    expect(svg).toContain("RESIDENTIAL");
    expect(svg).toContain("#F59E0B");
  });

  it("labels shapes built from side lengths as representative", () => {
    expect(renderPlot(rect, { mode: "thumbnail" })).toContain("Representative sketch");
  });

  it("shows ZONE UNVERIFIED when the zone is unknown", () => {
    expect(renderPlot(load("corner"), { mode: "thumbnail" })).toContain("ZONE UNVERIFIED");
  });

  it("draws every road on a three-road plot", () => {
    const svg = renderPlot(load("three_side_road"), { mode: "thumbnail" });
    expect(svg).toContain("30 FT ROAD");
    expect(svg.match(/20 FT ROAD/g)?.length).toBe(2);
  });

  it("detailed mode adds the survey number and adjacent labels", () => {
    expect(renderPlot(rect, { mode: "detailed" })).toContain("SURVEY 186/A");
    const corner = renderPlot(load("corner"), { mode: "detailed" });
    expect(corner).toContain("Plot 9");
    expect(corner).toContain("Plot 7");
  });

  it("never invents a missing dimension or area", () => {
    const bad = { ...rect, area: { value: null, unit: "sq_yd" as const, confidence: null } };
    expect(renderPlot(bad, { mode: "thumbnail" })).toContain("AREA NOT VERIFIED");
  });

  it("returns a clear error image when the shape cannot be drawn", () => {
    const broken = { ...rect, boundaries: rect.boundaries.slice(0, 2) };
    expect(renderPlot(broken, { mode: "thumbnail" })).toContain("CANNOT DRAW THIS PLOT YET");
  });
});