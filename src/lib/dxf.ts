import { buildVertices, toFeet, type Pt } from "./geometry";
import { areaLabel, fmtLength, n } from "./format";
import { analyzePlot } from "./plotAnalysis";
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

function solid(layerName: string, points: [Pt, Pt, Pt, Pt], color?: number): string {
  return [pair(0, "SOLID"), pair(100, "AcDbEntity"), pair(8, layerName), ...(color ? [pair(62, color)] : []), pair(100, "AcDbTrace"),
    pair(10, n(points[0].x)), pair(20, n(points[0].y)), pair(30, 0),
    pair(11, n(points[1].x)), pair(21, n(points[1].y)), pair(31, 0),
    pair(12, n(points[2].x)), pair(22, n(points[2].y)), pair(32, 0),
    pair(13, n(points[3].x)), pair(23, n(points[3].y)), pair(33, 0)].join("\n");
}

function arrowHead(layerName: string, tip: Pt, toward: Pt, size: number): string {
  const dx = toward.x - tip.x, dy = toward.y - tip.y, length = Math.hypot(dx, dy) || 1;
  const ux = dx / length, uy = dy / length, half = size * 0.34;
  const base = { x: tip.x + ux * size, y: tip.y + uy * size };
  const left = { x: base.x - uy * half, y: base.y + ux * half };
  const right = { x: base.x + uy * half, y: base.y - ux * half };
  return solid(layerName, [tip, left, right, right]);
}

function hatchPolygon(layerName: string, polygon: Pt[], spacing: number): string[] {
  const sums = polygon.map((point) => point.x + point.y);
  const first = Math.min(...sums), last = Math.max(...sums), result: string[] = [];
  for (let value = first; value <= last; value += spacing) {
    const intersections: Pt[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length];
      const da = a.x + a.y - value, db = b.x + b.y - value;
      if ((da <= 0 && db > 0) || (da > 0 && db <= 0)) {
        const t = da / (da - db);
        intersections.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    intersections.sort((a, b) => (a.x - a.y) - (b.x - b.y));
    for (let i = 0; i + 1 < intersections.length; i += 2) result.push(line(layerName, intersections[i], intersections[i + 1]));
  }
  return result;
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
    pair(0, "TABLE"), pair(2, "LAYER"), pair(70, 9),
    layer("0", 7), layer("PLOT_BOUNDARY", 7, "CONTINUOUS", 35), layer("DIMENSIONS", 7, "CONTINUOUS", 18),
    layer("ROADS", 8, "CONTINUOUS", 18), layer("ROAD_HATCH", 7, "CONTINUOUS", 20), layer("ANNOTATION", 7), layer("CORNERS", 1), layer("NORTH_ARROW", 5, "CONTINUOUS", 25), layer("SHEET_BORDER", 7, "CONTINUOUS", 25),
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
  const analysis = analyzePlot(plot);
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
    entities.push(arrowHead("DIMENSIONS", dimA, dimB, labelH * 0.85), arrowHead("DIMENSIONS", dimB, dimA, labelH * 0.85));
    const labelPoint = { x: midpoint.x + normal.x * (dimOffset + labelH * 0.8), y: midpoint.y + normal.y * (dimOffset + labelH * 0.8) };
    const dimension = boundary.length == null
      ? `${geometricLength.toFixed(2)} FT`
      : fmtLength(boundary.length, boundary.unit).replaceAll('"', " IN").replace("'-", " FT ");
    entities.push(text("DIMENSIONS", dimension, labelPoint, labelH, readableAngle((theta * 180) / Math.PI), "center"));
  }

  const roadPads = { north: 0, south: 0, east: 0, west: 0 };
  for (let i = 0; i < count; i++) {
    const direction = built.edgeDirection[i];
    const road = direction ? plot.roads.find((item) => item.side === direction) : undefined;
    if (!road) continue;
    if (direction && road.width !== null) roadPads[direction] = Math.max(roadPads[direction], toFeet(road.width, road.unit));
    const a = points[i], b = points[(i + 1) % count];
    const normal = outwardNormal(a, b, ccw);
    const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (road.width !== null) {
      const width = toFeet(road.width, road.unit);
      const band = [a, b, { x: b.x + normal.x * width, y: b.y + normal.y * width }, { x: a.x + normal.x * width, y: a.y + normal.y * width }];
      entities.push(polyline("ROADS", band));
      entities.push(...hatchPolygon("ROAD_HATCH", band, Math.max(labelH * 1.15, span / 32)));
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

  const panelX = maxX + Math.max(dimOffset * 2.2, roadPads.east + dimOffset * 1.3);
  const panelW = span * 1.45;
  const panelTop = maxY + dimOffset * 1.3;
  const headerH = labelH * 4.1;
  const rowH = labelH * 1.55;
  const areaLine = plot.area.calculated && analysis.area
    ? `${analysis.area.quality === "exact" ? "CALCULATED " : "ESTIMATED "}${areaLabel(plot.area)}`
    : plot.area.value !== null
      ? areaLabel(plot.area)
    : analysis.area
      ? `${analysis.area.quality === "exact" ? "CALCULATED " : "ESTIMATED "}${analysis.area.value} ${String(analysis.area.unit).replace("sq_", "SQ ").toUpperCase()}`
      : "AREA NOT AVAILABLE";
  const areaValueLabel = plot.area.value !== null
    ? areaLabel(plot.area)
    : analysis.area
      ? `${analysis.area.value} ${String(analysis.area.unit).replace("sq_", "SQ ").toUpperCase()}`
      : "AREA NOT AVAILABLE";
  const areaPrefix = plot.area.calculated || plot.area.value === null
    ? analysis.area?.quality === "exact" ? "CALC." : analysis.area ? "EST." : ""
    : "";
  const interiorAreaLabel = [areaPrefix, areaValueLabel].filter(Boolean).join(" ");
  let centroidX = 0, centroidY = 0;
  for (let i = 0; i < count; i++) {
    const a = points[i], b = points[(i + 1) % count];
    const cross = a.x * b.y - b.x * a.y;
    centroidX += (a.x + b.x) * cross;
    centroidY += (a.y + b.y) * cross;
  }
  const centroid = Math.abs(twiceArea) > 1e-9
    ? { x: centroidX / (3 * twiceArea), y: centroidY / (3 * twiceArea) }
    : { x: points.reduce((sum, point) => sum + point.x, 0) / count, y: points.reduce((sum, point) => sum + point.y, 0) / count };
  entities.push(text("ANNOTATION", plot.plot_number ? `PLOT ${plot.plot_number}` : "LAND PARCEL", { x: centroid.x, y: centroid.y + labelH * 1.2 }, labelH * 0.74, 0, "center"));
  entities.push(text("ANNOTATION", interiorAreaLabel, centroid, labelH * 0.98, 0, "center"));
  entities.push(text("ANNOTATION", plot.zone.replaceAll("_", " ").toUpperCase(), { x: centroid.x, y: centroid.y - labelH * 1.2 }, labelH * 0.62, 0, "center"));
  const geometryAreaLine = analysis.area ? `${analysis.area.value} ${String(analysis.area.unit).replace("sq_", "SQ ").toUpperCase()} (${analysis.area.quality.toUpperCase()})` : null;
  const geometryAreaDiffers = plot.area.value !== null && analysis.area !== null
    && Math.abs(plot.area.value - analysis.area.value) / Math.max(analysis.area.value, 0.000001) > 0.01;
  const frontageLines = analysis.frontages.map((frontage) => `${frontage.side.toUpperCase()} FRONTAGE: ${fmtLength(frontage.length, frontage.unit)}${frontage.roadWidth === null ? "" : ` | ROAD ${fmtLength(frontage.roadWidth, frontage.roadUnit)}`}`);
  const edgeLengths = points.map((a, i) => Math.hypot(points[(i + 1) % count].x - a.x, points[(i + 1) % count].y - a.y));
  const perimeter = edgeLengths.reduce((total, length) => total + length, 0);
  const detailRows = [
    `PLOT: ${plot.plot_number ?? "UNNUMBERED"}`,
    `SURVEY: ${plot.survey_number ?? "NOT PROVIDED"}`,
    `LAND USE: ${plot.zone.replaceAll("_", " ").toUpperCase()}`,
    `AREA: ${areaLine}`,
    ...(geometryAreaDiffers && !plot.area.calculated && geometryAreaLine ? [`GEOMETRY CHECK: ${geometryAreaLine}`] : []),
    `PERIMETER: ${perimeter.toFixed(2)} FT`,
    `PLOT TYPE: ${analysis.plotType.toUpperCase()}`,
    ...frontageLines,
    `GEOMETRY: ${built.mode === "exact" ? "EXACT FROM DIMENSIONS" : "REPRESENTATIVE - NOT TO SCALE"}`,
    "COORDINATES: LOCAL ORIGIN - NOT GEOREFERENCED",
    "STATUS: NOT A SURVEY OR CONSTRUCTION DRAWING",
  ];
  const scheduleH = labelH * (3.2 + count * 1.1);
  const panelH = headerH + detailRows.length * rowH + scheduleH + labelH * 5;
  const panelBottom = panelTop - panelH;
  const frameMinX = minX - dimOffset * 2.5 - roadPads.west;
  const frameMaxX = panelX + panelW + labelH;
  const frameMinY = Math.min(minY - dimOffset * 2.5 - roadPads.south, panelBottom - labelH);
  const frameMaxY = Math.max(panelTop + dimOffset * 1.1, maxY + roadPads.north + dimOffset);
  const sheet = [
    { x: frameMinX, y: frameMinY }, { x: frameMaxX, y: frameMinY },
    { x: frameMaxX, y: frameMaxY }, { x: frameMinX, y: frameMaxY },
  ];
  const inset = [
    { x: frameMinX + labelH * 0.3, y: frameMinY + labelH * 0.3 }, { x: frameMaxX - labelH * 0.3, y: frameMinY + labelH * 0.3 },
    { x: frameMaxX - labelH * 0.3, y: frameMaxY - labelH * 0.3 }, { x: frameMinX + labelH * 0.3, y: frameMaxY - labelH * 0.3 },
  ];
  entities.push(polyline("SHEET_BORDER", sheet), polyline("SHEET_BORDER", inset));

  // A clear title block and tabulated local corner coordinates make the DXF useful as a working CAD sheet.
  const panel = [
    { x: panelX, y: panelBottom }, { x: panelX + panelW, y: panelBottom },
    { x: panelX + panelW, y: panelTop }, { x: panelX, y: panelTop },
  ];
  entities.push(polyline("SHEET_BORDER", panel));
  entities.push(line("SHEET_BORDER", { x: panelX, y: panelTop - headerH }, { x: panelX + panelW, y: panelTop - headerH }));
  const titleY = panelTop - labelH * 1.65;
  entities.push(text("ANNOTATION", "BHUREKHA AI  |  LAND PARCEL PLAN", { x: panelX + labelH * 0.8, y: titleY }, labelH * 1.15));
  entities.push(text("ANNOTATION", "BOUNDARY, AREA & ROAD FRONTAGE PLAN", { x: panelX + labelH * 0.8, y: panelTop - labelH * 3.1 }, labelH * 0.72));

  let rowY = panelTop - headerH - labelH * 1.05;
  detailRows.forEach((row) => {
    entities.push(text("ANNOTATION", row, { x: panelX + labelH * 0.8, y: rowY }, labelH * 0.7));
    entities.push(line("SHEET_BORDER", { x: panelX + labelH * 0.65, y: rowY - labelH * 0.38 }, { x: panelX + panelW - labelH * 0.65, y: rowY - labelH * 0.38 }));
    rowY -= rowH;
  });

  rowY -= labelH * 0.15;
  entities.push(text("ANNOTATION", "LOCAL CORNER COORDINATE SCHEDULE (FT)", { x: panelX + labelH * 0.8, y: rowY }, labelH * 0.75));
  rowY -= labelH * 1.05;
  const xColumn = panelX + labelH * 5.5, yColumn = panelX + labelH * 11.5;
  entities.push(text("ANNOTATION", "PT", { x: panelX + labelH * 0.8, y: rowY }, labelH * 0.62));
  entities.push(text("ANNOTATION", "EASTING X", { x: xColumn, y: rowY }, labelH * 0.62));
  entities.push(text("ANNOTATION", "NORTHING Y", { x: yColumn, y: rowY }, labelH * 0.62));
  rowY -= labelH * 0.9;
  points.forEach((point, i) => {
    entities.push(text("ANNOTATION", String.fromCharCode(65 + (i % 26)), { x: panelX + labelH * 0.8, y: rowY }, labelH * 0.62));
    entities.push(text("ANNOTATION", point.x.toFixed(2), { x: xColumn, y: rowY }, labelH * 0.62));
    entities.push(text("ANNOTATION", point.y.toFixed(2), { x: yColumn, y: rowY }, labelH * 0.62));
    rowY -= labelH * 0.86;
  });

  const barX = panelX + labelH * 0.9, barY = panelBottom + labelH * 2.0;
  const barLength = Math.max(span * 0.25, 1), halfBar = barLength / 2, barH = labelH * 0.38;
  entities.push(solid("SHEET_BORDER", [{ x: barX, y: barY }, { x: barX + halfBar, y: barY }, { x: barX + halfBar, y: barY + barH }, { x: barX, y: barY + barH }], 7));
  entities.push(solid("SHEET_BORDER", [{ x: barX + halfBar, y: barY }, { x: barX + barLength, y: barY }, { x: barX + barLength, y: barY + barH }, { x: barX + halfBar, y: barY + barH }], 8));
  entities.push(line("SHEET_BORDER", { x: barX, y: barY }, { x: barX + barLength, y: barY }));
  entities.push(line("SHEET_BORDER", { x: barX, y: barY }, { x: barX, y: barY + barH * 1.5 }));
  entities.push(line("SHEET_BORDER", { x: barX + halfBar, y: barY }, { x: barX + halfBar, y: barY + barH * 1.5 }));
  entities.push(line("SHEET_BORDER", { x: barX + barLength, y: barY }, { x: barX + barLength, y: barY + barH * 1.5 }));
  entities.push(text("ANNOTATION", `MODEL SPACE SCALE BAR  |  0               ${n(halfBar)}               ${n(barLength)} FT`, { x: barX, y: barY + labelH * 1.2 }, labelH * 0.62));

  const northBase = { x: panelX + panelW - labelH * 2, y: panelTop - headerH * 0.72 };
  const northLength = labelH * 3.8;
  const rotation = ((plot.north_direction_deg ?? 0) * Math.PI) / 180;
  const northVector = { x: Math.sin(rotation), y: Math.cos(rotation) };
  const northTip = { x: northBase.x + northVector.x * northLength, y: northBase.y + northVector.y * northLength };
  entities.push(line("NORTH_ARROW", northBase, northTip));
  const side = { x: -northVector.y * labelH * 0.48, y: northVector.x * labelH * 0.48 };
  entities.push(solid("NORTH_ARROW", [northTip, { x: northBase.x + northVector.x * (northLength * 0.58) + side.x, y: northBase.y + northVector.y * (northLength * 0.58) + side.y }, { x: northBase.x + northVector.x * (northLength * 0.58) - side.x, y: northBase.y + northVector.y * (northLength * 0.58) - side.y }, { x: northBase.x + northVector.x * (northLength * 0.58) - side.x, y: northBase.y + northVector.y * (northLength * 0.58) - side.y }], 5));
  entities.push(text("NORTH_ARROW", "N", { x: northTip.x, y: northTip.y + labelH * 0.65 }, labelH, 0, "center"));

  const dxf = [
    sectionHeader(frameMinX, frameMinY, frameMaxX, frameMaxY),
    tables(), pair(0, "SECTION"), pair(2, "ENTITIES"), entities.join("\n"), pair(0, "ENDSEC"), pair(0, "EOF"), "",
  ].join("\n");
  return { content: dxf, geometry: built.mode };
}
