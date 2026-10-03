import type { PlotGeometry } from "./schema";

export type Pt = { x: number; y: number };
type Boundary = PlotGeometry["boundaries"][number];
type Dir = "north" | "south" | "east" | "west";

export type BuildResult =
  | {
      ok: true;
      vertices: Pt[];                 // feet, y-up (north = +y)
      mode: "exact" | "representative";
      edgeDirection: (Dir | null)[];  // edge i runs from vertex i to vertex i+1
      edgeBoundary: (Boundary | null)[];
    }
  | { ok: false; reason: string };

export function toFeet(length: number, unit: "ft" | "m"): number {
  return unit === "m" ? length * 3.28084 : length;
}

// Shoelace formula. Returns area in the same units squared as the points.
export function polygonArea(v: Pt[]): number {
  let a = 0;
  for (let i = 0; i < v.length; i++) {
    const j = (i + 1) % v.length;
    a += v[i].x * v[j].y - v[j].x * v[i].y;
  }
  return Math.abs(a) / 2;
}

// Three sides -> triangle. First side is the base on the bottom.
export function solveTriangle(a: number, b: number, c: number):
  { ok: true; vertices: Pt[] } | { ok: false; reason: string } {
  // triangle rule: each side must be shorter than the other two added together
  if (a + b <= c || a + c <= b || b + c <= a) {
    return { ok: false, reason: "These three side lengths cannot form a triangle. Check the dimensions." };
  }
  const x = (a * a + c * c - b * b) / (2 * a);
  const y = Math.sqrt(Math.max(c * c - x * x, 0));
  return { ok: true, vertices: [{ x: 0, y: 0 }, { x: a, y: 0 }, { x, y }] };
}

function ccw(a: Pt, b: Pt, c: Pt): boolean {
  return (c.y - a.y) * (b.x - a.x) > (b.y - a.y) * (c.x - a.x);
}
function segmentsCross(p1: Pt, p2: Pt, p3: Pt, p4: Pt): boolean {
  return ccw(p1, p3, p4) !== ccw(p2, p3, p4) && ccw(p1, p2, p3) !== ccw(p1, p2, p4);
}

// True if any two sides of the shape cross each other (a "bow-tie").
export function hasSelfIntersection(v: Pt[]): boolean {
  const n = v.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (adjacent) continue;
      if (segmentsCross(v[i], v[(i + 1) % n], v[j], v[(j + 1) % n])) return true;
    }
  }
  return false;
}

// Four sides, north and south assumed parallel.
// N = north (top), S = south (bottom), W = west leg, E = east leg. All in feet.
export function solveTrapezoid(N: number, S: number, W: number, E: number):
  { ok: true; vertices: Pt[] } | { ok: false; reason: string } {
  const d = S - N;
  let dx: number;
  let h: number;
  if (Math.abs(d) < 1e-9) {
    if (Math.abs(W - E) > 1e-6) {
      return { ok: false, reason: "North and south are equal but east and west differ, so the shape cannot close. Check the dimensions." };
    }
    dx = 0;
    h = W;
  } else {
    dx = (W * W - E * E + d * d) / (2 * d);
    const h2 = W * W - dx * dx;
    if (h2 <= 0) {
      return { ok: false, reason: "These four side lengths cannot form a closed shape. Check the dimensions." };
    }
    h = Math.sqrt(h2);
  }
  // A = NW, B = NE, C = SE, D = SW
  return {
    ok: true,
    vertices: [
      { x: dx, y: h },
      { x: dx + N, y: h },
      { x: S, y: 0 },
      { x: 0, y: 0 },
    ],
  };
}

export function buildVertices(plot: PlotGeometry): BuildResult {
  // Case 1: vertices already known (exact data or edited by the lister)
  if (plot.vertices && plot.vertices.length >= 3) {
    const n = plot.vertices.length;
    return {
      ok: true,
      vertices: plot.vertices,
      mode: plot.geometry_mode,
      edgeDirection: Array.from({ length: n }, (_, i) => plot.boundaries[i]?.direction ?? null),
      edgeBoundary: Array.from({ length: n }, (_, i) => plot.boundaries[i] ?? null),
    };
  }

  // Case 2: three sides -> triangle (first listed side is the base)
  if (plot.boundaries.length === 3) {
    const bs3 = plot.boundaries;
    if (bs3.some((b) => b.length === null)) {
      return { ok: false, reason: "A boundary length is missing. Fill it in to draw the plot." };
    }
    const [a3, b3, c3] = bs3.map((b) => toFeet(b.length as number, b.unit));
    const t = solveTriangle(a3, b3, c3);
    if (!t.ok) return t;
    return {
      ok: true,
      vertices: t.vertices,
      mode: "exact", // three sides fully determine a triangle
      edgeDirection: bs3.map((b) => b.direction),
      edgeBoundary: bs3,
    };
  }

  // Case 3: four sides given by direction (MVP)
  const byDir = (d: Dir) => plot.boundaries.find((b) => b.direction === d) ?? null;
  const north = byDir("north");
  const south = byDir("south");
  const east = byDir("east");
  const west = byDir("west");

  if (!north || !south || !east || !west) {
    return { ok: false, reason: "Need four boundaries with directions: north, south, east and west." };
  }
  const bs = [north, east, south, west];
  if (bs.some((b) => b.length === null)) {
    return { ok: false, reason: "A boundary length is missing. Fill it in to draw the plot." };
  }
  const [N, E, S, W] = bs.map((b) => toFeet(b.length as number, b.unit));
  const r = solveTrapezoid(N, S, W, E);
  if (!r.ok) return r;
  return {
    ok: true,
    vertices: r.vertices,
    mode: "representative", // only side lengths known, so never claim exact
    edgeDirection: ["north", "east", "south", "west"],
    edgeBoundary: [north, east, south, west],
  };
}