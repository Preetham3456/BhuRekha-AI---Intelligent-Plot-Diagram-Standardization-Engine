import { describe, it, expect } from "vitest";
import { DEFAULT_FORM, EMPTY_FORM, PRESETS, formToPlot, startingVertices, withVertices, editField } from "../src/lib/form";
import { measuredArea } from "../src/lib/review";
import { validatePlot } from "../src/lib/validate";

const moved = (f: typeof DEFAULT_FORM) =>
  withVertices(f, startingVertices(f)!.map((p, i) => (i === 1 ? { x: p.x + 30, y: p.y + 10 } : p)));

describe("measuredArea", () => {
  it("matches the typed area for a rectangle", () => {
    expect(measuredArea(DEFAULT_FORM)).toEqual({ value: 600, text: "600", quality: "estimate" }); // 60 x 90 ft = 600 sq yd
  });

  it("follows the chosen unit", () => {
    expect(measuredArea({ ...DEFAULT_FORM, areaUnit: "sq_ft" })!.value).toBe(5400);
  });

  it("measures the trapezoid close to its typed 550", () => {
    const trap = PRESETS.find((p) => p.label === "Trapezoid")!.form;
    const m = measuredArea(trap)!;
    expect(Math.abs(m.value - 550)).toBeLessThan(5);
  });

  it("changes when a corner is dragged, while the typed area stays as typed", () => {
    const f = moved(DEFAULT_FORM);
    const m = measuredArea(f)!;
    expect(m.value).not.toBe(600);
    expect(f.area).toBe("600"); // never changed behind the lister's back
    expect(formToPlot(f).area.value).toBe(600);
  });

  it("adopting the measured area makes the mismatch warning go away, and counts as an edit", () => {
    const f = moved(DEFAULT_FORM);
    expect(validatePlot(formToPlot(f)).map((i) => i.code)).toContain("AREA_MISMATCH");
    const adopted = editField(f, "area", { area: measuredArea(f)!.text });
    expect(validatePlot(formToPlot(adopted)).map((i) => i.code)).not.toContain("AREA_MISMATCH");
    expect(adopted.confirmed.area).toBe(true);
  });

  it("is unknown when the shape cannot be drawn or crosses itself", () => {
    expect(measuredArea(EMPTY_FORM)).toBeNull();
    const v = startingVertices(DEFAULT_FORM)!;
    expect(measuredArea(withVertices(DEFAULT_FORM, [v[0], v[2], v[1], v[3]]))).toBeNull();
  });

  it("the warning after reshaping by hand says so", () => {
    const msg = validatePlot(formToPlot(moved(DEFAULT_FORM))).find((i) => i.code === "AREA_MISMATCH")!.message;
    expect(msg).toContain("reshaped by hand");
  });
});
