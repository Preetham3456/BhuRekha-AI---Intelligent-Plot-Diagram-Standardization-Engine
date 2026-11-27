import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { PlotGeometry } from "../src/lib/schema";
import { renderPlot } from "../src/lib/render/renderPlot";
import { validatePlot } from "../src/lib/validate";

const names = ["rect", "trapezoid", "triangle", "corner", "three_side_road"];
mkdirSync("output", { recursive: true });

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const COLOR = { error: "#B91C1C", warning: "#B45309", info: "#6B7280" } as const;

let cards = "";
for (const name of names) {
  const plot = PlotGeometry.parse(JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8")));
  plot.style_version = "v2";
  for (const mode of ["thumbnail", "detailed"] as const) {
    writeFileSync(`output/${name}-${mode}.svg`, renderPlot(plot, { mode }));
  }
  const issues = validatePlot(plot);
  const list = issues.length === 0
    ? `<p style="color:#15803D"><b>No issues found</b></p>`
    : `<ul>` + issues.map((i) => `<li style="color:${COLOR[i.severity]}"><b>${i.severity.toUpperCase()}</b> ${esc(i.message)}</li>`).join("") + `</ul>`;
  cards += `<div class="card"><h3>${name}</h3>` +
    `<div class="pair">` +
    `<div class="thumb"><p class="cap">Thumbnail (listing card)</p><img src="${name}-thumbnail.svg" alt="${name} thumbnail"/></div>` +
    `<div class="det"><p class="cap">Detailed (listing page)</p><a href="${name}-detailed.svg" target="_blank"><img src="${name}-detailed.svg" alt="${name} detailed"/></a></div>` +
    `</div>${list}</div>`;
}

writeFileSync("output/index.html", `<!doctype html><html><head><meta charset="utf-8"><title>SellMyPlot diagrams</title>
<style>body{font-family:Arial,sans-serif;background:#f3f4f6;margin:24px}
.grid{display:grid;grid-template-columns:1fr;gap:20px}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px}
.pair{display:grid;grid-template-columns:1fr 1.5fr;gap:16px;align-items:start}
.cap{margin:0 0 6px;font-size:13px;color:#6B7280;font-weight:bold}
img{width:100%;height:auto;border:1px solid #eee} li{margin-bottom:4px;font-size:14px}</style></head>
<body><h1>SellMyPlot diagrams (Style V2 · Technical Sheet)</h1><div class="grid">${cards}</div></body></html>`);

console.log("Done. Open output/index.html in your browser.");
