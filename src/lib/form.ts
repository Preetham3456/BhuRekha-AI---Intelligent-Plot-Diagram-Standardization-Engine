import type { PlotGeometry } from "./schema";

type Dir = "north" | "south" | "east" | "west";
export const DIRS: Dir[] = ["north", "east", "south", "west"];

export type RoadForm = { on: boolean; width: string };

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
};

// Example plots for demos. The numbers and neighbours are made-up sample data.
export const PRESETS: { label: string; form: FormState }[] = [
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
];

export const DEFAULT_FORM: FormState = PRESETS[0].form;

// "60", " 1,200 " -> number.  "", "abc", "0", "-5" -> null (unknown, never guessed).
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/,/g, "");
  if (t === "") return null;
  const v = Number(t);
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function formToPlot(f: FormState): PlotGeometry {
  const unit = f.lengthUnit;
  const side = (id: string, text: string, direction: Dir) => {
    const length = parseNum(text);
    const adj = f.adjacent[direction].trim();
    return {
      id,
      length,
      unit,
      direction,
      confidence: length === null ? null : 1,
      adjacent: adj === "" ? null : adj,
    };
  };

  const boundaries =
    f.shape === "four"
      ? [side("AB", f.north, "north"), side("BC", f.east, "east"), side("CD", f.south, "south"), side("DA", f.west, "west")]
      : [side("AB", f.south, "south"), side("BC", f.east, "east"), side("CA", f.west, "west")];

  const roads = DIRS.filter((d) => f.roads[d].on && !(f.shape === "three" && d === "north")).map((d) => {
    const width = parseNum(f.roads[d].width);
    return { side: d, width, unit, name: null, confidence: width === null ? null : 1 };
  });

  const area = parseNum(f.area);
  const plotNo = f.plotNumber.trim();
  const surveyNo = f.surveyNumber.trim();

  return {
    plot_id: "DRAFT",
    plot_number: plotNo === "" ? null : plotNo,
    survey_number: surveyNo === "" ? null : surveyNo,
    subdivision_number: null,
    zone: f.zone,
    area: { value: area, unit: f.areaUnit, confidence: area === null ? null : 1 },
    facing: f.facing === "" ? null : f.facing,
    north_direction_deg: 0, // manual entry: north is up
    boundaries,
    angles_deg: null,
    vertices: null,
    geometry_mode: f.shape === "three" ? "exact" : "representative",
    roads,
    source_type: "manual",
    requires_review: [],
    verification_state: "unverified",
    style_version: "v1",
    overall_confidence: null,
  };
}