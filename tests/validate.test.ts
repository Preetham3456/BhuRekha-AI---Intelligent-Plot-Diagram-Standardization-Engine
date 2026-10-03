import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { PlotGeometry } from "../src/lib/schema";
import { validatePlot, hasErrors } from "../src/lib/validate";
import { renderPlot } from "../src/lib/render/renderPlot";

const load = (name: string): PlotGeometry =>
  PlotGeometry.parse(JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8")));
const codes = (p: PlotGeometry) => validatePlot(p).map((i) => i.code);

describe("validatePlot on the sample plots", () => {
  it("a clean rectangle has no issues", () => {
    expect(validatePlot(load("rect"))).toEqual([]);
  });

  it("a clean trapezoid has no issues", () => {
    expect(validatePlot(load("trapezoid"))).toEqual([]);
  });

  it("a clean triangle has no issues and draws", () => {
    const tri = load("triangle");
    expect(validatePlot(tri)).toEqual([]);
    expect(renderPlot(tri, { mode: "thumbnail" })).toContain("110 SQ YD");
  });

  it("the corner plot reports unverified zone and review items, but no errors", () => {
    const issues = validatePlot(load("corner"));
    const c = issues.map((i) => i.code);
    expect(c).toContain("ZONE_UNVERIFIED");
    expect(c).toContain("REQUIRES_REVIEW");
    expect(c).toContain("REVIEW_CONFIDENCE");
    expect(hasErrors(issues)).toBe(false);
  });
});

describe("validatePlot catches problems", () => {
  const rect = load("rect");

  it("flags an area that does not match the sides (warning when angles unknown)", () => {
    const bad = { ...rect, area: { ...rect.area, value: 900 } };
    const issue = validatePlot(bad).find((i) => i.code === "AREA_MISMATCH");
    expect(issue?.severity).toBe("warning");
  });

  it("makes an area mismatch an error when the shape is exact", () => {
    const exact: PlotGeometry = {
      ...rect,
      geometry_mode: "exact",
      vertices: [{ x: 0, y: 90 }, { x: 60, y: 90 }, { x: 60, y: 0 }, { x: 0, y: 0 }],
      area: { ...rect.area, value: 900 },
    };
    const issue = validatePlot(exact).find((i) => i.code === "AREA_MISMATCH");
    expect(issue?.severity).toBe("error");
  });

  it("flags a missing length as an error", () => {
    const bad = { ...rect, boundaries: rect.boundaries.map((b, i) => (i === 1 ? { ...b, length: null } : b)) };
    const issues = validatePlot(bad);
    expect(codes(bad)).toContain("MISSING_BOUNDARY");
    expect(hasErrors(issues)).toBe(true);
  });

  it("flags sides that cannot close", () => {
    const bad = {
      ...rect,
      boundaries: [
        { ...rect.boundaries[0], length: 10 },
        { ...rect.boundaries[1], length: 5 },
        { ...rect.boundaries[2], length: 100 },
        { ...rect.boundaries[3], length: 5 },
      ],
    };
    expect(codes(bad)).toContain("SHAPE_CANNOT_CLOSE");
  });

  it("flags facing that does not match any road", () => {
    expect(codes({ ...rect, facing: "north" })).toContain("FACING_CONFLICT");
  });

  it("flags two roads on the same side", () => {
    const bad = { ...rect, roads: [...rect.roads, { ...rect.roads[0] }] };
    expect(codes(bad)).toContain("DUP_ROAD");
  });

  it("flags missing north direction", () => {
    expect(codes({ ...rect, north_direction_deg: null })).toContain("NO_NORTH");
  });

  it("flags missing area and missing road width", () => {
    const bad = { ...rect, area: { value: null, unit: "sq_yd" as const, confidence: null }, roads: [{ ...rect.roads[0], width: null }] };
    const c = codes(bad);
    expect(c).toContain("AREA_MISSING");
    expect(c).toContain("ROAD_WIDTH_MISSING");
  });

  it("flags low confidence (must confirm) and medium confidence (review)", () => {
    const low = { ...rect, boundaries: rect.boundaries.map((b, i) => (i === 0 ? { ...b, confidence: 0.5 } : b)) };
    const mid = { ...rect, boundaries: rect.boundaries.map((b, i) => (i === 0 ? { ...b, confidence: 0.8 } : b)) };
    expect(codes(low)).toContain("LOW_CONFIDENCE");
    expect(codes(mid)).toContain("REVIEW_CONFIDENCE");
  });

  it("flags a very thin plot and a crossing shape", () => {
    const thin = {
      ...rect,
      boundaries: rect.boundaries.map((b, i) => ({ ...b, length: i % 2 === 0 ? 10 : 200 })),
      area: { ...rect.area, value: 222.2 },
    };
    expect(codes(thin)).toContain("UNLIKELY_SHAPE");
    const bowtie: PlotGeometry = { ...rect, vertices: [{ x: 0, y: 0 }, { x: 60, y: 90 }, { x: 60, y: 0 }, { x: 0, y: 90 }] };
    expect(codes(bowtie)).toContain("SELF_INTERSECT");
  });

  it("lists errors before warnings before info", () => {
    const bad = { ...rect, zone: "unverified" as const, facing: "north" as const, area: { ...rect.area, value: null } };
    const sev = validatePlot({ ...bad, boundaries: rect.boundaries.map((b, i) => (i === 0 ? { ...b, length: null } : b)) }).map((i) => i.severity);
    const rank = { error: 0, warning: 1, info: 2 } as const;
    const ranks = sev.map((s) => rank[s]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });
});