import type { PlotGeometry } from "./schema";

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
  const v = Number.isInteger(area.value) ? String(area.value) : area.value.toFixed(2);
  return `${v} ${AREA_LABEL[area.unit] ?? ""}`.trim();
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}