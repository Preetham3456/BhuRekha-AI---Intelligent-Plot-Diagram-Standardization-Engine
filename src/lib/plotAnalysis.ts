import { buildVertices, hasSelfIntersection, polygonArea } from "./geometry";
import { sqFtToArea } from "./units";
import type { PlotGeometry } from "./schema";

type Direction = NonNullable<PlotGeometry["boundaries"][number]["direction"]>;

export type PlotAnalysis = {
  area: { value: number; unit: PlotGeometry["area"]["unit"]; quality: "exact" | "estimate" } | null;
  frontages: { side: Direction; length: number; unit: "ft" | "m"; roadWidth: number | null; roadUnit: "ft" | "m" }[];
  cornerPlot: boolean | null;
  plotType: string;
};

function roundArea(value: number, unit: PlotGeometry["area"]["unit"]): number {
  const decimals = unit === "acre" ? 3 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Derives area and road-frontage facts only from the geometry and road sides supplied for the plot. */
export function analyzePlot(plot: PlotGeometry): PlotAnalysis {
  const built = buildVertices(plot);
  if (!built.ok) return { area: null, frontages: [], cornerPlot: null, plotType: "Cannot determine from current geometry" };
  const vertices = built.vertices;
  const invalid = hasSelfIntersection(vertices);
  const areaSqFt = invalid ? 0 : polygonArea(vertices);
  const rawArea = sqFtToArea(areaSqFt, plot.area.unit);
  const areaValue = roundArea(rawArea, plot.area.unit);
  const area = areaValue > 0 ? { value: areaValue, unit: plot.area.unit, quality: built.mode === "exact" ? "exact" as const : "estimate" as const } : null;

  const frontages: PlotAnalysis["frontages"] = [];
  const roadEdges = built.edgeDirection.map((direction, i) => {
    if (!direction) return false;
    const road = plot.roads.find((candidate) => candidate.side === direction);
    if (!road) return false;
    const a = vertices[i], b = vertices[(i + 1) % vertices.length];
    const feet = Math.hypot(b.x - a.x, b.y - a.y);
    const boundary = built.edgeBoundary[i];
    const unit = boundary?.unit ?? road.unit;
    const length = unit === "m" ? feet / 3.28084 : feet;
    frontages.push({ side: direction, length: Math.round(length * 100) / 100, unit, roadWidth: road.width, roadUnit: road.unit });
    return true;
  });

  const adjacentRoads = roadEdges.some((isRoad, i) => isRoad && roadEdges[(i + 1) % roadEdges.length]);
  const roadCount = frontages.length;
  const cornerPlot = roadCount >= 2 ? adjacentRoads : roadCount === 0 ? null : false;
  const plotType = cornerPlot
    ? `Corner plot · ${roadCount} road frontages`
    : roadCount === 1
      ? "Single road frontage"
      : roadCount > 1
        ? "Multiple road frontages · not adjoining"
        : "Road frontage not specified";

  return { area, frontages, cornerPlot, plotType };
}
