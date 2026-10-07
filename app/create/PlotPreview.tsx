"use client";

import { useMemo, useRef, useState } from "react";
import { layoutPlot, renderPlot, screenToFeet, type Frame, type RenderMode } from "../../src/lib/render/renderPlot";
import type { PlotGeometry } from "../../src/lib/schema";
import type { Pt } from "../../src/lib/geometry";

type Props = {
  plot: PlotGeometry;
  mode: RenderMode;
  editable: boolean;                 // false while the diagram is approved and locked
  onVertices: (v: Pt[]) => void;     // called while a corner is being dragged
};

const SNAP_FT = 0.5; // corners snap to half a foot so lengths stay tidy

export default function PlotPreview({ plot, mode, editable, onVertices }: Props) {
  const [drag, setDrag] = useState<{ index: number; frame: Frame; vertices: Pt[] } | null>(null);
  const overlay = useRef<SVGSVGElement>(null);

  // While dragging, the drawing is kept still (frozen frame) so the dot stays under the pointer.
  const layout = useMemo(() => layoutPlot(plot, mode, drag?.frame), [plot, mode, drag?.frame]);
  const svg = useMemo(() => renderPlot(plot, { mode, frame: drag?.frame }), [plot, mode, drag?.frame]);

  const start = (index: number, e: React.PointerEvent) => {
    if (!editable || !layout.ok) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDrag({ index, frame: layout.frame, vertices: layout.g.vertices.map((v) => ({ x: v.x, y: v.y })) });
  };

  const move = (e: React.PointerEvent) => {
    if (!drag || !layout.ok || !overlay.current) return;
    const r = overlay.current.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const vx = ((e.clientX - r.left) / r.width) * layout.w;
    const vy = ((e.clientY - r.top) / r.height) * layout.h;
    const p = screenToFeet(drag.frame, vx, vy);
    const snapped = { x: Math.round(p.x / SNAP_FT) * SNAP_FT, y: Math.round(p.y / SNAP_FT) * SNAP_FT };
    const next = drag.vertices.map((v, i) => (i === drag.index ? snapped : v));
    setDrag({ ...drag, vertices: next });
    onVertices(next);
  };

  const end = () => setDrag(null);

  return (
    <div className="plotbox relative overflow-hidden rounded border border-gray-200" data-testid="plotbox">
      <style>{`.plotsvg svg{width:100%;height:auto;display:block}`}</style>
      <div className="plotsvg" dangerouslySetInnerHTML={{ __html: svg }} />
      {editable && layout.ok && (
        <svg
          ref={overlay}
          viewBox={`0 0 ${layout.w} ${layout.h}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{ touchAction: "none" }}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {layout.points.map((p, i) => (
            <circle
              key={i}
              data-testid={`handle-${i}`}
              aria-label={`Corner ${String.fromCharCode(65 + i)}`}
              cx={p.x}
              cy={p.y}
              r={drag?.index === i ? 13 : 11}
              fill="rgba(245,158,11,0.9)"
              stroke="#ffffff"
              strokeWidth={2.5}
              style={{ pointerEvents: "all", cursor: drag ? "grabbing" : "grab" }}
              onPointerDown={(e) => start(i, e)}
            />
          ))}
        </svg>
      )}
    </div>
  );
}
