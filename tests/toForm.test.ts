import { describe, it, expect } from "vitest";
import { RawExtraction } from "../src/lib/ai/rawExtraction";
import { rawToForm, reviewKeys } from "../src/lib/ai/toForm";
import { reviewItems } from "../src/lib/review";
import { formToPlot } from "../src/lib/form";

// A real AI result for a sale deed sketch (east side not written on the document).
const deed = RawExtraction.parse({
  shape: "four",
  length_unit: "ft",
  sides: {
    north: { value: 118, confidence: 0.95 },
    south: { value: 116, confidence: 0.95 },
    east: { value: null, confidence: 0 },
    west: { value: 77, confidence: 0.95 },
  },
  area: { value: 1001, unit: "sq_yd", confidence: 0.95 },
  facing: { value: null, confidence: 0 },
  zone: { value: null, confidence: 0 },
  plot_number: { value: "25", confidence: 0.95 },
  survey_number: { value: "145 (PART)", confidence: 0.95 },
  north_direction_deg: { value: 0, confidence: 0.95 },
  roads: [{ side: "east", width: 40, unit: "ft", name: null, confidence: 0.9 }],
  adjacent: { north: "Sy. No: 145 (PART)", south: "PLOT NO: 24.", east: "PARK AREA.", west: null },
  requires_review: ["sides.east"],
});

describe("rawToForm", () => {
  it("maps the readable values into the form", () => {
    const f = rawToForm(deed);
    expect(f.north).toBe("118");
    expect(f.south).toBe("116");
    expect(f.west).toBe("77");
    expect(f.east).toBe("");
    expect(f.area).toBe("1001");
    expect(f.areaUnit).toBe("sq_yd");
    expect(f.plotNumber).toBe("25");
    expect(f.surveyNumber).toBe("145 (PART)");
    expect(f.roads.east).toEqual({ on: true, width: "40" });
    expect(f.adjacent.east).toBe("PARK AREA.");
  });

  it("an empty side blocks approval until the lister fills it in", () => {
    const item = reviewItems(rawToForm(deed)).find((i) => i.key === "side_east");
    expect(item?.blocking).toBe(true);
    expect(item?.level).toBe("missing");
  });

  it("never invents zone or facing", () => {
    const plot = formToPlot(rawToForm(deed));
    expect(plot.zone).toBe("unverified");
    expect(plot.facing).toBeNull();
  });

  it("a zone written in the document still has to be confirmed; unknown words stay unverified", () => {
    const a = rawToForm(RawExtraction.parse({ sides: {}, zone: { value: "Residential", confidence: 0.9 } }));
    expect(a.zone).toBe("residential");
    expect(a.meta.zone.flagged).toBe(true);
    const b = rawToForm(RawExtraction.parse({ sides: {}, zone: { value: "Park area", confidence: 0.9 } }));
    expect(b.zone).toBe("unverified");
  });

  it("a value with no confidence score counts as unsure", () => {
    const f = rawToForm(RawExtraction.parse({ sides: { north: { value: 60 } } }));
    expect(f.meta.side_north.conf).toBe(0.5);
  });

  it("a triangle ignores a north side and a north road", () => {
    const f = rawToForm(
      RawExtraction.parse({
        shape: "three",
        sides: { north: { value: 10 }, south: { value: 60 }, east: { value: 50 }, west: { value: 40 } },
        roads: [{ side: "north", width: 30 }],
      })
    );
    expect(f.roads.north.on).toBe(false);
    expect(f.meta.side_north).toBeUndefined();
  });
});

describe("reviewKeys", () => {
  it("turns the AI's field names into form keys", () => {
    const k = reviewKeys(["sides.east", "Plot number", "roads.south"]);
    expect(k.has("side_east")).toBe(true);
    expect(k.has("plot_number")).toBe(true);
    expect(k.has("road_south")).toBe(true);
  });
});