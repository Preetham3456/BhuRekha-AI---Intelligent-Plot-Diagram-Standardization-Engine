import { describe, it, expect } from "vitest";
import { PlotGeometry } from "../src/lib/schema";
import {
  DEFAULT_FORM, EMPTY_FORM, PRESETS, formToPlot, editField, confirmField, sideKey,
} from "../src/lib/form";
import {
  reviewItems, blockers, verificationState, diffForms, buildApprovedRecord,
} from "../src/lib/review";
import { validatePlot } from "../src/lib/validate";

const draft = PRESETS.find((p) => p.ai)!.form;
const level = (f: typeof draft, key: string) => reviewItems(f).find((i) => i.key === key)?.level;

describe("review items", () => {
  it("a normal manual plot has nothing blocking", () => {
    const items = reviewItems(DEFAULT_FORM);
    expect(items.some((i) => i.blocking)).toBe(false);
    expect(items.every((i) => i.level === "ok")).toBe(true);
  });

  it("the sample AI draft flags the east side (52%), facing and zone", () => {
    const blocking = reviewItems(draft).filter((i) => i.blocking).map((i) => i.key).sort();
    expect(blocking).toEqual(["facing", "side_east", "zone"]);
  });

  it("uses the confidence bands: 90+ ok, 70-89 review, below 70 must confirm", () => {
    expect(level(draft, "side_north")).toBe("ok");       // 97%
    expect(level(draft, "area")).toBe("ok");             // 90%
    expect(level(draft, "road_south")).toBe("review");   // 88%
    expect(level(draft, "survey_number")).toBe("review"); // 80%
    expect(level(draft, "side_east")).toBe("must");      // 52%
  });

  it("a field the AI could not read shows no confidence instead of a fake 100%", () => {
    expect(reviewItems(draft).find((i) => i.key === "zone")!.conf).toBeNull();
    expect(reviewItems(DEFAULT_FORM).find((i) => i.key === "zone")!.conf).toBe(1); // typed by hand
  });

  it("editing a field counts as confirming it", () => {
    const fixed = editField(draft, sideKey("east"), { east: "90" });
    expect(level(fixed, "side_east")).toBe("confirmed");
  });

  it("Confirm clears a flagged field without changing its value", () => {
    const f = confirmField(draft, "facing");
    expect(level(f, "facing")).toBe("confirmed");
    expect(f.facing).toBe(draft.facing);
  });

  it("an empty side is missing and blocking; an empty area is missing but not blocking", () => {
    const items = reviewItems(EMPTY_FORM);
    expect(items.find((i) => i.key === "side_north")).toMatchObject({ level: "missing", blocking: true });
    expect(items.find((i) => i.key === "area")).toMatchObject({ level: "missing", blocking: false });
  });

  it("a confirmed field that is later cleared is missing again", () => {
    const cleared = editField(DEFAULT_FORM, sideKey("north"), { north: "" });
    expect(level(cleared, "side_north")).toBe("missing");
  });

  it("an unverified zone is a gentle review, not a blocker", () => {
    const f = { ...DEFAULT_FORM, zone: "unverified" as const };
    const z = reviewItems(f).find((i) => i.key === "zone")!;
    expect(z.level).toBe("review");
    expect(z.blocking).toBe(false);
  });

  it("triangle shows three sides, not a north side", () => {
    const tri = PRESETS.find((p) => p.label === "Triangle")!.form;
    const keys = reviewItems(tri).map((i) => i.key);
    expect(keys).toContain("side_south");
    expect(keys).not.toContain("side_north");
  });
});

describe("approval gate", () => {
  it("the AI draft cannot be approved until everything is fixed or confirmed", () => {
    const plot = formToPlot(draft);
    expect(blockers(reviewItems(draft), validatePlot(plot)).items).toHaveLength(3);

    let f = editField(draft, sideKey("east"), { east: "90" }); // the lister fixes the misread side
    f = confirmField(f, "facing");
    f = editField(f, "zone", { zone: "commercial" });
    const after = blockers(reviewItems(f), validatePlot(formToPlot(f)));
    expect(after.items).toHaveLength(0);
    expect(after.errors).toHaveLength(0);
  });

  it("validation errors also block approval", () => {
    const bad = { ...DEFAULT_FORM, east: "0" };
    const b = blockers(reviewItems(bad), validatePlot(formToPlot(bad)));
    expect(b.items.length + b.errors.length).toBeGreaterThan(0);
  });

  it("verification state: draft, needs review, verified", () => {
    expect(verificationState(reviewItems(DEFAULT_FORM), false)).toBe("unverified");
    expect(verificationState(reviewItems(draft), false)).toBe("needs_review");
    expect(verificationState(reviewItems(draft), true)).toBe("verified");
  });

  it("soft review items (70-89%) do not make the state 'Needs review' once nothing blocks approval", () => {
    let f = editField(draft, sideKey("east"), { east: "90" });
    f = confirmField(f, "facing");
    f = editField(f, "zone", { zone: "commercial" });
    expect(reviewItems(f).some((i) => i.level === "review")).toBe(true); // road 88%, survey 80% remain
    expect(verificationState(reviewItems(f), false)).toBe("unverified");
  });
});

describe("AI draft data in the plot", () => {
  it("carries the AI confidence and review flags until the lister confirms", () => {
    const plot = formToPlot(draft);
    expect(plot.boundaries.find((b) => b.direction === "east")!.confidence).toBe(0.52);
    expect(plot.requires_review).toEqual(["Facing", "Zone"]);

    const fixed = confirmField(editField(draft, sideKey("east"), { east: "90" }), "facing");
    const plot2 = formToPlot(fixed);
    expect(plot2.boundaries.find((b) => b.direction === "east")!.confidence).toBe(1);
    expect(plot2.requires_review).toEqual(["Zone"]);
  });

  it("the checks box warns about the misread side before it is fixed", () => {
    const codes = validatePlot(formToPlot(draft)).map((i) => i.code);
    expect(codes).toContain("LOW_CONFIDENCE");
    expect(codes).toContain("REQUIRES_REVIEW");
    expect(codes).toContain("AREA_MISMATCH"); // the wrong side makes the area not add up
  });

  it("fixing the side makes the area check pass", () => {
    const fixed = editField(draft, sideKey("east"), { east: "90" });
    expect(validatePlot(formToPlot(fixed)).map((i) => i.code)).not.toContain("AREA_MISMATCH");
  });
});

describe("corrections log", () => {
  it("is empty when nothing changed", () => {
    expect(diffForms(draft, draft)).toEqual([]);
  });

  it("records what the AI said and what the lister corrected it to", () => {
    let f = editField(draft, sideKey("east"), { east: "90" });
    f = editField(f, "zone", { zone: "commercial" });
    const c = diffForms(draft, f);
    expect(c).toContainEqual({ field: "side_east", label: "East side", aiValue: "98 ft", correctedValue: "90 ft" });
    expect(c.find((x) => x.field === "zone")).toMatchObject({ aiValue: "Unverified", correctedValue: "Commercial" });
    expect(c.find((x) => x.field === "side_north")).toBeUndefined(); // untouched fields are not listed
  });

  it("confirming without changing a value is not a correction", () => {
    expect(diffForms(draft, confirmField(draft, "facing"))).toEqual([]);
  });

  it("records changed neighbours and north direction", () => {
    const f = { ...draft, adjacent: { ...draft.adjacent, west: "Plot 7" }, northDeg: "12" };
    const fields = diffForms(draft, f).map((c) => c.field);
    expect(fields).toContain("adjacent_west");
    expect(fields).toContain("north_direction");
  });
});

describe("approved record", () => {
  it("is a valid, verified plot with the corrections attached", () => {
    let f = editField(draft, sideKey("east"), { east: "90" });
    f = confirmField(f, "facing");
    f = editField(f, "zone", { zone: "commercial" });
    const rec = buildApprovedRecord(f, draft, "2026-10-05T10:00:00.000Z");
    expect(PlotGeometry.safeParse(rec.plot).success).toBe(true);
    expect(rec.plot.verification_state).toBe("verified");
    expect(rec.plot.requires_review).toEqual([]);
    expect(rec.source).toBe("ai_draft");
    expect(rec.corrections.length).toBeGreaterThan(0);
    expect(rec.approved_at).toBe("2026-10-05T10:00:00.000Z");
  });

  it("a manual plot has no corrections", () => {
    const rec = buildApprovedRecord(DEFAULT_FORM, null, "2026-10-05T10:00:00.000Z");
    expect(rec.source).toBe("manual");
    expect(rec.corrections).toEqual([]);
  });
});
