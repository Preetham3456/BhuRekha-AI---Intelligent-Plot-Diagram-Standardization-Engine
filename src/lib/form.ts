import type { PlotGeometry } from "./schema";
import { buildVertices, type Pt } from "./geometry";

type Dir = "north" | "south" | "east" | "west";
export const DIRS: Dir[] = ["north", "east", "south", "west"];
export type Verification = PlotGeometry["verification_state"];

export type RoadForm = { on: boolean; width: string };

// What the AI (Phase 7) will tell us about one field: how sure it was, and whether it flagged it.
export type Meta = { conf: number | null; flagged: boolean };

// Everything typed into the form is kept as text, then converted by formToPlot().
export type FormState = {
  shape: "four" | "three";
  plotNumber: string;
  surveyNumber: string;
  lengthUnit: "ft" | "m";
  north: string;
  south: string;
  east: string;
  west: string;
  area: string;
  areaUnit: PlotGeometry["area"]["unit"];
  facing: "" | Dir;
  zone: PlotGeometry["zone"];
  roads: Record<Dir, RoadForm>;
  // Optional neighbour beyond each side, e.g. "Plot 41" or "Open land". Shown in the detailed view only.
  adjacent: Record<Dir, string>;
  // Set when the lister drags corners. In feet, y up (north = +y). null = shape is built from the side lengths.
  vertices: Pt[] | null;
  // How the north arrow is turned on the drawing, in degrees clockwise. "" = unknown.
  northDeg: string;
  // Review data: AI confidence/flags per field key, and which fields the lister has confirmed or edited.
  meta: Record<string, Meta>;
  confirmed: Record<string, boolean>;
};

const noRoads = (): Record<Dir, RoadForm> => ({
  north: { on: false, width: "" },
  east: { on: false, width: "" },
  south: { on: false, width: "" },
  west: { on: false, width: "" },
});

const noAdjacent = (): Record<Dir, string> => ({ north: "", east: "", south: "", west: "" });

export const EMPTY_FORM: FormState = {
  shape: "four",
  plotNumber: "",
  surveyNumber: "",
  lengthUnit: "ft",
  north: "", south: "", east: "", west: "",
  area: "",
  areaUnit: "sq_yd",
  facing: "",
  zone: "unverified",
  roads: noRoads(),
  adjacent: noAdjacent(),
  vertices: null,
  northDeg: "0",
  meta: {},
  confirmed: {},
};

export type Preset = { label: string; form: FormState; ai?: boolean };

// Example plots for demos. The numbers and neighbours are made-up sample data.
export const PRESETS: Preset[] = [
  {
    label: "Rectangle",
    form: {
      ...EMPTY_FORM,
      plotNumber: "42", surveyNumber: "186/A",
      north: "60", south: "60", east: "90", west: "90",
      area: "600", facing: "south", zone: "residential",
      roads: { ...noRoads(), south: { on: true, width: "40" } },
      adjacent: { ...noAdjacent(), north: "Open land", east: "Plot 43", west: "Plot 41" },
    },
  },
  {
    label: "Trapezoid",
    form: {
      ...EMPTY_FORM,
      plotNumber: "17",
      north: "50", south: "60", east: "90", west: "90",
      area: "550", facing: "south", zone: "commercial",
      roads: { ...noRoads(), south: { on: true, width: "30" } },
      adjacent: { ...noAdjacent(), north: "Open land", east: "Plot 18", west: "Plot 16" },
    },
  },
  {
    label: "Triangle",
    form: {
      ...EMPTY_FORM,
      shape: "three",
      plotNumber: "21",
      south: "60", east: "50", west: "40",
      area: "110", facing: "south", zone: "industrial",
      roads: { ...noRoads(), south: { on: true, width: "30" } },
      adjacent: { ...noAdjacent(), east: "Plot 22", west: "Open land" },
    },
  },
  {
    label: "Corner plot",
    form: {
      ...EMPTY_FORM,
      plotNumber: "8",
      north: "50", south: "50", east: "80", west: "80",
      area: "444", facing: "south", zone: "unverified",
      roads: { ...noRoads(), south: { on: true, width: "40" }, east: { on: true, width: "30" } },
      adjacent: { ...noAdjacent(), north: "Plot 9", west: "Plot 7" },
    },
  },
  {
    // SIMULATED: shows what the AI step (Phase 7) will hand to the lister. The AI "misread" the east side as 98 (really 90).
    label: "Sample AI draft",
    ai: true,
    form: {
      ...EMPTY_FORM,
      plotNumber: "17", surveyNumber: "55/2",
      north: "50", south: "60", east: "98", west: "90",
      area: "550", facing: "south", zone: "unverified",
      roads: { ...noRoads(), south: { on: true, width: "30" } },
      meta: {
        side_north: { conf: 0.97, flagged: false },
        side_east: { conf: 0.52, flagged: false },
        side_south: { conf: 0.96, flagged: false },
        side_west: { conf: 0.95, flagged: false },
        area: { conf: 0.9, flagged: false },
        road_south: { conf: 0.88, flagged: false },
        facing: { conf: 0.6, flagged: true },
        zone: { conf: null, flagged: true },
        plot_number: { conf: 0.95, flagged: false },
        survey_number: { conf: 0.8, flagged: false },
      },
    },
  },
];

export const DEFAULT_FORM: FormState = PRESETS[0].form;

// ---------------------------------------------------------------- field keys

export const sideKey = (d: Dir) => `side_${d}`;
export const roadKey = (d: Dir) => `road_${d}`;

const SIDE_LABEL_FOUR: Record<Dir, string> = {
  north: "North side", south: "South side", east: "East side", west: "West side",
};
const SIDE_LABEL_THREE: Record<Dir, string> = {
  north: "North side", south: "Base (south side)", east: "Right side (east)", west: "Left side (west)",
};

export function labelFor(key: string, shape: FormState["shape"]): string {
  if (key.startsWith("side_")) {
    const d = key.slice(5) as Dir;
    return (shape === "three" ? SIDE_LABEL_THREE : SIDE_LABEL_FOUR)[d];
  }
  if (key.startsWith("road_")) {
    const d = key.slice(5);
    return `${d.charAt(0).toUpperCase()}${d.slice(1)} road width`;
  }
  if (key.startsWith("adjacent_")) {
    const d = key.slice(9);
    return `${d.charAt(0).toUpperCase()}${d.slice(1)} neighbour`;
  }
  const fixed: Record<string, string> = {
    area: "Area", facing: "Facing", zone: "Zone",
    plot_number: "Plot number", survey_number: "Survey number",
  };
  return fixed[key] ?? key;
}

// The fields that matter for the current shape and roads.
export function relevantKeys(f: FormState): string[] {
  const sides: Dir[] = f.shape === "three" ? ["south", "east", "west"] : ["north", "east", "south", "west"];
  const roads = DIRS.filter((d) => f.roads[d].on && !(f.shape === "three" && d === "north"));
  return [
    ...sides.map(sideKey),
    "area",
    ...roads.map(roadKey),
    "facing", "zone", "plot_number", "survey_number",
  ];
}

// ---------------------------------------------------------------- converting text to numbers

// "60", " 1,200 " -> number.  "", "abc", "0", "-5" -> null (unknown, never guessed).
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/,/g, "");
  if (t === "") return null;
  const v = Number(t);
  return Number.isFinite(v) && v > 0 ? v : null;
}

// Degrees: any number is fine (0 included). Blank or text = unknown. Result is kept between 0 and 360.
export function parseDeg(s: string): number | null {
  const t = s.trim();
  if (t === "") return null;
  const v = Number(t);
  return Number.isFinite(v) ? ((v % 360) + 360) % 360 : null;
}

const round2 = (x: number) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------- form -> plot

export function formToPlot(f: FormState, verification: Verification = "unverified"): PlotGeometry {
  const unit = f.lengthUnit;
  const count = f.shape === "three" ? 3 : 4;
  const useV = f.vertices !== null && f.vertices.length === count;

  // How sure we are of a field: confirmed or typed by the lister = 100%, otherwise whatever the AI said.
  const confFor = (key: string, hasValue: boolean): number | null => {
    if (!hasValue) return null;
    if (f.confirmed[key]) return 1;
    return f.meta[key]?.conf ?? 1;
  };

  // length of side i, measured from dragged corners (feet) and shown in the chosen unit
  const measured = (i: number): number | null => {
    const v = f.vertices as Pt[];
    const a = v[i], b = v[(i + 1) % count];
    const ft = Math.hypot(b.x - a.x, b.y - a.y);
    const len = round2(unit === "m" ? ft / 3.28084 : ft);
    return len > 0 ? len : null;
  };

  const side = (i: number, id: string, text: string, direction: Dir) => {
    const length = useV ? measured(i) : parseNum(text);
    const adj = f.adjacent[direction].trim();
    return {
      id,
      length,
      unit,
      direction,
      confidence: confFor(sideKey(direction), length !== null),
      adjacent: adj === "" ? null : adj,
    };
  };

  const boundaries =
    f.shape === "four"
      ? [
          side(0, "AB", f.north, "north"), side(1, "BC", f.east, "east"),
          side(2, "CD", f.south, "south"), side(3, "DA", f.west, "west"),
        ]
      : [side(0, "AB", f.south, "south"), side(1, "BC", f.east, "east"), side(2, "CA", f.west, "west")];

  const roads = DIRS.filter((d) => f.roads[d].on && !(f.shape === "three" && d === "north")).map((d) => {
    const width = parseNum(f.roads[d].width);
    return { side: d, width, unit, name: null, confidence: confFor(roadKey(d), width !== null) };
  });

  const area = parseNum(f.area);
  const plotNo = f.plotNumber.trim();
  const surveyNo = f.surveyNumber.trim();

  // fields the AI flagged and the lister has not yet confirmed
  const requiresReview = relevantKeys(f)
    .filter((k) => f.meta[k]?.flagged && !f.confirmed[k])
    .map((k) => labelFor(k, f.shape));

  return {
    plot_id: "DRAFT",
    plot_number: plotNo === "" ? null : plotNo,
    survey_number: surveyNo === "" ? null : surveyNo,
    subdivision_number: null,
    zone: f.zone,
    area: { value: area, unit: f.areaUnit, confidence: confFor("area", area !== null) },
    facing: f.facing === "" ? null : f.facing,
    north_direction_deg: parseDeg(f.northDeg),
    boundaries,
    angles_deg: null,
    vertices: useV ? (f.vertices as Pt[]).map((p) => ({ x: p.x, y: p.y })) : null,
    // dragged corners are a hand-made sketch, so never claim survey accuracy
    geometry_mode: useV ? "representative" : f.shape === "three" ? "exact" : "representative",
    roads,
    source_type: "manual",
    requires_review: requiresReview,
    verification_state: verification,
    style_version: "v1",
    overall_confidence: null,
  };
}

// ---------------------------------------------------------------- small, testable edit helpers

// Change fields. The lister has now looked at this field, so it counts as confirmed.
export function editField(f: FormState, key: string, patch: Partial<FormState>): FormState {
  return { ...f, ...patch, confirmed: { ...f.confirmed, [key]: true } };
}

export function confirmField(f: FormState, key: string): FormState {
  return { ...f, confirmed: { ...f.confirmed, [key]: true } };
}

// Switching the shape starts the drawing fresh.
export function setShape(f: FormState, shape: FormState["shape"]): FormState {
  return { ...f, shape, vertices: null };
}

// The corners the drawing starts from (before any dragging), in feet.
export function startingVertices(f: FormState): Pt[] | null {
  const g = buildVertices(formToPlot({ ...f, vertices: null }));
  return g.ok ? g.vertices.map((v) => ({ x: v.x, y: v.y })) : null;
}

// Corners were dragged: the new sides are measured from the drawing, and the lister has seen them.
export function withVertices(f: FormState, vertices: Pt[]): FormState {
  const sides: Dir[] = f.shape === "three" ? ["south", "east", "west"] : DIRS;
  const confirmed = { ...f.confirmed };
  for (const d of sides) confirmed[sideKey(d)] = true;
  return { ...f, vertices, confirmed };
}

export function resetShape(f: FormState): FormState {
  return { ...f, vertices: null };
}
