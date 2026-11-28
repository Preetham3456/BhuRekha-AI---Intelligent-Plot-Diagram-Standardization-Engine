"use client";

import { useState } from "react";
import type { PlotGeometry } from "../../src/lib/schema";
import { buildPlotDxf } from "../../src/lib/dxf";
import { buildVertices } from "../../src/lib/geometry";
import { downloadDxf, safeName } from "../../src/lib/download";

export default function DownloadDxfButton({
  plot,
  disabled = false,
  compact = false,
}: {
  plot: PlotGeometry;
  disabled?: boolean;
  compact?: boolean;
}) {
  const [message, setMessage] = useState("");
  const name = safeName(plot.plot_number || plot.plot_id || "plot");
  const built = buildVertices(plot);
  const geometryLabel = !built.ok ? "unavailable geometry" : built.mode === "exact" ? "exact dimensional geometry" : "representative geometry";
  const detail = !built.ok
    ? built.reason
    : built.mode === "exact"
      ? "Exact dimensions in local feet; not georeferenced."
      : "Representative shape only; marked not to scale. Local feet, not georeferenced.";

  const download = () => {
    try {
      const result = buildPlotDxf(plot);
      downloadDxf(result.content, `${name}-plot-plan.dxf`);
      setMessage(
        result.geometry === "exact"
          ? "DXF downloaded with exact dimensional geometry."
          : "DXF downloaded; geometry is labeled representative and not to scale."
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not prepare the DXF drawing.");
    }
  };

  if (compact) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={download}
        title={disabled ? "Approve the diagram first" : `Download editable DXF with ${geometryLabel}`}
        className="button-secondary min-h-9 px-3 py-1.5 text-xs sm:text-sm"
      >
        CAD DXF
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled}
        onClick={download}
        title={disabled ? "Approve the diagram first" : `Download editable DXF with ${geometryLabel}`}
        className="button-secondary min-h-10 px-4 py-1.5 text-sm"
      >
        Download CAD DXF
      </button>
      <p className="text-xs text-[var(--muted)]">{detail}</p>
      {message && (
        <p role="status" className="text-xs font-medium text-[var(--forest)]">
          {message}
        </p>
      )}
    </div>
  );
}
