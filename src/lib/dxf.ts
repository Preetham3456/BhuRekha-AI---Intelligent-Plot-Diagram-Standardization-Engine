import { buildVertices, toFeet, type Pt } from "./geometry";
import { areaLabel, fmtLength, n } from "./format";
import type { PlotGeometry } from "./schema";

type Pair = [number, string | number];
const pair = (code: number, value: string | number): string => `${code}\n${value}`;
const p3 = (x: number, y: number): Pair[] => [[10, n(x)], [20, n(y)], [30, 0]];
const clean = (value: string) => value.replace(/[^\x20-\x7E]/g, " ").replace(/[<>]/g, " ").trim();

function line(layer: string, a: Pt, b: Pt, ltype?: string): string {
  return [pair(0, "LINE"), pair(100, "AcDbEntity"), pair(8, layer), ...(ltype ? [pair(6, ltype)] : []), pair(100, "AcDbLine"), ...p3(a.x, a.y), ...p3(b.x, b.y)].join("\n");
}

function polyline(layer: string, points: Pt[], closed = true): string {
  return [
    pair(0, "LWPOLYLINE"), pair(100, "AcDbEntity"), pair(8, layer), pair(100, "AcDbPolyline"),
    pair(90, points.length), pair(70, closed ? 1 : 0),
    ...points.flatMap((p) => [pair(10, n(p.x)), pair(20, n(p.y))]),
  ].join("\n");
}

function text(layer: string, value: string, at: Pt, height: number, angle = 0, align: "left" | "center" = "left"): string {
  const safe = clean(value);
  const base: Pair[] = [
    [0, "TEXT"], [100, "AcDbEntity"], [8, layer], [100, "AcDbText"],
    [10, n(at.x)], [20, n(at.y)], [30, 0], [40, n(height)], [1, safe], [50, n(angle)],
    [7, "STANDARD"], [72, align === "center" ? 1 : 0],
  ];
  if (align === "center") base.push([11, n(at.x)], [21, n(at.y)], [31, 0], [73, 2]);
  return base.map(([code, value]) => pair(code, value)).join("\n");
}

function circle(layer: string, center: Pt, radius: number): string {
  return [pair(0, "CIRCLE"), pair(100, "AcDbEntity"), pair(8, layer), pair(100, "AcDbCircle"), ...p3(center.x, center.y), pair(40, n(radius))].join("\n");
}

function layer(name: string, color: number, ltype = "CONTINUOUS", weight = 18): string {
  return [pair(0, "LAYER"), pair(100, "AcDbSymbolTableRecord"), pair(100, "AcDbLayerTableRecord"), pair(2, name), pair(70, 0), pair(62, color), pair(6, ltype), pair(370, weight)].join("\n");
}

function tables(): string {
  const dashed = [pair(0, "LTYPE"), pair(100, "AcDbSymbolTableRecord"), pair(100, "AcDbLinetypeTableRecord"), pair(2, "DASHED"), pair(70, 0), pair(3, "Dashed __ __"), pair(72, 65), pair(73, 2), pair(40, 0.75), pair(49, 0.5), pair(74, 0), pair(49, -0.25), pair(74, 0)].join("\n");
  const style = [pair(0, "STYLE"), pair(100, "AcDbSymbolTableRecord"), pair(100, "AcDbTextStyleTableRecord"), pair(2, "STANDARD"), pair(70, 0), pair(40, 0), pair(41, 1), pair(50, 0), pair(71, 0), pair(42, 2.5), pair(3, "txt"), pair(4, "")].join("\n");
  return [
    pair(0, "SECTION"), pair(2, "TABLES"),
    pair(0, "TABLE"), pair(2, "LTYPE"), pair(70, 2),
    [pair(0, "LTYPE"), pair(100, "AcDbSymbolTableRecord"), pair(100, "AcDbLinetypeTableRecord"), pair(2, "CONTINUOUS"), pair(70, 0), pair(3, "Solid line"), pair(72, 65), pair(73, 0), pair(40, 0)].join("\n"),
    dashed, pair(0, "ENDTAB"),
    pair(0, "TABLE"), pair(2, "LAYER"), pair(70, 7),
    layer("0", 7), layer("PLOT_BOUNDARY", 7, "CONTINUOUS", 35), layer("DIMENSIONS", 3, "CONTINUOUS", 18),
    layer("ROADS", 8, "DASHED", 18), layer("ANNOTATION", 7), layer("CORNERS", 1), layer("NORTH_ARROW", 5, "CONTINUOUS", 25),
    pair(0, "ENDTAB"),
    pair(0, "TABLE"), pair(2, "STYLE"), pair(70, 1), style, pair(0, "ENDTAB"),
    pair(0, "ENDSEC"),
  ].join("\n");
}

function sectionHeader(minX: number, minY: number, maxX: number, maxY: number): string {
  return [
    pair(0, "SECTION"), pair(2, "HEADER"), pair(9, "$ACADVER"), pair(1, "AC1015"),
    pair(9, "$INSUNITS"), pair(70, 2), // Feet. One drawing unit represents one foot.
    pair(9, "$MEASUREMENT"), pair(70, 0), pair(9, "$LUNITS"), pair(70, 2), pair(9, "$LUPREC"), pair(70, 2),
    pair(9, "$EXTMIN"), ...p3(minX, minY).map(([c, v]) => pair(c === 10 ? 10 : c === 20 ? 20 : 30, v)),
    pair(9, "$EXTMAX"), ...p3(maxX, maxY).map(([c, v]) => pair(c === 10 ? 10 : c === 20 ? 20 : 30, v)),
    pair(0, "ENDSEC"),
  ].join("\n");
}

function outwardNormal(a: Pt, b: Pt, ccw: boolean): Pt {
  const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy) || 1;
  return ccw ? { x: dy / length, y: -dx / length } : { x: -dy / length, y: dx / length };
}

function readableAngle(a: number): number {
  let angle = a;
  if (angle > 90) angle -= 180;
  if (angle < -90) angle += 180;
  return angle;
}

export type DxfBuild = { content: string; geometry: "exact" | "representative" };

/** Creates a real, editable DXF model-space drawing using feet as drawing units. */
export function buildPlotDxf(plot: PlotGeometry): DxfBuild {
  const built = buildVertices(plot);
  if (!built.ok) throw new Error(built.reason);
  const points = built.vertices;
  const count = points.length;
  let twiceArea = 0;
  for (let i = 0; i < count; i++) twiceArea += points[i].x * points[(i + 1) % count].y - points[(i + 1) % count].x * points[i].y;
  const ccw = twiceArea > 0;
  const minX = Math.min(...points.map((p) => p.x)), maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y)), maxY = Math.max(...points.map((p) => p.y));
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const labelH = span * 0.022;
  const dimOffset = span * 0.09;
  const entities: string[] = [];

  entities.push(polyline("PLOT_BOUNDARY", points));

  for (let i = 0; i < count; i++) {
    const a = points[i], b = points[(i + 1) % count];
    const boundary = built.edgeBoundary[i];
    const normal = outwardNormal(a, b, ccw);
    const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const geometricLength = Math.hypot(b.x - a.x, b.y - a.y);
    if (!boundary || (boundary.length === null && built.mode !== "exact")) continue;
    const dimA = { x: a.x + normal.x * dimOffset, y: a.y + normal.y * dimOffset };
    const dimB = { x: b.x + normal.x * dimOffset, y: b.y + normal.y * dimOffset };
    entities.push(line("DIMENSIONS", a, dimA), line("DIMENSIONS", b, dimB), line("DIMENSIONS", dimA, dimB));
    const theta = Math.atan2(b.y - a.y, b.x - a.x);
    const tickAngle = theta + Math.PI / 4;
    const tickHalf = labelH * 0.35;
    for (const point of [dimA, dimB]) {
      const delta = { x: Math.cos(tickAngle) * tickHalf, y: Math.sin(tickAngle) * tickHalf };
      entities.push(line("DIMENSIONS", { x: point.x - delta.x, y: point.y - delta.y }, { x: point.x + delta.x, y: point.y + delta.y }));
    }
    const labelPoint = { x: midpoint.x + normal.x * (dimOffset + labelH * 0.8), y: midpoint.y + normal.y * (dimOffset + labelH * 0.8) };
    const dimension = boundary.length == null
      ? `${geometricLength.toFixed(2)} FT`
      : fmtLength(boundary.length, boundary.unit).replaceAll('"', " IN").replace("'-", " FT ");
    entities.push(text("DIMENSIONS", dimension, labelPoint, labelH, readableAngle((theta * 180) / Math.PI), "center"));
  }

  const maxRoadWidth = Math.max(0, ...plot.roads.map((road) => road.width === null ? 0 : toFeet(road.width, road.unit)));
  for (let i = 0; i < count; i++) {
    const direction = built.edgeDirection[i];
    const road = direction ? plot.roads.find((item) => item.side === direction) : undefined;
    if (!road) continue;
    const a = points[i], b = points[(i + 1) % count];
    const normal = outwardNormal(a, b, ccw);
    const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (road.width !== null) {
      const width = toFeet(road.width, road.unit);
      const band = [a, b, { x: b.x + normal.x * width, y: b.y + normal.y * width }, { x: a.x + normal.x * width, y: a.y + normal.y * width }];
      entities.push(polyline("ROADS", band));
      const half = width / 2;
      entities.push(line("ROADS", { x: a.x + normal.x * half, y: a.y + normal.y * half }, { x: b.x + normal.x * half, y: b.y + normal.y * half }, "DASHED"));
    }
    const roadLabel = road.width === null ? `${road.side.toUpperCase()} ROAD - WIDTH NOT PROVIDED` : `${road.side.toUpperCase()} ROAD ${fmtLength(road.width, road.unit)}`;
    const offset = road.width === null ? dimOffset * 1.5 : toFeet(road.width, road.unit) * 0.5;
    const labelPoint = { x: midpoint.x + normal.x * offset, y: midpoint.y + normal.y * offset };
    const theta = Math.atan2(b.y - a.y, b.x - a.x);
    entities.push(text("ROADS", roadLabel, labelPoint, labelH, readableAngle((theta * 180) / Math.PI), "center"));
  }

  for (let i = 0; i < count; i++) {
    const previous = points[(i + count - 1) % count], current = points[i], next = points[(i + 1) % count];
    const n1 = outwardNormal(previous, current, ccw), n2 = outwardNormal(current, next, ccw);
    const sx = n1.x + n2.x, sy = n1.y + n2.y, magnitude = Math.hypot(sx, sy) || 1;
    const radius = labelH * 0.8;
    const center = { x: current.x + (sx / magnitude) * radius * 2.2, y: current.y + (sy / magnitude) * radius * 2.2 };
    entities.push(circle("CORNERS", center, radius));
    entities.push(text("CORNERS", String.fromCharCode(65 + (i % 26)), center, labelH * 0.7, 0, "center"));
  }

  const notesX = maxX + Math.max(dimOffset * 3, maxRoadWidth + dimOffset * 1.5);
  const notesY = maxY;
  const noteLines = [
    "SELLMYPLOT | PLOT PLAN",
    plot.plot_number ? `PLOT: ${plot.plot_number}` : "PLOT: UNNUMBERED",
    plot.survey_number ? `SURVEY: ${plot.survey_number}` : "SURVEY: NOT PROVIDED",
    `AREA: ${areaLabel(plot.area)}`,
    `ZONE: ${plot.zone.replaceAll("_", " ").toUpperCase()}`,
    `GEOMETRY: ${built.mode === "exact" ? "EXACT DIMENSIONS" : "REPRESENTATIVE - NOT TO SCALE"}`,
    "COORDINATES: LOCAL ORIGIN, NOT GEOREFERENCED",
    "UNITS: FEET | 1 DRAWING UNIT = 1 FOOT",
  ];
  noteLines.forEach((note, i) => entities.push(text("ANNOTATION", note, { x: notesX, y: notesY - i * labelH * 1.6 }, labelH * (i === 0 ? 1.2 : 0.82))));

  const northBase = { x: notesX + labelH * 5, y: notesY - labelH * 11 };
  const northLength = labelH * 3.8;
  const rotation = ((plot.north_direction_deg ?? 0) * Math.PI) / 180;
  const northVector = { x: Math.sin(rotation), y: Math.cos(rotation) };
  const northTip = { x: northBase.x + northVector.x * northLength, y: northBase.y + northVector.y * northLength };
  entities.push(line("NORTH_ARROW", northBase, northTip));
  entities.push(text("NORTH_ARROW", "N", { x: northTip.x, y: northTip.y + labelH * 0.65 }, labelH, 0, "center"));

  const dxf = [
    sectionHeader(minX - dimOffset * 2, minY - dimOffset * 2 - maxRoadWidth, notesX + span, maxY + dimOffset * 2),
    tables(), pair(0, "SECTION"), pair(2, "ENTITIES"), entities.join("\n"), pair(0, "ENDSEC"), pair(0, "EOF"), "",
  ].join("\n");
  return { content: dxf, geometry: built.mode };
}
