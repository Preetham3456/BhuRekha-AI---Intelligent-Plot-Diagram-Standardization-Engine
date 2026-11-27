"use client";

import { useEffect, useRef, useState } from "react";
import { buildVertices, toFeet, type Pt } from "../../src/lib/geometry";
import type { PlotGeometry } from "../../src/lib/schema";

type Camera = { yaw: number; pitch: number; zoom: number };
type Triangle = { points: [Pt & { z: number }, Pt & { z: number }, Pt & { z: number }]; depth: number; height: number; light: number };

function inside(point: Pt, polygon: Pt[]): boolean {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}

function rgbForHeight(value: number, min: number, max: number, light: number): string {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const low = [139, 190, 151], high = [220, 176, 111];
  const channels = low.map((channel, i) => Math.round((channel + (high[i] - channel) * t) * light));
  return `rgb(${channels[0]}, ${channels[1]}, ${channels[2]})`;
}

function sampleHeight(grid: number[][], u: number, v: number): number {
  const rows = grid.length, cols = grid[0].length;
  const gx = Math.max(0, Math.min(cols - 1, u * (cols - 1)));
  const gy = Math.max(0, Math.min(rows - 1, v * (rows - 1)));
  const x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(cols - 1, x0 + 1), y1 = Math.min(rows - 1, y0 + 1);
  const tx = gx - x0, ty = gy - y0;
  return grid[y0][x0] * (1 - tx) * (1 - ty) + grid[y0][x1] * tx * (1 - ty) + grid[y1][x0] * (1 - tx) * ty + grid[y1][x1] * tx * ty;
}

export default function TerrainViewer({ plot }: { plot: PlotGeometry }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ x: number; y: number; camera: Camera } | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [camera, setCamera] = useState<Camera>({ yaw: -0.72, pitch: 0.62, zoom: 1 });
  const terrain = plot.terrain_data;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !terrain || size.width < 10 || size.height < 10) return;
    const built = buildVertices(plot);
    if (!built.ok) return;
    const grid = terrain.elevations;
    if (grid.length < 2 || grid.some((row) => row.length !== grid[0].length) || grid[0].length < 2) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size.width * dpr);
    canvas.height = Math.round(size.height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, size.width, size.height);
    context.fillStyle = "#edf4f0";
    context.fillRect(0, 0, size.width, size.height);

    const polygon = built.vertices;
    const minX = Math.min(...polygon.map((point) => point.x)), maxX = Math.max(...polygon.map((point) => point.x));
    const minY = Math.min(...polygon.map((point) => point.y)), maxY = Math.max(...polygon.map((point) => point.y));
    const spanX = Math.max(maxX - minX, 1), spanY = Math.max(maxY - minY, 1);
    const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    const allHeights = grid.flat().map((height) => toFeet(height, terrain.vertical_unit));
    const minHeight = Math.min(...allHeights), maxHeight = Math.max(...allHeights);
    const zBase = minHeight;
    const verticalExaggeration = 1.35;
    const projectRaw = (point: Pt & { z: number }) => {
      const x = point.x - center.x, y = point.y - center.y;
      const horizontal = x * Math.cos(camera.yaw) - y * Math.sin(camera.yaw);
      const depth = x * Math.sin(camera.yaw) + y * Math.cos(camera.yaw);
      return { x: horizontal, y: depth * Math.sin(camera.pitch) - (point.z - zBase) * verticalExaggeration * Math.cos(camera.pitch), depth };
    };
    const rows = grid.length, cols = grid[0].length;
    const world: (Pt & { z: number })[][] = grid.map((row, r) => row.map((elevation, c) => ({
      x: minX + (c / (cols - 1)) * spanX,
      y: minY + (r / (rows - 1)) * spanY,
      z: toFeet(elevation, terrain.vertical_unit),
    })));
    const triangles: Triangle[] = [];
    const makeTriangle = (a: Pt & { z: number }, b: Pt & { z: number }, c: Pt & { z: number }) => {
      const centroid = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
      if (!inside(centroid, polygon)) return;
      const ra = projectRaw(a), rb = projectRaw(b), rc = projectRaw(c);
      const ux = rb.x - ra.x, uy = rb.y - ra.y, uz = (b.z - a.z) * verticalExaggeration;
      const vx = rc.x - ra.x, vy = rc.y - ra.y, vz = (c.z - a.z) * verticalExaggeration;
      const normal = { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
      const magnitude = Math.hypot(normal.x, normal.y, normal.z) || 1;
      const light = Math.max(0.74, Math.min(1, 0.83 + 0.17 * (Math.abs(normal.z) / magnitude)));
      triangles.push({ points: [a, b, c], depth: (ra.depth + rb.depth + rc.depth) / 3, height: (a.z + b.z + c.z) / 3, light });
    };
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = world[r][c], b = world[r][c + 1], d = world[r + 1][c], e = world[r + 1][c + 1];
      makeTriangle(a, b, d);
      makeTriangle(b, e, d);
    }
    if (triangles.length === 0) return;
    const rawPoints = [...triangles.flatMap((triangle) => triangle.points.map(projectRaw)), ...polygon.map((point) => projectRaw({ ...point, z: toFeet(sampleHeight(grid, (point.x - minX) / spanX, (point.y - minY) / spanY), terrain.vertical_unit) }))];
    const bounds = { minX: Math.min(...rawPoints.map((p) => p.x)), maxX: Math.max(...rawPoints.map((p) => p.x)), minY: Math.min(...rawPoints.map((p) => p.y)), maxY: Math.max(...rawPoints.map((p) => p.y)) };
    const fit = Math.min((size.width - 56) / Math.max(bounds.maxX - bounds.minX, 1), (size.height - 64) / Math.max(bounds.maxY - bounds.minY, 1)) * camera.zoom;
    const offsetX = size.width / 2 - ((bounds.minX + bounds.maxX) / 2) * fit;
    const offsetY = size.height / 2 - ((bounds.minY + bounds.maxY) / 2) * fit;
    const project = (point: Pt & { z: number }) => { const p = projectRaw(point); return { x: offsetX + p.x * fit, y: offsetY + p.y * fit }; };

    triangles.sort((a, b) => b.depth - a.depth);
    for (const triangle of triangles) {
      const points = triangle.points.map(project);
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      context.lineTo(points[1].x, points[1].y);
      context.lineTo(points[2].x, points[2].y);
      context.closePath();
      context.fillStyle = rgbForHeight(triangle.height, minHeight, maxHeight, triangle.light);
      context.fill();
      context.strokeStyle = "rgba(48, 75, 61, 0.22)";
      context.lineWidth = 0.8;
      context.stroke();
    }

    context.beginPath();
    polygon.forEach((point, i) => {
      const z = toFeet(sampleHeight(grid, (point.x - minX) / spanX, (point.y - minY) / spanY), terrain.vertical_unit);
      const projected = project({ ...point, z });
      if (i === 0) context.moveTo(projected.x, projected.y); else context.lineTo(projected.x, projected.y);
    });
    context.closePath();
    context.strokeStyle = "#123d30";
    context.lineWidth = 3;
    context.stroke();

    polygon.forEach((point, i) => {
      const z = toFeet(sampleHeight(grid, (point.x - minX) / spanX, (point.y - minY) / spanY), terrain.vertical_unit);
      const p = project({ ...point, z });
      context.beginPath(); context.arc(p.x, p.y, 10, 0, Math.PI * 2);
      context.fillStyle = "#ffffff"; context.fill(); context.strokeStyle = "#123d30"; context.lineWidth = 2; context.stroke();
      context.fillStyle = "#123d30"; context.font = "bold 10px system-ui"; context.textAlign = "center"; context.textBaseline = "middle";
      context.fillText(String.fromCharCode(65 + (i % 26)), p.x, p.y + 0.5);
    });
  }, [camera, plot, size, terrain]);

  if (!terrain) return null;
  const beginDrag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, camera };
  };
  const drag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragRef.current;
    if (!start) return;
    setCamera({
      ...start.camera,
      yaw: start.camera.yaw + (event.clientX - start.x) * 0.009,
      pitch: Math.max(0.08, Math.min(1.48, start.camera.pitch + (start.y - event.clientY) * 0.008)),
    });
  };
  const stopDrag = () => { dragRef.current = null; };
  const preset = (view: "left" | "right" | "top" | "reset") => {
    if (view === "left") setCamera((current) => ({ ...current, yaw: -Math.PI / 2, pitch: 0.58 }));
    else if (view === "right") setCamera((current) => ({ ...current, yaw: Math.PI / 2, pitch: 0.58 }));
    else if (view === "top") setCamera((current) => ({ ...current, pitch: 1.46 }));
    else setCamera({ yaw: -0.72, pitch: 0.62, zoom: 1 });
  };

  return <section className="overflow-hidden rounded-xl border border-emerald-200 bg-white" aria-label="Interactive 3D terrain view">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 p-3">
      <div>
        <h3 className="text-sm font-bold">Interactive 3D terrain</h3>
        <p className="text-xs text-gray-500">{terrain.title} · elevation shown with 1.35× vertical exaggeration</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(["left", "right", "top", "reset"] as const).map((view) => <button key={view} type="button" onClick={() => preset(view)} className="rounded-md border border-gray-300 px-2.5 py-1 text-xs font-semibold capitalize hover:bg-gray-50">{view === "reset" ? "Reset view" : `${view} view`}</button>)}
      </div>
    </div>
    <canvas ref={canvasRef} className="block h-[360px] w-full cursor-grab touch-none active:cursor-grabbing sm:h-[440px]" aria-label="3D plot terrain. Drag to rotate; use the mouse wheel to zoom." onPointerDown={beginDrag} onPointerMove={drag} onPointerUp={stopDrag} onPointerCancel={stopDrag}
      onWheel={(event) => { event.preventDefault(); setCamera((current) => ({ ...current, zoom: Math.max(0.55, Math.min(2.8, current.zoom * (event.deltaY < 0 ? 1.08 : 0.92))) })); }}
      onKeyDown={(event) => { if (event.key === "ArrowLeft") setCamera((c) => ({ ...c, yaw: c.yaw - 0.15 })); if (event.key === "ArrowRight") setCamera((c) => ({ ...c, yaw: c.yaw + 0.15 })); if (event.key === "+" || event.key === "=") setCamera((c) => ({ ...c, zoom: Math.min(2.8, c.zoom * 1.1) })); if (event.key === "-") setCamera((c) => ({ ...c, zoom: Math.max(0.55, c.zoom * 0.9) })); }} tabIndex={0} />
    <div className="flex flex-wrap justify-between gap-2 border-t border-gray-100 px-3 py-2 text-xs text-gray-500">
      <span>Drag to orbit · scroll or trackpad to zoom · arrow keys also rotate</span>
      <span>Sample elevation: {Math.min(...terrain.elevations.flat()).toFixed(1)}–{Math.max(...terrain.elevations.flat()).toFixed(1)} {terrain.vertical_unit}</span>
    </div>
    {terrain.source === "demo" && <p className="border-t border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-900">Synthetic demo terrain for visualization only. It is not a site survey or a representation of a real property.</p>}
  </section>;
}
