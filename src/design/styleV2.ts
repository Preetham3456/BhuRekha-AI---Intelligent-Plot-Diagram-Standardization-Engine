// Style V2: restrained technical drafting sheet for listing diagrams.
export const styleV2 = {
  version: "v2",
  canvas: {
    thumbnail: { w: 1000, h: 720 },
    detailed: { w: 1800, h: 1273 }, // A4 landscape ratio; scalable vector source
  },
  layout: {
    thumbnail: { marginX: 44, headerH: 92, footerH: 64, panelW: 0, panelGap: 0 },
    detailed: { marginX: 72, headerH: 160, footerH: 136, panelW: 420, panelGap: 58 },
  },
  font: { family: "Arial, Helvetica, sans-serif" },
  fontSize: {
    thumbnail: { dim: 22, area: 38, plotNo: 23, badge: 16, footer: 18, caption: 15, road: 18, adj: 14, corner: 14, panelLabel: 14, panelValue: 21 },
    detailed: { dim: 24, area: 48, plotNo: 26, badge: 16, footer: 19, caption: 16, road: 22, adj: 17, corner: 15, panelLabel: 15, panelValue: 23 },
  },
  bg: "#FFFFFF",
  paper: "#FFFFFF",
  ink: "#111827",
  mutedInk: "#64748B",
  rule: "#CBD5E1",
  accent: "#0F4C81",
  line: { boundary: 3.5, dimension: 1.35, extension: 0.9 },
  fillOpacity: 0.075,
  dim: {
    thumbnail: { line: false, offset: 0, labelOffset: 24, pad: 58, extension: 0 },
    detailed: { line: true, offset: 34, labelOffset: 4, pad: 72, extension: 12 },
  },
  road: {
    fill: "#F1F5F9", edge: "#475569", text: "#334155",
    thumbnail: { gap: 46, thickness: 48 },
    detailed: { gap: 74, thickness: 62 },
  },
  panel: { fill: "#F8FAFC", stroke: "#CBD5E1" },
  zones: {
    residential: { name: "RESIDENTIAL", hex: "#F59E0B" },
    commercial: { name: "COMMERCIAL", hex: "#2563EB" },
    mixed_use: { name: "MIXED USE", hex: "#7C3AED" },
    industrial: { name: "INDUSTRIAL", hex: "#64748B" },
    agricultural: { name: "AGRICULTURAL", hex: "#16A34A" },
    conservation: { name: "CONSERVATION", hex: "#047857" },
    public: { name: "PUBLIC / SEMI-PUBLIC", hex: "#EAB308" },
    special: { name: "SPECIAL / OTHER", hex: "#475569" },
    unverified: { name: "ZONE UNVERIFIED", hex: "#94A3B8" },
  },
} as const;
