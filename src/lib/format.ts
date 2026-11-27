import type { PlotGeometry } from "./schema";
import { areaToSqFt, sqFtToArea } from "./units";

// Round to 2 decimals, avoid "-0", keep output stable.
export function n(x: number): string {
  return String(Math.round(x * 100) / 100 + 0);
}

// 60 -> 60'-0"   (feet to feet-inches)
export function fmtFtIn(feet: number): string {
  const totalIn = Math.round(feet * 12);
  const ft = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  return `${ft}'-${inch}"`;
}

export function fmtLength(length: number, unit: "ft" | "m"): string {
  return unit === "ft" ? fmtFtIn(length) : `${length.toFixed(2)} m`;
}

const AREA_LABEL: Record<string, string> = {
  sq_ft: "SQ FT", sq_yd: "SQ YD", sq_m: "SQ M",
  acre: "ACRE", guntha: "GUNTHA", cent: "CENT", gaj: "GAJ",
};

export function areaLabel(area: PlotGeometry["area"]): string {
  if (area.value === null) return "AREA NOT VERIFIED";
  const v = Number.isInteger(area.value) ? String(area.value) : area.value.toFixed(area.unit === "acre" ? 3 : 2).replace(/\.?0+$/, "");
  return `${v} ${AREA_LABEL[area.unit] ?? ""}`.trim();
}

const withCommas = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

// The same stated area expressed in other common units (for the detailed panel).
export function areaConversionLines(area: PlotGeometry["area"]): string[] {
  if (area.value === null) return [];
  const sqft = areaToSqFt(area.value, area.unit);
  const sameYd = area.unit === "sq_yd" || area.unit === "gaj";
  const out: string[] = [];
  if (area.unit !== "sq_ft") out.push(`${withCommas(sqft)} sq ft`);
  if (!sameYd) out.push(`${Math.round(sqFtToArea(sqft, "sq_yd") * 10) / 10} sq yd`);
  if (area.unit !== "acre") {
    const ac = sqft / 43560;
    out.push(`${ac >= 0.1 ? ac.toFixed(2) : ac.toFixed(3)} acre`);
  }
  return out;
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
