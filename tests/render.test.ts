import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PlotGeometry } from "../src/lib/schema";
import { renderPlot } from "../src/lib/render/renderPlot";
import { fmtFtIn } from "../src/lib/format";

const load = (name: string) =>
  PlotGeometry.parse(JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8")));

// counts dimension labels like 60'-0" in the SVG
const dimCount = (svg: string) => (svg.match(/\d+&apos;-\d+&quot;/g) ?? []).length;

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
    expect(renderPlot(rect, { mode: "thumbnail" })).toContain("Representative · not survey scale");
    expect(renderPlot(rect, { mode: "detailed" })).toContain("not survey scale");
  });

  it("shows ZONE UNVERIFIED when the zone is unknown", () => {
    expect(renderPlot(load("corner"), { mode: "thumbnail" })).toContain("ZONE UNVERIFIED");
  });

  it("draws every road on a three-road plot", () => {
    const svg = renderPlot(load("three_side_road"), { mode: "thumbnail" });
    expect(svg).toContain("30 FT ROAD");
    expect(svg.match(/20 FT ROAD/g)?.length).toBe(2);
  });

  it("labels a derived area as an estimate when the source area is missing", () => {
    const bad = { ...rect, area: { value: null, unit: "sq_yd" as const, confidence: null } };
    const thumbnail = renderPlot(bad, { mode: "thumbnail" });
    const detailed = renderPlot(bad, { mode: "detailed" });
    expect(thumbnail).toContain("EST. 600 SQ YD");
    expect(thumbnail).not.toContain(">600 SQ YD</text>");
    expect(detailed).toContain("ESTIMATED AREA");
    expect(detailed).toContain("EST. 600 SQ YD");
  });

  it("returns a clear error image when the shape cannot be drawn", () => {
    const broken = { ...rect, boundaries: rect.boundaries.slice(0, 2) };
    expect(renderPlot(broken, { mode: "thumbnail" })).toContain("CANNOT DRAW THIS PLOT YET");
  });
});

describe("thumbnail vs detailed", () => {
  const rect = load("rect");
  const thumb = renderPlot(rect, { mode: "thumbnail" });
  const detail = renderPlot(rect, { mode: "detailed" });

  it("thumbnail shows only the key dimensions, detailed shows every side", () => {
    expect(dimCount(thumb)).toBe(2); // frontage + depth
    expect(dimCount(detail)).toBeGreaterThanOrEqual(4);
  });

  it("thumbnail keeps the road frontage dimension", () => {
    expect(thumb).toContain("60&apos;-0&quot;");
    expect(thumb).toContain("90&apos;-0&quot;");
  });

  it("thumbnail leaves out plot and survey numbers; detailed has them", () => {
    expect(thumb).not.toContain("PLOT 42");
    expect(thumb).not.toContain("186/A");
    expect(detail).toContain("PLOT 42");
  });

  it("only detailed has the plot details panel", () => {
    expect(thumb).not.toContain("DATA STATUS");
    expect(detail).toContain("DATA STATUS");
  });

  it("detailed panel shows number, survey, converted areas, perimeter and frontage", () => {
    expect(detail).toContain("SURVEY NUMBER");
    expect(detail).toContain("186/A");
    expect(detail).toContain("5,400 sq ft");
    expect(detail).toContain("0.12 acre");
    expect(detail).toContain("300&apos;-0&quot;"); // perimeter 60+90+60+90
    expect(detail).toContain("ROAD FRONTAGE");
    expect(detail).toContain("Representative");
  });

  it("only detailed has corner letters", () => {
    expect(detail).toContain(">A</text>");
    expect(detail).toContain(">D</text>");
    expect(thumb).not.toContain(">A</text>");
  });

  it("neighbours appear only in detailed, and only when provided", () => {
    const withNeighbours = load("corner");
    expect(renderPlot(withNeighbours, { mode: "detailed" })).toContain("Plot 9");
    expect(renderPlot(withNeighbours, { mode: "detailed" })).toContain("Plot 7");
    expect(renderPlot(withNeighbours, { mode: "thumbnail" })).not.toContain("Plot 9");
    expect(detail).not.toContain("Plot 41"); // fixture has no neighbours, so none are invented
  });

  it("panel does not invent perimeter or frontage when a length is missing", () => {
    const bad = { ...rect, boundaries: rect.boundaries.map((b, i) => (i === 1 ? { ...b, length: null } : b)) };
    const svg = renderPlot(bad, { mode: "detailed" });
    expect(svg).toContain("CANNOT DRAW"); // cannot even draw, so no panel numbers either
    expect(svg).not.toContain("PERIMETER");
  });

  it("an unverified zone reads UNVERIFIED in the panel", () => {
    expect(renderPlot(load("corner"), { mode: "detailed" })).toContain(">UNVERIFIED</text>");
  });

  it("the triangle detailed view is marked Exact", () => {
    const svg = renderPlot(load("triangle"), { mode: "detailed" });
    expect(svg).toContain(">Exact</text>");
    expect(svg).not.toContain("not survey scale");
  });

  it("the two modes are really different drawings", () => {
    expect(thumb).not.toBe(detail);
    expect(detail.length).toBeGreaterThan(thumb.length * 1.5);
  });
});
