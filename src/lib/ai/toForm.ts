import { EMPTY_FORM, DIRS, sideKey, roadKey, type FormState } from "../form";
import type { RawExtractionT } from "./rawExtraction";

type Dir = (typeof DIRS)[number];

const AI_MAX_CONF = 0.95; // the AI is never treated as 100% sure
const UNSURE = 0.5;       // a value with no confidence score must be confirmed by the lister

const conf = (c: number | null | undefined, hasValue: boolean): number | null => {
  if (!hasValue) return null;
  if (c === null || c === undefined) return UNSURE;
  return Math.min(Math.max(c, 0), AI_MAX_CONF);
};

// The AI lists fields it was unsure about as text such as "sides.east" or "Plot number". Turn them into form keys.
export function reviewKeys(list: string[]): Set<string> {
  const out = new Set<string>();
  for (const item of list) {
    const k = item
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/^sides?[._]/, "side_")
      .replace(/^roads?[._]/, "road_");
    out.add(k);
  }
  return out;
}

// Only a zoning word that is really written in the document is accepted. Anything else stays unverified.
const ZONE_WORDS: [RegExp, FormState["zone"]][] = [
  [/mixed/i, "mixed_use"],
  [/residential/i, "residential"],
  [/commercial/i, "commercial"],
  [/industrial/i, "industrial"],
  [/agricultur/i, "agricultural"],
  [/conservation/i, "conservation"],
  [/public/i, "public"],
  [/special/i, "special"],
];

function matchZone(text: string): FormState["zone"] | null {
  for (const [re, zone] of ZONE_WORDS) if (re.test(text)) return zone;
  return null;
}

export function rawToForm(raw: RawExtractionT): FormState {
  const flagged = reviewKeys(raw.requires_review ?? []);
  const shape: FormState["shape"] = raw.shape === "three" ? "three" : "four";

  const form: FormState = {
    ...EMPTY_FORM,
    shape,
    lengthUnit: raw.length_unit ?? "ft",
    roads: {
      north: { on: false, width: "" },
      east: { on: false, width: "" },
      south: { on: false, width: "" },
      west: { on: false, width: "" },
    },
    adjacent: { north: "", east: "", south: "", west: "" },
    meta: {},
    confirmed: {},
    vertices: null,
  };

  // sides: empty stays empty and is flagged, so the lister must fill it in
  const sideDirs: Dir[] = shape === "three" ? ["south", "east", "west"] : ["north", "south", "east", "west"];
  for (const d of sideDirs) {
    const s = raw.sides[d];
    const value = s?.value ?? null;
    form[d] = value === null ? "" : String(value);
    form.meta[sideKey(d)] = {
      conf: conf(s?.confidence, value !== null),
      flagged: value === null || flagged.has(sideKey(d)),
    };
  }

  // area
  const a = raw.area;
  const areaValue = a?.value ?? null;
  const areaUnitMissing = areaValue !== null && !a?.unit;
  form.area = areaValue === null ? "" : String(areaValue);
  if (a?.unit) form.areaUnit = a.unit;
  form.meta.area = {
    conf: areaUnitMissing ? UNSURE : conf(a?.confidence, areaValue !== null),
    flagged: areaUnitMissing || flagged.has("area"),
  };

  // optional text fields: a row appears in the review only if the AI found something or flagged it
  const text = (key: string, f: { value: string | null; confidence?: number | null } | null | undefined) => {
    const v = f?.value?.trim() ?? "";
    if (v !== "" || flagged.has(key)) {
      form.meta[key] = { conf: conf(f?.confidence, v !== ""), flagged: flagged.has(key) };
    }
    return v;
  };
  form.plotNumber = text("plot_number", raw.plot_number);
  form.surveyNumber = text("survey_number", raw.survey_number);

  // facing: only if the document states it
  const facing = raw.facing?.value ?? null;
  form.facing = facing ?? "";
  if (facing !== null || flagged.has("facing")) {
    form.meta.facing = { conf: conf(raw.facing?.confidence, facing !== null), flagged: flagged.has("facing") };
  }

  // zone: only a zoning word written in the document counts, and the lister must always confirm it
  const zoneText = raw.zone?.value?.trim() ?? "";
  if (zoneText !== "") {
    form.zone = matchZone(zoneText) ?? "unverified";
    form.meta.zone = { conf: conf(raw.zone?.confidence, true), flagged: true };
  }

  // north arrow: unknown stays blank
  const north = raw.north_direction_deg?.value ?? null;
  form.northDeg = north === null ? "" : String(Math.round(north * 10) / 10);

  // roads: a road with no readable width, or in a different unit, must be confirmed
  for (const r of raw.roads ?? []) {
    if (shape === "three" && r.side === "north") continue;
    const hasWidth = r.width !== null && r.width !== undefined && r.width > 0;
    const unitMismatch = !!r.unit && r.unit !== form.lengthUnit;
    form.roads[r.side] = { on: true, width: hasWidth ? String(r.width) : "" };
    form.meta[roadKey(r.side)] = {
      conf: conf(r.confidence, hasWidth),
      flagged: !hasWidth || unitMismatch || flagged.has(roadKey(r.side)),
    };
  }

  // neighbours: only labels the document shows
  for (const d of DIRS) {
    form.adjacent[d] = raw.adjacent?.[d]?.trim() ?? "";
  }

  return form;
}