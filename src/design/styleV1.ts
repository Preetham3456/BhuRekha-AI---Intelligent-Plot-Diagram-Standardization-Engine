// Design tokens for Style V1. Change looks HERE, never inside the renderer logic.
export const styleV1 = {
  version: "v1",
  canvas: {
    thumbnail: { w: 800, h: 600 },
    detailed: { w: 1200, h: 900 },
  },
  layout: {
    thumbnail: { marginX: 30, headerH: 64, footerH: 44 },
    detailed: { marginX: 45, headerH: 96, footerH: 66 },
  },
  font: { family: "Inter, Arial, Helvetica, sans-serif" },
  fontSize: {
    thumbnail: { dim: 17, area: 32, plotNo: 18, badge: 14, footer: 15, caption: 12, road: 15, adj: 13 },
    detailed: { dim: 19, area: 40, plotNo: 22, badge: 17, footer: 18, caption: 14, road: 18, adj: 15 },
  },
  bg: "#FFFFFF",
  ink: "#1F2937",
  mutedInk: "#6B7280",
  line: { boundary: 3, dimension: 1, extension: 0.8 },
  fillOpacity: 0.12,
  dim: { offset: 22, labelOffset: 14, pad: 52, extension: 6 },
  road: { fill: "#E5E7EB", edge: "#9CA3AF", text: "#374151", gap: 56, thickness: 44 },
  zones: {
    residential: { name: "RESIDENTIAL", hex: "#F59E0B" },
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