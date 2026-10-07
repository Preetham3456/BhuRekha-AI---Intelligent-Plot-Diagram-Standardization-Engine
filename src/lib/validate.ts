import type { PlotGeometry } from "./schema";
import { buildVertices, polygonArea, hasSelfIntersection, toFeet } from "./geometry";
import { sqFtToArea, AREA_WORD } from "./units";

export type Severity = "error" | "warning" | "info";
export interface Issue {
  code: string;
  severity: Severity;
  field: string;
  message: string;
}

const ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };
const fmt = (x: number) => (Math.round(x * 10) / 10).toString();

export function validatePlot(plot: PlotGeometry): Issue[] {
  const issues: Issue[] = [];
  const add = (code: string, severity: Severity, field: string, message: string) =>
    issues.push({ code, severity, field, message });

  // ---- sides ----
  let sidesOk = true;
  if (plot.boundaries.length < 3) {
    add("MISSING_BOUNDARY", "error", "boundaries", "A plot needs at least 3 sides.");
    sidesOk = false;
  }
  for (const b of plot.boundaries) {
    if (b.length === null) {
      add("MISSING_BOUNDARY", "error", `boundary_${b.id}`, `Side ${b.id} has no length. Enter it to draw the plot.`);
      sidesOk = false;
    } else if (b.length <= 0) {
      add("ZERO_DIM", "error", `boundary_${b.id}`, `Side ${b.id} must be longer than zero.`);
      sidesOk = false;
    } else {
      const ft = toFeet(b.length, b.unit);
      if (ft < 3 || ft > 3000) {
        add("UNLIKELY_DIM", "warning", `boundary_${b.id}`, `Side ${b.id} is ${fmt(ft)} ft, which is unusual. Please double-check it.`);
      }
    }
  }

  // ---- shape ----
  let computedSqFt: number | null = null;
  let mode: "exact" | "representative" = plot.geometry_mode;
  if (sidesOk) {
    const g = buildVertices(plot);
    if (!g.ok) {
      add("SHAPE_CANNOT_CLOSE", "error", "boundaries", g.reason);
    } else {
      mode = g.mode;
      if (hasSelfIntersection(g.vertices)) {
        add("SELF_INTERSECT", "error", "vertices", "The sides cross each other. Check the corner positions.");
      } else {
        computedSqFt = polygonArea(g.vertices);
      }
      const xs = g.vertices.map((v) => v.x), ys = g.vertices.map((v) => v.y);
      const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      const ratio = Math.max(w, h) / Math.max(Math.min(w, h), 1e-6);
      if (ratio > 10) {
        add("UNLIKELY_SHAPE", "warning", "boundaries", `The plot is very long and thin (about ${fmt(ratio)} to 1). Please double-check the dimensions.`);
      }
    }
  }

  // ---- area ----
  if (plot.area.value === null) {
    add("AREA_MISSING", "warning", "area", "Area is not provided. The diagram will show 'AREA NOT VERIFIED'.");
  } else if (computedSqFt !== null) {
    const unit = plot.area.unit;
    const computed = sqFtToArea(computedSqFt, unit);
    const diff = Math.abs(plot.area.value - computed) / computed;
    const pct = Math.round(diff * 100);
    const base = `Stated area is ${fmt(plot.area.value)} ${AREA_WORD[unit]} but the sides give about ${fmt(computed)} ${AREA_WORD[unit]} (${pct}% difference).`;
    if (diff > 0.15) {
      if (mode === "exact") {
        add("AREA_MISMATCH", "error", "area", base + " Check the area and the side lengths.");
      } else {
        add(
          "AREA_MISMATCH", "warning", "area",
          base + (plot.vertices
            ? " The shape was reshaped by hand, so check the area, or reset the shape."
            : " Angles are unknown, so the real shape may differ, but please double-check.")
        );
      }
    } else if (diff > 0.05) {
      add("AREA_MISMATCH", "warning", "area", base);
    }
  }

  // ---- orientation and facing ----
  if (plot.north_direction_deg === null) {
    add("NO_NORTH", "warning", "north_direction_deg", "North direction is not known. The diagram assumes north is up.");
  }
  if (plot.facing === null) {
    add("FACING_MISSING", "info", "facing", "Facing is not provided, so it will not be shown.");
  } else if (plot.roads.length > 0 && !plot.roads.some((r) => r.side === plot.facing)) {
    add("FACING_CONFLICT", "warning", "facing", `Facing is ${plot.facing}, but there is no road on the ${plot.facing} side. Check the facing or the road side.`);
  }

  // ---- roads ----
  const seen = new Set<string>();
  for (const r of plot.roads) {
    if (seen.has(r.side)) {
      add("DUP_ROAD", "warning", `road_${r.side}`, `Two roads are listed on the ${r.side} side. Keep only one.`);
    }
    seen.add(r.side);
    if (r.width === null) {
      add("ROAD_WIDTH_MISSING", "warning", `road_${r.side}`, `The ${r.side} road has no width.`);
    }
  }

  // ---- zone ----
  if (plot.zone === "unverified") {
    add("ZONE_UNVERIFIED", "info", "zone", "Zone is not verified. The diagram will show 'ZONE UNVERIFIED'. Do not guess it.");
  }

  // ---- confidence (below 70% must be confirmed, 70-89% needs review) ----
  const scored: { field: string; label: string; conf: number | null }[] = [
    ...plot.boundaries.map((b) => ({ field: `boundary_${b.id}`, label: `side ${b.id}`, conf: b.confidence })),
    { field: "area", label: "area", conf: plot.area.confidence },
    ...plot.roads.map((r) => ({ field: `road_${r.side}`, label: `${r.side} road`, conf: r.confidence })),
  ];
  for (const s of scored) {
    if (s.conf === null) continue;
    const pct = Math.round(s.conf * 100);
    if (s.conf < 0.7) {
      add("LOW_CONFIDENCE", "warning", s.field, `The ${s.label} was read with only ${pct}% confidence. It must be confirmed.`);
    } else if (s.conf < 0.9) {
      add("REVIEW_CONFIDENCE", "info", s.field, `The ${s.label} was read with ${pct}% confidence. Please review it.`);
    }
  }

  // ---- fields the AI itself flagged ----
  for (const f of plot.requires_review) {
    add("REQUIRES_REVIEW", "warning", f, `'${f}' was flagged as needing review.`);
  }

  // errors first, then warnings, then info (order inside each group is kept)
  return issues
    .map((it, i) => ({ it, i }))
    .sort((a, b) => ORDER[a.it.severity] - ORDER[b.it.severity] || a.i - b.i)
    .map((x) => x.it);
}

export const hasErrors = (issues: Issue[]) => issues.some((i) => i.severity === "error");
