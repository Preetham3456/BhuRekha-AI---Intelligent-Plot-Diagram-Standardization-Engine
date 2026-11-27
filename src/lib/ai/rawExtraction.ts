import { z } from "zod";

const Conf = z.number().min(0).max(1);
const Dir = z.enum(["north", "south", "east", "west"]);
const AreaUnit = z.enum(["sq_ft", "sq_yd", "sq_m", "acre", "guntha", "cent", "gaj"]);

const NumField = z.object({ value: z.number().nullable(), confidence: Conf.nullable().optional() });
const TextField = z.object({ value: z.string().nullable(), confidence: Conf.nullable().optional() });

// What we accept from the AI. Everything unknown must be null. Mapping to the form comes later.
export const RawExtraction = z.object({
  shape: z.enum(["four", "three"]).nullable().optional(),
  length_unit: z.enum(["ft", "m"]).nullable().optional(),
  sides: z.object({
    north: NumField.nullish(),
    south: NumField.nullish(),
    east: NumField.nullish(),
    west: NumField.nullish(),
  }),
  area: z
    .object({
      value: z.number().nullable(),
      unit: AreaUnit.nullable().optional(),
      confidence: Conf.nullable().optional(),
    })
    .nullish(),
  facing: z.object({ value: Dir.nullable(), confidence: Conf.nullable().optional() }).nullish(),
  zone: TextField.nullish(),
  plot_number: TextField.nullish(),
  survey_number: TextField.nullish(),
  north_direction_deg: NumField.nullish(),
  roads: z
    .array(
      z.object({
        side: Dir,
        width: z.number().nullable(),
        unit: z.enum(["ft", "m"]).nullable().optional(),
        name: z.string().nullable().optional(),
        confidence: Conf.nullable().optional(),
      })
    )
    .nullish(),
  adjacent: z
    .object({
      north: z.string().nullable().optional(),
      south: z.string().nullable().optional(),
      east: z.string().nullable().optional(),
      west: z.string().nullable().optional(),
    })
    .nullish(),
  requires_review: z.array(z.string()).default([]),
});

export type RawExtractionT = z.infer<typeof RawExtraction>;

// Step 1 of survey-sketch extraction: list detected parcel labels without inventing any.
export const DetectedParcels = z.object({
  parcels: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        note: z.string().nullable().optional(),
      })
    )
    .default([]),
});

export type DetectedParcelsT = z.infer<typeof DetectedParcels>;