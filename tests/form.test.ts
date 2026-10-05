import { describe, it, expect } from "vitest";
import { PlotGeometry } from "../src/lib/schema";
import { parseNum, formToPlot, PRESETS, DEFAULT_FORM, EMPTY_FORM } from "../src/lib/form";
import { validatePlot, hasErrors } from "../src/lib/validate";
import { renderPlot } from "../src/lib/render/renderPlot";

describe("parseNum", () => {
  it("reads normal numbers", () => {
    expect(parseNum("60")).toBe(60);
    expect(parseNum(" 12.5 ")).toBe(12.5);
    expect(parseNum("1,200")).toBe(1200);
  });
  it("treats blank, text, zero and negatives as unknown", () => {
    expect(parseNum("")).toBeNull();
    expect(parseNum("abc")).toBeNull();
    expect(parseNum("0")).toBeNull();
    expect(parseNum("-5")).toBeNull();
  });
});

describe("formToPlot", () => {
  it("builds a schema-valid plot from the default form", () => {
    const plot = formToPlot(DEFAULT_FORM);
    expect(PlotGeometry.safeParse(plot).success).toBe(true);
    expect(plot.boundaries).toHaveLength(4);
    expect(plot.roads).toEqual([{ side: "south", width: 40, unit: "ft", name: null, confidence: 1 }]);
    expect(plot.zone).toBe("residential");
  });

  it("an empty form is still schema-valid, with unknowns left as null", () => {
    const plot = formToPlot(EMPTY_FORM);
    expect(PlotGeometry.safeParse(plot).success).toBe(true);
    expect(plot.area.value).toBeNull();
    expect(plot.facing).toBeNull();
    expect(plot.zone).toBe("unverified");
    expect(plot.boundaries.every((b) => b.length === null)).toBe(true);
  });

  it("an empty form shows a friendly error instead of crashing", () => {
    const plot = formToPlot(EMPTY_FORM);
    expect(renderPlot(plot, { mode: "thumbnail" })).toContain("CANNOT DRAW THIS PLOT YET");
    expect(hasErrors(validatePlot(plot))).toBe(true);
  });

  it("a zero length is treated as missing, never drawn", () => {
    const plot = formToPlot({ ...DEFAULT_FORM, east: "0" });
    expect(plot.boundaries[1].length).toBeNull();
    expect(hasErrors(validatePlot(plot))).toBe(true);
  });

  it("the triangle shape uses three sides and ignores a north road", () => {
    const tri = PRESETS.find((p) => p.label === "Triangle")!.form;
    const plot = formToPlot({ ...tri, roads: { ...tri.roads, north: { on: true, width: "20" } } });
    expect(plot.boundaries).toHaveLength(3);
    expect(plot.roads.map((r) => r.side)).toEqual(["south"]);
  });

  it("converts metres without changing the typed numbers", () => {
    const plot = formToPlot({ ...DEFAULT_FORM, lengthUnit: "m" });
    expect(plot.boundaries[0].unit).toBe("m");
    expect(plot.boundaries[0].length).toBe(60);
  });

  it("a road with no width is kept, but flagged", () => {
    const form = { ...DEFAULT_FORM, roads: { ...DEFAULT_FORM.roads, south: { on: true, width: "" } } };
    const codes = validatePlot(formToPlot(form)).map((i) => i.code);
    expect(codes).toContain("ROAD_WIDTH_MISSING");
  });
});

describe("example presets", () => {
  for (const p of PRESETS) {
    it(`${p.label} is valid, error-free and draws`, () => {
      const plot = formToPlot(p.form);
      expect(PlotGeometry.safeParse(plot).success).toBe(true);
      expect(hasErrors(validatePlot(plot))).toBe(false);
      expect(renderPlot(plot, { mode: "thumbnail" })).not.toContain("CANNOT DRAW");
    });
  }
});

describe("neighbours", () => {
  it("copies neighbours onto the right side and leaves blanks as null", () => {
    const plot = formToPlot({ ...DEFAULT_FORM, adjacent: { north: "", east: "Plot 43 ", south: "", west: "Plot 41" } });
    const by = (id: string) => plot.boundaries.find((b) => b.id === id)!.adjacent;
    expect(by("AB")).toBeNull();      // north
    expect(by("BC")).toBe("Plot 43"); // east, trimmed
    expect(by("CD")).toBeNull();      // south
    expect(by("DA")).toBe("Plot 41"); // west
  });

  it("an empty form has no neighbours, so none are invented", () => {
    expect(formToPlot(EMPTY_FORM).boundaries.every((b) => b.adjacent === null)).toBe(true);
  });

  it("neighbours work on a triangle too", () => {
    const tri = PRESETS.find((p) => p.label === "Triangle")!.form;
    const plot = formToPlot(tri);
    expect(plot.boundaries.map((b) => b.adjacent)).toEqual([null, "Plot 22", "Open land"]);
  });
});