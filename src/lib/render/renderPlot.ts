import { styleV1 as S } from "../../design/styleV1";
import type { PlotGeometry } from "../schema";
import { buildVertices } from "../geometry";
import { n, fmtLength, areaLabel, escapeXml } from "../format";

export type RenderMode = "thumbnail" | "detailed";
type P = { x: number; y: number };
type Dir = "north" | "south" | "east" | "west";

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

export function renderPlot(plot: PlotGeometry, opts: { mode: RenderMode }): string {
  const mode = opts.mode;
  const { w, h } = S.canvas[mode];
  const L = S.layout[mode];
  const F = S.fontSize[mode];

  const g = buildVertices(plot);
  if (!g.ok) return errorSvg(w, h, g.reason);

  const zone = S.zones[plot.zone];
  const roadFor = (d: Dir | null) => (d ? plot.roads.find((r) => r.side === d) ?? null : null);

  // ---- 1. bounding box in feet ----
  const xs = g.vertices.map((v) => v.x);
  const ys = g.vertices.map((v) => v.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const bw = Math.max(maxX - minX, 1e-6);
  const bh = Math.max(maxY - minY, 1e-6);

  // ---- 2. space reserved on each side (labels, roads) ----
  const roadPad = S.road.gap + S.road.thickness + 10;
  const padFor = (d: Dir) => (roadFor(d) ? roadPad : S.dim.pad);
  const padL = padFor("west"), padR = padFor("east");
  const padT = padFor("north"), padB = padFor("south");

  const availW = w - 2 * L.marginX - padL - padR;
  const availH = h - L.headerH - L.footerH - padT - padB;
  const scale = Math.min(availW / bw, availH / bh);
  const ox = L.marginX + padL + (availW - bw * scale) / 2;
  const oy = L.headerH + padT + (availH - bh * scale) / 2;

  // ---- 3. feet -> screen points (y flipped) ----
  const P0: P[] = g.vertices.map((v) => ({
    x: ox + (v.x - minX) * scale,
    y: oy + (maxY - v.y) * scale,
  }));
  const count = P0.length;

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
    const near = S.road.gap, far = S.road.gap + S.road.thickness;
    const quad = [add(a, nr, near), add(b, nr, near), add(b, nr, far), add(a, nr, far)];
    parts.push(`<polygon points="${quad.map(pt).join(" ")}" fill="${S.road.fill}" stroke="${S.road.edge}" stroke-width="1"/>`);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const c = add(mid, nr, near + S.road.thickness / 2);
    const unit = road.unit === "ft" ? "FT" : "M";
    const label = road.width === null ? "ROAD" : `${n(road.width)} ${unit} ROAD`;
    parts.push(text(c.x, c.y, label, F.road, { weight: 600, fill: S.road.text, rotate: readableAngle(a, b) }));
  }

  // ---- 5. plot polygon ----
  parts.push(`<polygon points="${P0.map(pt).join(" ")}" fill="${zone.hex}" fill-opacity="${S.fillOpacity}" stroke="${zone.hex}" stroke-width="${S.line.boundary}" stroke-linejoin="round"/>`);

  // ---- 6. dimensions on each side ----
  for (let i = 0; i < count; i++) {
    const bd = g.edgeBoundary[i];
    if (!bd || bd.length === null) continue; // never show unknown dimensions
    const a = P0[i], b = P0[(i + 1) % count];
    const nr = outward(a, b);
    const off = S.dim.offset;
    const a2 = add(a, nr, off), b2 = add(b, nr, off);
    const ea = add(a, nr, off + S.dim.extension), eb = add(b, nr, off + S.dim.extension);
    parts.push(`<line x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(ea.x)}" y2="${n(ea.y)}" stroke="${S.mutedInk}" stroke-width="${S.line.extension}"/>`);
    parts.push(`<line x1="${n(b.x)}" y1="${n(b.y)}" x2="${n(eb.x)}" y2="${n(eb.y)}" stroke="${S.mutedInk}" stroke-width="${S.line.extension}"/>`);
    parts.push(`<line x1="${n(a2.x)}" y1="${n(a2.y)}" x2="${n(b2.x)}" y2="${n(b2.y)}" stroke="${S.mutedInk}" stroke-width="${S.line.dimension}"/>`);
    const mid = { x: (a2.x + b2.x) / 2, y: (a2.y + b2.y) / 2 };
    const t = add(mid, nr, S.dim.labelOffset);
    parts.push(text(t.x, t.y, fmtLength(bd.length, bd.unit), F.dim, { weight: 600, rotate: readableAngle(a, b) }));
  }

  // ---- 7. area and plot number inside the plot ----
  const cx = P0.reduce((s, p) => s + p.x, 0) / count;
  const cy = P0.reduce((s, p) => s + p.y, 0) / count;
  parts.push(text(cx, cy - (plot.plot_number ? 10 : 0), areaLabel(plot.area), F.area, { weight: 800 }));
  if (plot.plot_number) {
    parts.push(text(cx, cy + F.area / 2 + 6, `PLOT ${plot.plot_number}`, F.plotNo, { weight: 600, fill: S.mutedInk }));
  }

  // ---- 8. detailed extras: adjacent labels, survey number ----
  if (mode === "detailed") {
    for (let i = 0; i < count; i++) {
      const bd = g.edgeBoundary[i];
      if (!bd || !bd.adjacent || roadFor(g.edgeDirection[i])) continue;
      const a = P0[i], b = P0[(i + 1) % count];
      const nr = outward(a, b);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const t = add(mid, nr, S.dim.offset + S.dim.labelOffset + F.dim + 8);
      parts.push(text(t.x, t.y, bd.adjacent, F.adj, { fill: S.mutedInk, italic: true, rotate: readableAngle(a, b) }));
    }
    const ids = plot.survey_number ? `SURVEY ${plot.survey_number}` : "";
    if (ids) parts.push(text(w / 2, 38, ids, F.footer, { weight: 600, fill: S.mutedInk }));
  }

  // ---- 9. header: zone badge (left), north arrow (right) ----
  const badgeH = F.badge + 16;
  const badgeW = zone.name.length * (F.badge * 0.68) + 28;
  const by = 16;
  parts.push(`<rect x="${L.marginX}" y="${by}" width="${n(badgeW)}" height="${badgeH}" rx="${n(badgeH / 2)}" fill="${zone.hex}"/>`);
  parts.push(text(L.marginX + badgeW / 2, by + badgeH / 2, zone.name, F.badge, { weight: 700, fill: textOn(zone.hex) }));

  const ax = w - L.marginX - 14;
  const ay = 12;
  const s = mode === "detailed" ? 1.25 : 1;
  parts.push(
    `<g transform="translate(${n(ax)} ${n(ay)}) scale(${s})">` +
    `<text x="0" y="0" dy="0.35em" font-family="${S.font.family}" font-size="14" font-weight="700" fill="${S.ink}" text-anchor="middle">N</text>` +
    `<polygon points="0,12 -8,32 0,27 8,32" fill="${S.ink}"/>` +
    `<line x1="0" y1="27" x2="0" y2="46" stroke="${S.ink}" stroke-width="2"/>` +
    `</g>`
  );

  // ---- 10. footer: facing (left), representative caption (right) ----
  const fy = h - L.footerH / 2 + 4;
  if (plot.facing) {
    parts.push(text(L.marginX, fy, `${plot.facing.toUpperCase()} FACING`, F.footer, { weight: 700, anchor: "start" }));
  }
  if (g.mode === "representative") {
    parts.push(text(w - L.marginX, fy, "Representative sketch - not survey scale", F.caption, { fill: S.mutedInk, anchor: "end", italic: true }));
  }

  const title = escapeXml(`Plot ${plot.plot_number ?? ""} ${zone.name}`.trim());
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}"><title>${title}</title>${parts.join("")}</svg>`;
}