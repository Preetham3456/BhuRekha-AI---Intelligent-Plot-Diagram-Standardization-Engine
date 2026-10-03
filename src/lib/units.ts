import type { PlotGeometry } from "./schema";

export type AreaUnit = PlotGeometry["area"]["unit"];

// Square feet in one of each unit.
// Note: guntha and cent definitions vary by region. Confirm with the client.
export const SQFT_PER: Record<AreaUnit, number> = {
  sq_ft: 1,
  sq_yd: 9,
  gaj: 9,
  sq_m: 10.7639104,
  acre: 43560,
  guntha: 1089,
  cent: 435.6,
};

export const AREA_WORD: Record<AreaUnit, string> = {
  sq_ft: "sq ft", sq_yd: "sq yd", gaj: "gaj", sq_m: "sq m",
  acre: "acre", guntha: "guntha", cent: "cent",
};

export function areaToSqFt(value: number, unit: AreaUnit): number {
  return value * SQFT_PER[unit];
}

export function sqFtToArea(sqft: number, unit: AreaUnit): number {
  return sqft / SQFT_PER[unit];
}

export function convertArea(value: number, from: AreaUnit, to: AreaUnit): number {
  return sqFtToArea(areaToSqFt(value, from), to);
}