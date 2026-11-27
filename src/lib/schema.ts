import { z } from "zod";

export const Conf = z.number().min(0).max(1);
export const Direction = z.enum(["north", "south", "east", "west"]);
export const Zone = z.enum([
  "residential", "commercial", "mixed_use", "industrial",
  "agricultural", "conservation", "public", "special", "unverified",
]);
export const LenUnit = z.enum(["ft", "m"]);
export const AreaUnit = z.enum([
  "sq_ft", "sq_yd", "sq_m", "acre", "guntha", "cent", "gaj",
]);

export const TerrainData = z.object({
  source: z.enum(["demo", "survey"]),
  title: z.string().min(1),
  horizontal_unit: LenUnit,
  vertical_unit: LenUnit,
  // Elevation samples on an evenly spaced grid spanning the plot's local bounds.
  elevations: z.array(z.array(z.number()).min(2).max(80)).min(2).max(80),
});

export const Boundary = z.object({
  id: z.string(),
  length: z.number().positive().nullable(),
  unit: LenUnit,
  direction: Direction.nullable(),
  confidence: Conf.nullable(),
  adjacent: z.string().nullable(),
});

export const Road = z.object({
  side: Direction,
  width: z.number().positive().nullable(),
  unit: LenUnit,
  name: z.string().nullable(),
  confidence: Conf.nullable(),
});

export const PlotGeometry = z.object({
  plot_id: z.string(),
  plot_number: z.string().nullable(),
  survey_number: z.string().nullable(),
  subdivision_number: z.string().nullable(),
  zone: Zone,
  area: z.object({
    value: z.number().positive().nullable(),
    unit: AreaUnit,
    confidence: Conf.nullable(),
    calculated: z.boolean().optional(),
  }),
  facing: Direction.nullable(),
  north_direction_deg: z.number().nullable(),
  boundaries: z.array(Boundary),
  angles_deg: z.array(z.number()).nullable(),
  vertices: z.array(z.object({ x: z.number(), y: z.number() })).nullable(),
  terrain_data: TerrainData.nullable().optional(),
  geometry_mode: z.enum(["exact", "representative"]),
  roads: z.array(Road),
  source_type: z.enum(["sale_deed", "survey", "rough_sketch", "cad", "manual"]),
  requires_review: z.array(z.string()),
  verification_state: z.enum(["unverified", "needs_review", "verified"]),
  style_version: z.string(),
  overall_confidence: Conf.nullable(),
});

export type PlotGeometry = z.infer<typeof PlotGeometry>;
