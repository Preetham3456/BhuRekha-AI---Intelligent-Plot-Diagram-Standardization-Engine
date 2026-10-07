import { describe, it, expect } from "vitest";
import {
  DEFAULT_FORM, PRESETS, formToPlot, startingVertices, withVertices, resetShape, parseDeg, sideKey,
} from "../src/lib/form";
import { layoutPlot, renderPlot, screenToFeet } from "../src/lib/render/renderPlot";
import { validatePlot } from "../src/lib/validate";
import { reviewItems } from "../src/lib/review";

const rect = formToPlot(DEFAULT_FORM);

describe("layoutPlot / screenToFeet", () => {
  it("gives one on-screen point per corner", () => {
    const lay = layoutPlot(rect, "thumbnail");
    expect(lay.ok).toBe(true);
    if (lay.ok) expect(lay.points).toHaveLength(4);
  });

  it("converting a corner to the screen and back returns the original feet", () => {
    const lay = layoutPlot(rect, "detailed");
    if (!lay.ok) throw new Error("layout failed");
    lay.points.forEach((p, i) => {
      const back = screenToFeet(lay.frame, p.x, p.y);
      expect(back.x).toBeCloseTo(lay.g.vertices[i].x, 6);
      expect(back.y).toBeCloseTo(lay.g.vertices[i].y, 6);
    });
  });

  it("a frozen frame keeps the other corners still while one corner moves", () => {
    const first = layoutPlot(rect, "thumbnail");
    if (!first.ok) throw new Error("layout failed");
    const moved = first.g.vertices.map((v, i) => (i === 1 ? { x: v.x + 20, y: v.y + 5 } : v));
    const plot2 = formToPlot(withVertices(DEFAULT_FORM, moved));
    const frozen = layoutPlot(plot2, "thumbnail", first.frame);
    if (!frozen.ok) throw new Error("layout failed");
    for (const i of [0, 2, 3]) {
      expect(frozen.points[i].x).toBeCloseTo(first.points[i].x, 6);
      expect(frozen.points[i].y).toBeCloseTo(first.points[i].y, 6);
    }
    expect(frozen.points[1].x).not.toBeCloseTo(first.points[1].x, 3);
  });

  it("renderPlot with a frozen frame draws the same picture when nothing moved", () => {
    const lay = layoutPlot(rect, "thumbnail");
    if (!lay.ok) throw new Error("layout failed");
    expect(renderPlot(rect, { mode: "thumbnail", frame: lay.frame })).toBe(renderPlot(rect, { mode: "thumbnail" }));
  });
});

describe("dragging corners", () => {
  it("startingVertices gives the corners the drawing starts from", () => {
    const v = startingVertices(DEFAULT_FORM)!;
    expect(v).toHaveLength(4);
  });

  it("dragged corners become the shape, and side lengths are measured from them", () => {
    const v = startingVertices(DEFAULT_FORM)!;
    // pull corner B (north-east) 10 ft to the right: the north side grows from 60 to 70
    const moved = v.map((p, i) => (i === 1 ? { x: p.x + 10, y: p.y } : p));
    const plot = formToPlot(withVertices(DEFAULT_FORM, moved));
    const len = (id: string) => plot.boundaries.find((b) => b.id === id)!.length;
    expect(len("AB")).toBeCloseTo(70, 2);
    expect(plot.vertices).toHaveLength(4);
  });

  it("dragged shapes are never claimed to be survey-accurate", () => {
    const v = startingVertices(PRESETS.find((p) => p.label === "Triangle")!.form)!;
    const tri = withVertices(PRESETS.find((p) => p.label === "Triangle")!.form, v);
    expect(formToPlot(tri).geometry_mode).toBe("representative");
  });

  it("dragging counts as confirming every side", () => {
    const f = withVertices(DEFAULT_FORM, startingVertices(DEFAULT_FORM)!);
    for (const d of ["north", "east", "south", "west"] as const) expect(f.confirmed[sideKey(d)]).toBe(true);
  });

  it("Reset shape goes back to the typed side lengths", () => {
    const v = startingVertices(DEFAULT_FORM)!;
    const f = resetShape(withVertices(DEFAULT_FORM, v.map((p, i) => (i === 1 ? { x: p.x + 10, y: p.y } : p))));
    expect(f.vertices).toBeNull();
    expect(formToPlot(f).boundaries[0].length).toBe(60);
  });

  it("lengths follow the unit: dragged feet are shown in metres when metres are chosen", () => {
    const f = withVertices({ ...DEFAULT_FORM, lengthUnit: "m" }, startingVertices(DEFAULT_FORM)!);
    expect(formToPlot(f).boundaries[0].length).toBeCloseTo(60 / 3.28084, 2);
  });

  it("corners from an old shape are ignored when the shape changes", () => {
    const v = startingVertices(DEFAULT_FORM)!;
    const stale = { ...DEFAULT_FORM, shape: "three" as const, vertices: v };
    expect(formToPlot(stale).vertices).toBeNull();
  });

  it("dragging a corner across the plot is caught as crossing sides", () => {
    const v = startingVertices(DEFAULT_FORM)!;
    // swap two corners so the outline crosses itself (a bow-tie)
    const bow = [v[0], v[2], v[1], v[3]];
    const issues = validatePlot(formToPlot(withVertices(DEFAULT_FORM, bow)));
    expect(issues.map((i) => i.code)).toContain("SELF_INTERSECT");
  });

  it("a collapsed side shows as missing instead of drawing a zero length", () => {
    const v = startingVertices(DEFAULT_FORM)!;
    const collapsed = v.map((p, i) => (i === 1 ? { ...v[0] } : p));
    const items = reviewItems(withVertices(DEFAULT_FORM, collapsed));
    expect(items.find((i) => i.key === "side_north")?.level).toBe("missing");
  });
});

describe("north direction", () => {
  it("parseDeg keeps angles between 0 and 360 and treats blank or text as unknown", () => {
    expect(parseDeg("")).toBeNull();
    expect(parseDeg("abc")).toBeNull();
    expect(parseDeg("0")).toBe(0);
    expect(parseDeg("-90")).toBe(270);
    expect(parseDeg("450")).toBe(90);
  });

  it("turns the north arrow, and leaves it alone at 0", () => {
    const turned = renderPlot(formToPlot({ ...DEFAULT_FORM, northDeg: "30" }), { mode: "thumbnail" });
    expect(turned).toContain("rotate(30 0 26)");
    expect(renderPlot(rect, { mode: "thumbnail" })).not.toContain(" 0 26)");
  });

  it("an unknown north direction is flagged", () => {
    const codes = validatePlot(formToPlot({ ...DEFAULT_FORM, northDeg: "" })).map((i) => i.code);
    expect(codes).toContain("NO_NORTH");
  });
});

describe("approved state in the drawing", () => {
  it("the detailed panel shows Verified only after approval", () => {
    expect(renderPlot(formToPlot(DEFAULT_FORM, "unverified"), { mode: "detailed" })).toContain("Not verified");
    expect(renderPlot(formToPlot(DEFAULT_FORM, "needs_review"), { mode: "detailed" })).toContain("Needs review");
    expect(renderPlot(formToPlot(DEFAULT_FORM, "verified"), { mode: "detailed" })).toContain(">Verified</text>");
  });
});
