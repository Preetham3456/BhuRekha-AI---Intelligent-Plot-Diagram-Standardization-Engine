import { PlotGeometry } from "./schema";
import { styleV2 } from "../design/styleV2";
import {
  formToPlot, labelFor, relevantKeys, sideKey, DIRS,
  type FormState, type Verification,
} from "./form";
import type { Issue } from "./validate";
import { analyzePlot } from "./plotAnalysis";

export type Level = "ok" | "review" | "must" | "missing" | "confirmed";

export interface ReviewItem {
  key: string;
  label: string;
  value: string;          // what the lister sees, "" if unknown
  conf: number | null;    // 0..1
  level: Level;
  blocking: boolean;      // stops Approve until fixed or confirmed
  confirmable: boolean;   // show a Confirm button
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const num = (x: number) => String(Math.round(x * 100) / 100);

const AREA_UNIT: Record<string, string> = {
  sq_ft: "sq ft", sq_yd: "sq yd", sq_m: "sq m", acre: "acre", guntha: "guntha", cent: "cent", gaj: "gaj",
};

// The text shown for one field.
export function fieldValue(f: FormState, key: string): string {
  const plot = formToPlot(f);
  if (key.startsWith("side_")) {
    const b = plot.boundaries.find((x) => x.direction === key.slice(5));
    return b && b.length !== null ? `${num(b.length)} ${b.unit}` : "";
  }
  if (key.startsWith("road_")) {
    const r = plot.roads.find((x) => x.side === key.slice(5));
    return r && r.width !== null ? `${num(r.width)} ${r.unit}` : "";
  }
  if (key.startsWith("adjacent_")) {
    return f.adjacent[key.slice(9) as (typeof DIRS)[number]]?.trim() ?? "";
  }
  switch (key) {
    case "area":
      return plot.area.value === null ? "" : `${num(plot.area.value)} ${AREA_UNIT[plot.area.unit] ?? ""}`.trim();
    case "facing":
      return plot.facing ? cap(plot.facing) : "";
    case "zone":
      return plot.zone === "unverified" ? "Unverified" : cap(styleV2.zones[plot.zone].name.toLowerCase());
    case "plot_number":
      return plot.plot_number ?? "";
    case "survey_number":
      return plot.survey_number ?? "";
    default:
      return "";
  }
}

// ---------------------------------------------------------------- review table

export function reviewItems(f: FormState): ReviewItem[] {
  const items: ReviewItem[] = [];

  for (const key of relevantKeys(f)) {
    const value = fieldValue(f, key);
    const meta = f.meta[key];
    const isSide = key.startsWith("side_");

    // optional fields only get a row when there is something to review
    const optional = key === "plot_number" || key === "survey_number" || key === "facing";
    if (optional && value === "" && !meta) continue;

    // if the AI gave this field a score (or said it could not tell), use that; typed values count as 100%
    const conf = meta ? meta.conf : value !== "" ? 1 : null;
    const flagged = !!meta?.flagged;
    const confirmed = !!f.confirmed[key];

    let level: Level;
    let blocking = false;
    let confirmable = false;

    if (value === "") {
      if (isSide) {
        level = "missing"; blocking = true;              // a side must be filled in
      } else if (flagged && !confirmed) {
        level = "must"; blocking = true; confirmable = true; // "I confirm it is unknown"
      } else {
        level = "missing";
      }
    } else if (confirmed) {
      level = "confirmed";
    } else if (flagged || (conf !== null && conf < 0.7)) {
      level = "must"; blocking = true; confirmable = true;
    } else if (conf !== null && conf < 0.9) {
      level = "review"; confirmable = true;
    } else if (key === "zone" && f.zone === "unverified") {
      level = "review";                                  // not blocking: "unverified" is an allowed answer
    } else {
      level = "ok";
    }

    items.push({ key, label: labelFor(key, f.shape), value, conf, level, blocking, confirmable });
  }
  return items;
}

export function blockers(items: ReviewItem[], issues: Issue[]) {
  return {
    items: items.filter((i) => i.blocking),
    errors: issues.filter((i) => i.severity === "error"),
  };
}

export function verificationState(items: ReviewItem[], approved: boolean): Verification {
  if (approved) return "verified";
  // "Needs review" only while something actually blocks approval. Soft amber items are highlights, not blockers.
  return items.some((i) => i.blocking) ? "needs_review" : "unverified";
}

// ---------------------------------------------------------------- corrections (what the lister changed)

export interface Correction {
  field: string;
  label: string;
  aiValue: string;
  correctedValue: string;
}

// Compare the AI's draft with the final form. Every difference is a correction worth saving.
export function diffForms(draft: FormState, current: FormState): Correction[] {
  const keys = [
    ...new Set([
      ...relevantKeys(draft), ...relevantKeys(current),
      ...DIRS.map((d) => `adjacent_${d}`),
    ]),
  ];
  const out: Correction[] = [];
  const show = (v: string) => (v === "" ? "(none)" : v);

  if (draft.shape !== current.shape) {
    out.push({
      field: "shape", label: "Shape",
      aiValue: draft.shape === "three" ? "Triangle" : "Four sides",
      correctedValue: current.shape === "three" ? "Triangle" : "Four sides",
    });
  }
  for (const key of keys) {
    const a = fieldValue(draft, key);
    const b = fieldValue(current, key);
    if (a !== b) {
      out.push({ field: key, label: labelFor(key, current.shape), aiValue: show(a), correctedValue: show(b) });
    }
  }
  if (draft.northDeg.trim() !== current.northDeg.trim()) {
    out.push({
      field: "north_direction", label: "North direction",
      aiValue: show(draft.northDeg.trim()), correctedValue: show(current.northDeg.trim()),
    });
  }
  return out;
}

// The final, verified record: this is what Phase 6 will store.
export function buildApprovedRecord(f: FormState, draft: FormState | null, approvedAt: string, terrainData?: PlotGeometry["terrain_data"]) {
  let basePlot = PlotGeometry.parse(formToPlot(f, "verified"));
  if (!f.area.trim()) {
    const calculated = analyzePlot(basePlot).area;
    if (calculated) basePlot = PlotGeometry.parse({ ...basePlot, area: { ...basePlot.area, value: calculated.value, confidence: null, calculated: true } });
  }
  const plot = terrainData ? PlotGeometry.parse({ ...basePlot, terrain_data: terrainData }) : basePlot;
  return {
    plot,
    corrections: draft ? diffForms(draft, f) : [],
    source: draft ? "ai_draft" : "manual",
    approved_at: approvedAt,
    style_version: plot.style_version,
  };
}

export const sideKeys = (f: FormState) =>
  (f.shape === "three" ? (["south", "east", "west"] as const) : DIRS).map(sideKey);

// The area of the shape as drawn, in the unit chosen for "Area". null if the shape cannot be drawn.
// This is a calculated, approximate number. It is never written into the form unless the lister asks for it.
export function measuredArea(f: FormState): { value: number; text: string; quality: "exact" | "estimate" } | null {
  const area = analyzePlot(formToPlot(f)).area;
  return area ? { value: area.value, text: String(area.value), quality: area.quality } : null;
}
