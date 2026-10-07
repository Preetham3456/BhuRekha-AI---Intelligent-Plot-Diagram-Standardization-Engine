import { styleV1 as S } from "../../design/styleV1";
import type { PlotGeometry } from "../schema";
import { buildVertices, toFeet, type BuildResult } from "../geometry";
import { n, fmtLength, fmtFtIn, areaLabel, areaConversionLines, escapeXml } from "../format";

export type RenderMode = "thumbnail" | "detailed";
type P = { x: number; y: number };
type Dir = "north" | "south" | "east" | "west";
type Row = { label: string; lines: { t: string; muted?: boolean }[]; swatch?: string };

const add = (a: P, b: P, k = 1): P => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const pt = (p: P) => `${n(p.x)},${n(p.y)}`;

// choose dark or white text depending on background brightness
function textOn(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? S.ink : "#FFFFFF";
}

// keep text upright when a side runs right-to-left
function readableAngle(p1: P, p2: P): number {
  let a = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
  if (a > 90) a -= 180;
  if (a < -90) a += 180;
  return a;
}

// width of the shape along a horizontal line at height y (used to keep text inside the plot)
function chordWidth(pts: P[], y: number, fallback: number): number {
  const xs: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
      xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
  }
  return xs.length >= 2 ? Math.max(...xs) - Math.min(...xs) : fallback;
}

// shrink a font size so that the text fits in maxW (rough estimate of text width)
function fitSize(label: string, base: number, maxW: number): number {
  const est = label.length * base * 0.62;
  return est > maxW ? Math.max(12, Math.floor((base * maxW) / est)) : base;
}

function text(
  x: number, y: number, s: string, size: number,
  opts: { weight?: number; fill?: string; anchor?: string; rotate?: number; italic?: boolean } = {}
): string {
  const { weight = 400, fill = S.ink, anchor = "middle", rotate = 0, italic = false } = opts;
  const tf = rotate ? ` transform="rotate(${n(rotate)} ${n(x)} ${n(y)})"` : "";
  const st = italic ? ` font-style="italic"` : "";
  return `<text x="${n(x)}" y="${n(y)}" dy="0.35em" font-family="${S.font.family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${st}${tf}>${escapeXml(s)}</text>`;
}

function errorSvg(w: number, h: number, reason: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">` +
    `<rect width="${w}" height="${h}" fill="${S.bg}"/>` +
    text(w / 2, h / 2 - 14, "CANNOT DRAW THIS PLOT YET", 22, { weight: 700 }) +
    text(w / 2, h / 2 + 18, reason, 14, { fill: S.mutedInk }) +
    `</svg>`;
}

// Thumbnail shows only the IMPORTANT dimensions: every road side, plus one depth side
// (when there are fewer than two road sides). Detailed shows all of them.
function keyEdges(
  g: Extract<BuildResult, { ok: true }>, plot: PlotGeometry, hasRoad: (d: Dir | null) => boolean
): Set<number> {
  const count = g.vertices.length;
  const len = (i: number) => {
    const b = g.edgeBoundary[i];
    return b && b.length !== null ? toFeet(b.length, b.unit) : 0;
  };
  const roadEdges = [...Array(count).keys()].filter((i) => hasRoad(g.edgeDirection[i]));
  const set = new Set<number>(roadEdges);
  if (roadEdges.length >= 2) return set;

  let ref: number;
  if (roadEdges.length === 1) {
    ref = roadEdges[0];
  } else {
    const byFacing = plot.facing ? g.edgeDirection.findIndex((d) => d === plot.facing) : -1;
    ref = byFacing >= 0 ? byFacing : [...Array(count).keys()].reduce((a, b) => (len(b) > len(a) ? b : a), 0);
    set.add(ref);
  }
  const candidates = [(ref + 1) % count, (ref + count - 1) % count].filter((i) => !set.has(i));
  if (candidates.length) set.add(candidates.reduce((a, b) => (len(b) > len(a) ? b : a)));
  return set;
}

export type Frame = { scale: number; ox: number; oy: number; minX: number; maxY: number };
export type Layout =
  | { ok: true; w: number; h: number; frame: Frame; points: P[]; g: Extract<BuildResult, { ok: true }> }
  | { ok: false; w: number; h: number; reason: string };

// Works out where every corner lands on the canvas.
// Pass `frame` to keep the drawing still while a corner is being dragged
// (otherwise the plot re-centres and re-scales after every small move).
export function layoutPlot(plot: PlotGeometry, mode: RenderMode, frame?: Frame): Layout {
  const { w, h } = S.canvas[mode];
  const L = S.layout[mode];
  const D = S.dim[mode];
  const R = S.road[mode];

  const g = buildVertices(plot);
  if (!g.ok) return { ok: false, w, h, reason: g.reason };

  const computeFrame = (): Frame => {
    const roadFor = (d: Dir) => plot.roads.find((r) => r.side === d) ?? null;
    const xs = g.vertices.map((v) => v.x);
    const ys = g.vertices.map((v) => v.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const bw = Math.max(maxX - minX, 1e-6);
    const bh = Math.max(maxY - minY, 1e-6);

    // space reserved on each side (labels, roads, side panel)
    const roadPad = R.gap + R.thickness + 10;
    const padFor = (d: Dir) => (roadFor(d) ? roadPad : D.pad);
    const sidePanel = L.panelW > 0 ? L.panelW + L.panelGap : 0;
    const availW = w - 2 * L.marginX - sidePanel - padFor("west") - padFor("east");
    const availH = h - L.headerH - L.footerH - padFor("north") - padFor("south");
    const scale = Math.min(availW / bw, availH / bh);
    return {
      scale,
      ox: L.marginX + padFor("west") + (availW - bw * scale) / 2,
      oy: L.headerH + padFor("north") + (availH - bh * scale) / 2,
      minX,
      maxY,
    };
  };

  const fr: Frame = frame ?? computeFrame();
  const points: P[] = g.vertices.map((v) => ({
    x: fr.ox + (v.x - fr.minX) * fr.scale,
    y: fr.oy + (fr.maxY - v.y) * fr.scale,
  }));
  return { ok: true, w, h, frame: fr, points, g };
}

// Inverse of the drawing transform: canvas position -> feet (y up).
export function screenToFeet(frame: Frame, vx: number, vy: number): P {
  return {
    x: frame.minX + (vx - frame.ox) / frame.scale,
    y: frame.maxY - (vy - frame.oy) / frame.scale,
  };
}

export function renderPlot(plot: PlotGeometry, opts: { mode: RenderMode; frame?: Frame }): string {
  const mode = opts.mode;
  const detailed = mode === "detailed";
  const { w, h } = S.canvas[mode];
  const L = S.layout[mode];
  const F = S.fontSize[mode];
  const D = S.dim[mode];
  const R = S.road[mode];

  const lay = layoutPlot(plot, mode, opts.frame);
  if (!lay.ok) return errorSvg(w, h, lay.reason);
  const g = lay.g;
  const P0 = lay.points;
  const count = P0.length;
  const plotWidthPx = Math.max(...P0.map((p) => p.x)) - Math.min(...P0.map((p) => p.x));

  const zone = S.zones[plot.zone];
  const roadFor = (d: Dir | null) => (d ? plot.roads.find((r) => r.side === d) ?? null : null);
  const keySet = detailed ? null : keyEdges(g, plot, (d) => roadFor(d) !== null);

  let signed = 0;
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    signed += P0[i].x * P0[j].y - P0[j].x * P0[i].y;
  }
  const clockwise = signed > 0;

  const outward = (a: P, b: P): P => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    return clockwise ? { x: dy / len, y: -dx / len } : { x: -dy / len, y: dx / len };
  };

  const parts: string[] = [];
  parts.push(`<rect width="${w}" height="${h}" fill="${S.bg}"/>`);

  // ---- 4. roads (drawn first, behind the plot) ----
  for (let i = 0; i < count; i++) {
    const road = roadFor(g.edgeDirection[i]);
    if (!road) continue;
    const a = P0[i], b = P0[(i + 1) % count];
    const nr = outward(a, b);
    const near = R.gap, far = R.gap + R.thickness;
    const quad = [add(a, nr, near), add(b, nr, near), add(b, nr, far), add(a, nr, far)];
    parts.push(`<polygon points="${quad.map(pt).join(" ")}" fill="${S.road.fill}" stroke="${S.road.edge}" stroke-width="1"/>`);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const c = add(mid, nr, near + R.thickness / 2);
    const unit = road.unit === "ft" ? "FT" : "M";
    const label = road.width === null ? "ROAD" : `${n(road.width)} ${unit} ROAD`;
    parts.push(text(c.x, c.y, label, F.road, { weight: 600, fill: S.road.text, rotate: readableAngle(a, b) }));
  }

  // ---- 5. plot polygon ----
  parts.push(`<polygon points="${P0.map(pt).join(" ")}" fill="${zone.hex}" fill-opacity="${S.fillOpacity}" stroke="${zone.hex}" stroke-width="${S.line.boundary}" stroke-linejoin="round"/>`);

  // ---- 6. dimensions ----
  for (let i = 0; i < count; i++) {
    if (keySet && !keySet.has(i)) continue;
    const bd = g.edgeBoundary[i];
    if (!bd || bd.length === null) continue; // never show unknown dimensions
    const a = P0[i], b = P0[(i + 1) % count];
    const nr = outward(a, b);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };

    if (D.line) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      const a2 = add(a, nr, D.offset), b2 = add(b, nr, D.offset);
      const ea = add(a, nr, D.offset + D.extension), eb = add(b, nr, D.offset + D.extension);
      const tick = (p: P) => {
        const d = { x: u.x + nr.x, y: u.y + nr.y };
        const s = add(p, d, -4), e = add(p, d, 4);
        return `<line x1="${n(s.x)}" y1="${n(s.y)}" x2="${n(e.x)}" y2="${n(e.y)}" stroke="${S.ink}" stroke-width="1.4"/>`;
      };
      parts.push(`<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(ea.x)}" y2="${n(ea.y)}" stroke="${S.mutedInk}" stroke-width="${S.line.extension}"/>`);
      parts.push(`<line x1="${n(b.x)}" y1="${n(b.y)}" x2="${n(eb.x)}" y2="${n(eb.y)}" stroke="${S.mutedInk}" stroke-width="${S.line.extension}"/>`);
      parts.push(`<line x1="${n(a2.x)}" y1="${n(a2.y)}" x2="${n(b2.x)}" y2="${n(b2.y)}" stroke="${S.mutedInk}" stroke-width="${S.line.dimension}"/>`);
      parts.push(tick(a2), tick(b2));
    }
    const t = add(mid, nr, D.offset + D.labelOffset);
    parts.push(text(t.x, t.y, fmtLength(bd.length, bd.unit), F.dim, { weight: 600, rotate: readableAngle(a, b) }));
  }

  // ---- 7. area and plot number inside the plot ----
  const cx = P0.reduce((s, p) => s + p.x, 0) / count;
  const cy = P0.reduce((s, p) => s + p.y, 0) / count;
  const showPlotNo = detailed && !!plot.plot_number;
  const areaText = areaLabel(plot.area);
  const areaSize = fitSize(areaText, F.area, chordWidth(P0, cy, plotWidthPx) * 0.86);
  parts.push(text(cx, cy - (showPlotNo ? 10 : 0), areaText, areaSize, { weight: 800 }));
  if (showPlotNo) {
    parts.push(text(cx, cy + areaSize / 2 + 6, `PLOT ${plot.plot_number}`, F.plotNo, { weight: 600, fill: S.mutedInk }));
  }

  // ---- 8. detailed only: neighbours, corner letters, details panel ----
  if (detailed) {
    for (let i = 0; i < count; i++) {
      const bd = g.edgeBoundary[i];
      if (!bd || !bd.adjacent || roadFor(g.edgeDirection[i])) continue;
      const a = P0[i], b = P0[(i + 1) % count];
      const nr = outward(a, b);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const t = add(mid, nr, D.offset + D.labelOffset + F.dim + 8);
      parts.push(text(t.x, t.y, bd.adjacent, F.adj, { fill: S.mutedInk, italic: true, rotate: readableAngle(a, b) }));
    }

    // corner letters A, B, C ... placed just outside each corner
    for (let i = 0; i < count; i++) {
      const prev = P0[(i + count - 1) % count], cur = P0[i], next = P0[(i + 1) % count];
      const n1 = outward(prev, cur), n2 = outward(cur, next);
      const sum = { x: n1.x + n2.x, y: n1.y + n2.y };
      const sl = Math.hypot(sum.x, sum.y);
      const dir = sl > 1e-6 ? { x: sum.x / sl, y: sum.y / sl } : n2;
      const c = add(cur, dir, 26);
      parts.push(`<circle cx="${n(c.x)}" cy="${n(c.y)}" r="10" fill="#FFFFFF" stroke="${S.ink}" stroke-width="1"/>`);
      parts.push(text(c.x, c.y, String.fromCharCode(65 + (i % 26)), F.corner, { weight: 700 }));
    }

    // details panel on the right
    const px = w - L.marginX - L.panelW, py = L.headerH, ph = h - L.headerH - L.footerH;
    const rows: Row[] = [];
    if (plot.plot_number) rows.push({ label: "PLOT NUMBER", lines: [{ t: plot.plot_number }] });
    if (plot.survey_number) rows.push({ label: "SURVEY NUMBER", lines: [{ t: plot.survey_number }] });
    rows.push({ label: "ZONE", lines: [{ t: plot.zone === "unverified" ? "UNVERIFIED" : zone.name }], swatch: zone.hex });
    if (plot.facing) rows.push({ label: "FACING", lines: [{ t: plot.facing.toUpperCase() }] });
    rows.push({
      label: "AREA",
      lines: [{ t: areaLabel(plot.area) }, ...areaConversionLines(plot.area).map((t) => ({ t, muted: true }))],
    });
    const lengths = g.edgeBoundary.map((b) => (b && b.length !== null ? toFeet(b.length, b.unit) : null));
    if (lengths.every((x) => x !== null)) {
      const total = (lengths as number[]).reduce((s, x) => s + x, 0);
      const unit = g.edgeBoundary[0]?.unit ?? "ft";
      rows.push({ label: "PERIMETER", lines: [{ t: unit === "ft" ? fmtFtIn(total) : `${(total / 3.28084).toFixed(2)} m` }] });
    }
    // Road frontage = the length of each side that touches a road, exactly as given.
    const frontage: Row["lines"] = [];
    for (let i = 0; i < count; i++) {
      const road = roadFor(g.edgeDirection[i]);
      const bd = g.edgeBoundary[i];
      if (!road || !bd || bd.length === null) continue;
      frontage.push({ t: `${road.side.toUpperCase()}: ${fmtLength(bd.length, bd.unit)}` });
      frontage.push({ t: road.width === null ? "road width not given" : `${n(road.width)} ${road.unit} road`, muted: true });
    }
    if (frontage.length > 0) rows.push({ label: "ROAD FRONTAGE", lines: frontage });
    rows.push({
      label: "GEOMETRY",
      lines: g.mode === "exact"
        ? [{ t: "Exact" }]
        : [{ t: "Representative" }, { t: "sketch - not survey scale", muted: true }],
    });
    const status = { verified: "Verified", needs_review: "Needs review", unverified: "Not verified" }[plot.verification_state];
    rows.push({ label: "DATA STATUS", lines: [{ t: status }] });

    parts.push(`<rect x="${px}" y="${py}" width="${L.panelW}" height="${ph}" rx="10" fill="${S.panel.fill}" stroke="${S.panel.stroke}"/>`);
    parts.push(text(px + 16, py + 24, "PLOT DETAILS", 13, { weight: 800, anchor: "start" }));
    let y = py + 54;
    for (const r of rows) {
      parts.push(text(px + 16, y, r.label, F.panelLabel, { weight: 700, fill: S.mutedInk, anchor: "start" }));
      let ly = y + 20;
      r.lines.forEach((ln, k) => {
        const x = px + 16 + (r.swatch && k === 0 ? 22 : 0);
        if (r.swatch && k === 0) {
          parts.push(`<rect x="${px + 16}" y="${n(ly - 8)}" width="16" height="16" rx="3" fill="${r.swatch}"/>`);
        }
        parts.push(text(x, ly, ln.t, ln.muted ? 15 : F.panelValue, { weight: ln.muted ? 400 : 700, fill: ln.muted ? S.mutedInk : S.ink, anchor: "start" }));
        ly += 22;
      });
      y = ly + 8;
    }
  }

  // ---- 9. header: zone badge (left), north arrow (right) ----
  const badgeH = F.badge + 16;
  const badgeW = zone.name.length * (F.badge * 0.68) + 28;
  const by = 16;
  parts.push(`<rect x="${L.marginX}" y="${by}" width="${n(badgeW)}" height="${badgeH}" rx="${n(badgeH / 2)}" fill="${zone.hex}"/>`);
  parts.push(text(L.marginX + badgeW / 2, by + badgeH / 2, zone.name, F.badge, { weight: 700, fill: textOn(zone.hex) }));

  const ax = w - L.marginX - 14;
  const ay = 12;
  const s = detailed ? 1.25 : 1;
  const northDeg = plot.north_direction_deg ?? 0;
  const spin = northDeg % 360 === 0 ? "" : ` transform="rotate(${n(northDeg)} 0 26)"`;
  parts.push(
    `<g transform="translate(${n(ax)} ${n(ay)}) scale(${s})"><g${spin}>` +
    `<text x="0" y="0" dy="0.35em" font-family="${S.font.family}" font-size="14" font-weight="700" fill="${S.ink}" text-anchor="middle">N</text>` +
    `<polygon points="0,12 -8,32 0,27 8,32" fill="${S.ink}"/>` +
    `<line x1="0" y1="27" x2="0" y2="46" stroke="${S.ink}" stroke-width="2"/>` +
    `</g></g>`
  );

  // ---- 10. footer: facing (left); thumbnail also keeps a short honesty note (right) ----
  const fy = h - L.footerH / 2 + 4;
  if (plot.facing) {
    parts.push(text(L.marginX, fy, `${plot.facing.toUpperCase()} FACING`, F.footer, { weight: 700, anchor: "start" }));
  }
  if (!detailed && g.mode === "representative") {
    parts.push(text(w - L.marginX, fy, "Representative sketch", F.caption, { fill: S.mutedInk, anchor: "end", italic: true }));
  }

  const title = escapeXml(`Plot ${plot.plot_number ?? ""} ${zone.name}`.trim());
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}"><title>${title}</title>${parts.join("")}</svg>`;
}
