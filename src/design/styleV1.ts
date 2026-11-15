// Design tokens for Style V1. Change looks HERE, never inside the renderer logic.
export const styleV1 = {
  version: "v1",
  canvas: {
    thumbnail: { w: 800, h: 600 },
    detailed: { w: 1200, h: 900 },
  },
  layout: {
    thumbnail: { marginX: 30, headerH: 70, footerH: 52, panelW: 0, panelGap: 0 },
    detailed: { marginX: 45, headerH: 96, footerH: 66, panelW: 300, panelGap: 24 },
  },
  font: { family: "Inter, Arial, Helvetica, sans-serif" },
  fontSize: {
    thumbnail: { dim: 22, area: 40, plotNo: 22, badge: 18, footer: 20, caption: 14, road: 20, adj: 13, corner: 13, panelLabel: 12, panelValue: 17 },
    detailed: { dim: 19, area: 36, plotNo: 22, badge: 17, footer: 18, caption: 14, road: 18, adj: 15, corner: 13, panelLabel: 12, panelValue: 17 },
  },
  bg: "#FFFFFF",
  ink: "#1F2937",
  mutedInk: "#6B7280",
  line: { boundary: 3, dimension: 1, extension: 0.8 },
  fillOpacity: 0.12,
  // thumbnail: just a label beside the side (no lines). detailed: full dimension lines.
  dim: {
    thumbnail: { line: false, offset: 0, labelOffset: 22, pad: 50, extension: 0 },
    detailed: { line: true, offset: 22, labelOffset: 14, pad: 52, extension: 6 },
  },
  road: {
    fill: "#E5E7EB", edge: "#9CA3AF", text: "#374151",
    thumbnail: { gap: 40, thickness: 42 },
    detailed: { gap: 56, thickness: 44 },
  },
  panel: { fill: "#F9FAFB", stroke: "#E5E7EB" },
  zones: {
    residential: { name: "RESIDENTIAL", hex: "#DC2626" },
    commercial: { name: "COMMERCIAL", hex: "#2563EB" },
    mixed_use: { name: "MIXED USE", hex: "#7C3AED" },
    industrial: { name: "INDUSTRIAL", hex: "#64748B" },
    agricultural: { name: "AGRICULTURAL", hex: "#16A34A" },
    conservation: { name: "CONSERVATION", hex: "#047857" },
    public: { name: "PUBLIC / SEMI-PUBLIC", hex: "#EAB308" },
    special: { name: "SPECIAL / OTHER", hex: "#475569" },
    unverified: { name: "ZONE UNVERIFIED", hex: "#9CA3AF" },
  },
} as const;