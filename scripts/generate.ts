import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { PlotGeometry } from "../src/lib/schema";
import { renderPlot } from "../src/lib/render/renderPlot";

const names = ["rect", "trapezoid", "corner", "three_side_road"];
mkdirSync("output", { recursive: true });

let cards = "";
for (const name of names) {
  const plot = PlotGeometry.parse(JSON.parse(readFileSync(`fixtures/${name}.json`, "utf8")));
  for (const mode of ["thumbnail", "detailed"] as const) {
    writeFileSync(`output/${name}-${mode}.svg`, renderPlot(plot, { mode }));
  }
  cards += `<div class="card"><h3>${name}</h3>` +
    `<img src="${name}-thumbnail.svg" alt="${name} thumbnail"/>` +
    `<p><a href="${name}-detailed.svg" target="_blank">open detailed version</a></p></div>`;
}

writeFileSync("output/index.html", `<!doctype html><html><head><meta charset="utf-8"><title>SellMyPlot diagrams</title>
<style>body{font-family:Arial,sans-serif;background:#f3f4f6;margin:24px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(380px,1fr));gap:20px}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:14px}
img{width:100%;height:auto;border:1px solid #eee}</style></head>
<body><h1>SellMyPlot diagrams (Style V1)</h1><div class="grid">${cards}</div></body></html>`);

console.log("Done. Open output/index.html in your browser.");