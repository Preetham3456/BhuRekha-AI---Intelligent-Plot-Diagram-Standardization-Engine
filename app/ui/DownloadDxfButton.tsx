"use client";

import { useState } from "react";
import type { PlotGeometry } from "../../src/lib/schema";
import { buildPlotDxf } from "../../src/lib/dxf";
import { buildVertices } from "../../src/lib/geometry";
import { downloadDxf, safeName } from "../../src/lib/download";

export default function DownloadDxfButton({ plot, disabled = false }: { plot: PlotGeometry; disabled?: boolean }) {
  const [message, setMessage] = useState("");
  const name = safeName(plot.plot_number || plot.plot_id || "plot");
  const built = buildVertices(plot);
  const geometryLabel = !built.ok ? "unavailable geometry" : built.mode === "exact" ? "exact dimensional geometry" : "representative geometry";
  const detail = !built.ok ? built.reason : built.mode === "exact"
    ? "Exact dimensions in local feet; not georeferenced."
    : "Representative shape only; marked not to scale. Local feet, not georeferenced.";

  const download = () => {
    try {
      const result = buildPlotDxf(plot);
      downloadDxf(result.content, `${name}-plot-plan.dxf`);
      setMessage(result.geometry === "exact" ? "DXF downloaded with exact dimensional geometry." : "DXF downloaded; geometry is labeled representative and not to scale.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not prepare the DXF drawing.");
    }
  };

  return <div className="space-y-1">
    <button type="button" disabled={disabled} onClick={download}
      title={disabled ? "Approve the diagram first" : `Download editable DXF with ${geometryLabel}`}
      className="rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-900 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40">
      Download CAD DXF
    </button>
    <p className="max-w-64 text-xs text-gray-500">{detail}</p>
    {message && <p role="status" className="text-xs text-gray-600">{message}</p>}
  </div>;
}
