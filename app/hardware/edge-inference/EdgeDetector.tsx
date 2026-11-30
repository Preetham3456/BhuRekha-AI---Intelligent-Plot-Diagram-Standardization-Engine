"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type HardwareInfo = {
  backend: "webgpu" | "cpu-fallback";
  adapterName: string;
  vendor: string;
  architecture: string;
  cores: number;
  deviceMemoryGb: number | null;
  maxBufferMb: number | null;
};

type InferenceMetrics = {
  latencyMs: number;
  fps: number;
  megapixelsPerSec: number;
  vramBufferMb: number;
  width: number;
  height: number;
  edgeDensityPct: number;
  backendUsed: "webgpu" | "cpu-fallback";
  timestamp: number;
};

const SOBEL_WGSL = /* wgsl */ `
struct Params {
  width: u32,
  height: u32,
  threshold: u32,
};

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read> inputPixels: array<u32>;
@group(0) @binding(2) var<storage, read_write> outputPixels: array<u32>;

fn luma(px: u32) -> f32 {
  let r = f32(px & 0xFFu);
  let g = f32((px >> 8u) & 0xFFu);
  let b = f32((px >> 16u) & 0xFFu);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let x = gid.x;
  let y = gid.y;
  if (x >= params.width || y >= params.height) {
    return;
  }
  let idx = y * params.width + x;
  if (x == 0u || y == 0u || x == params.width - 1u || y == params.height - 1u) {
    outputPixels[idx] = 0xFF000000u;
    return;
  }

  let tl = luma(inputPixels[(y - 1u) * params.width + (x - 1u)]);
  let tc = luma(inputPixels[(y - 1u) * params.width + x]);
  let tr = luma(inputPixels[(y - 1u) * params.width + (x + 1u)]);
  let ml = luma(inputPixels[y * params.width + (x - 1u)]);
  let mr = luma(inputPixels[y * params.width + (x + 1u)]);
  let bl = luma(inputPixels[(y + 1u) * params.width + (x - 1u)]);
  let bc = luma(inputPixels[(y + 1u) * params.width + x]);
  let br = luma(inputPixels[(y + 1u) * params.width + (x + 1u)]);

  let gx = -tl + tr - 2.0 * ml + 2.0 * mr - bl + br;
  let gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;
  let mag = u32(clamp(sqrt(gx * gx + gy * gy), 0.0, 255.0));

  if (mag >= params.threshold) {
    // Highlight detected boundary lines in BhuRekha forest-emerald
    outputPixels[idx] = 0xFF5AE68Cu;
  } else {
    outputPixels[idx] = 0xFF151E19u;
  }
}
`;

function runCpuSobel(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  width: number,
  height: number,
  threshold: number,
): number {
  let edgeCount = 0;
  const lumaAt = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        dst[o] = 21;
        dst[o + 1] = 30;
        dst[o + 2] = 25;
        dst[o + 3] = 255;
        continue;
      }
      const gx =
        -lumaAt(x - 1, y - 1) + lumaAt(x + 1, y - 1) -
        2 * lumaAt(x - 1, y) + 2 * lumaAt(x + 1, y) -
        lumaAt(x - 1, y + 1) + lumaAt(x + 1, y + 1);
      const gy =
        -lumaAt(x - 1, y - 1) - 2 * lumaAt(x, y - 1) - lumaAt(x + 1, y - 1) +
        lumaAt(x - 1, y + 1) + 2 * lumaAt(x, y + 1) + lumaAt(x + 1, y + 1);
      const mag = Math.sqrt(gx * gx + gy * gy);
      if (mag >= threshold) {
        edgeCount++;
        dst[o] = 140;
        dst[o + 1] = 230;
        dst[o + 2] = 90;
        dst[o + 3] = 255;
      } else {
        dst[o] = 25;
        dst[o + 1] = 30;
        dst[o + 2] = 21;
        dst[o + 3] = 255;
      }
    }
  }
  return edgeCount;
}

function drawSyntheticSketch(canvas: HTMLCanvasElement) {
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#f7f4ee";
  ctx.fillRect(0, 0, 640, 480);

  // Subtle paper grid
  ctx.strokeStyle = "#e5dfd3";
  ctx.lineWidth = 1;
  for (let x = 0; x < 640; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 480);
    ctx.stroke();
  }
  for (let y = 0; y < 480; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(640, y);
    ctx.stroke();
  }

  // Trapezoid plot boundary
  ctx.strokeStyle = "#16201a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(140, 110);
  ctx.lineTo(480, 130);
  ctx.lineTo(520, 355);
  ctx.lineTo(120, 355);
  ctx.closePath();
  ctx.stroke();

  // Adjoining road
  ctx.fillStyle = "#dcd8cf";
  ctx.fillRect(80, 375, 480, 62);
  ctx.strokeStyle = "#4b524d";
  ctx.lineWidth = 2;
  ctx.strokeRect(80, 375, 480, 62);

  ctx.fillStyle = "#16201a";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("60 ft", 290, 102);
  ctx.fillText("58 ft", 295, 342);
  ctx.fillText("42 ft", 518, 250);
  ctx.fillText("40 ft", 66, 245);
  ctx.fillText("30 FT ROAD", 265, 413);
}

export default function EdgeDetector() {
  const [hw, setHw] = useState<HardwareInfo | null>(null);
  const [threshold, setThreshold] = useState(55);
  const [edgeMode, setEdgeMode] = useState(true);
  const [hasImage, setHasImage] = useState(false);
  const [running, setRunning] = useState(false);
  const [metrics, setMetrics] = useState<InferenceMetrics | null>(null);
  const [history, setHistory] = useState<InferenceMetrics[]>([]);
  const [error, setError] = useState<string | null>(null);

  const srcCanvasRef = useRef<HTMLCanvasElement>(null);
  const outCanvasRef = useRef<HTMLCanvasElement>(null);

  // Probe local GPU / CPU capabilities on mount
  useEffect(() => {
    let active = true;
    async function probe() {
      const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const devMem = typeof navigator !== "undefined" ? ((navigator as any).deviceMemory ?? null) : null;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gpu = typeof navigator !== "undefined" ? (navigator as any).gpu : undefined;
      if (gpu) {
        try {
          const adapter = await gpu.requestAdapter();
          if (adapter && active) {
            const info = adapter.info ?? {};
            setHw({
              backend: "webgpu",
              adapterName: info.description || info.device || "WebGPU Hardware Adapter",
              vendor: info.vendor || "GPU",
              architecture: info.architecture || "unknown",
              cores,
              deviceMemoryGb: devMem,
              maxBufferMb: adapter.limits?.maxBufferSize
                ? Math.round(adapter.limits.maxBufferSize / (1024 * 1024))
                : null,
            });
            return;
          }
        } catch {
          // Fall through to CPU fallback
        }
      }

      if (active) {
        setHw({
          backend: "cpu-fallback",
          adapterName: "CPU 2D Compute Fallback (WebGPU unavailable)",
          vendor: "Browser JS/WASM",
          architecture: "x86/ARM",
          cores,
          deviceMemoryGb: devMem,
          maxBufferMb: null,
        });
      }
    }
    void probe();
    return () => {
      active = false;
    };
  }, []);

  const runInference = useCallback(async () => {
    const srcCanvas = srcCanvasRef.current;
    const outCanvas = outCanvasRef.current;
    if (!srcCanvas || !outCanvas || srcCanvas.width === 0) return;

    setRunning(true);
    setError(null);

    try {
      const width = srcCanvas.width;
      const height = srcCanvas.height;
      outCanvas.width = width;
      outCanvas.height = height;

      const srcCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
      const outCtx = outCanvas.getContext("2d");
      if (!srcCtx || !outCtx) throw new Error("Canvas context unavailable");

      const imageData = srcCtx.getImageData(0, 0, width, height);
      const byteSize = width * height * 4;
      let usedBackend: "webgpu" | "cpu-fallback" = "cpu-fallback";
      let edgeCount = 0;

      const t0 = performance.now();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const gpu = (navigator as any).gpu;
      if (edgeMode && gpu && hw?.backend === "webgpu") {
        try {
          const adapter = await gpu.requestAdapter();
          const device = adapter ? await adapter.requestDevice() : null;
          if (device) {
            // GPUBufferUsage constants: UNIFORM=0x40, STORAGE=0x80, COPY_SRC=0x04, COPY_DST=0x08, MAP_READ=0x01
            const paramsBuf = device.createBuffer({
              size: 16,
              usage: 0x40 | 0x08,
            });
            device.queue.writeBuffer(paramsBuf, 0, new Uint32Array([width, height, threshold, 0]));

            const inputBuf = device.createBuffer({
              size: byteSize,
              usage: 0x80 | 0x08,
            });
            device.queue.writeBuffer(inputBuf, 0, imageData.data.buffer);

            const outputBuf = device.createBuffer({
              size: byteSize,
              usage: 0x80 | 0x04,
            });
            const readBuf = device.createBuffer({
              size: byteSize,
              usage: 0x01 | 0x08,
            });

            const shaderModule = device.createShaderModule({ code: SOBEL_WGSL });
            const pipeline = device.createComputePipeline({
              layout: "auto",
              compute: { module: shaderModule, entryPoint: "main" },
            });
            const bindGroup = device.createBindGroup({
              layout: pipeline.getBindGroupLayout(0),
              entries: [
                { binding: 0, resource: { buffer: paramsBuf } },
                { binding: 1, resource: { buffer: inputBuf } },
                { binding: 2, resource: { buffer: outputBuf } },
              ],
            });

            const encoder = device.createCommandEncoder();
            const pass = encoder.beginComputePass();
            pass.setPipeline(pipeline);
            pass.setBindGroup(0, bindGroup);
            pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
            pass.end();
            encoder.copyBufferToBuffer(outputBuf, 0, readBuf, 0, byteSize);
            device.queue.submit([encoder.finish()]);

            await readBuf.mapAsync(0x01);
            const mapped = new Uint8ClampedArray(readBuf.getMappedRange().slice(0));
            readBuf.unmap();

            for (let i = 0; i < mapped.length; i += 4) {
              if (mapped[i + 1] > 200) edgeCount++;
            }
            outCtx.putImageData(new ImageData(mapped, width, height), 0, 0);
            usedBackend = "webgpu";

            paramsBuf.destroy();
            inputBuf.destroy();
            outputBuf.destroy();
            readBuf.destroy();
          }
        } catch {
          usedBackend = "cpu-fallback";
        }
      }

      if (usedBackend === "cpu-fallback") {
        const dst = new Uint8ClampedArray(byteSize);
        edgeCount = runCpuSobel(imageData.data, dst, width, height, threshold);
        outCtx.putImageData(new ImageData(dst, width, height), 0, 0);
      }

      const latencyMs = Math.max(0.1, Math.round((performance.now() - t0) * 10) / 10);
      const totalPixels = width * height;
      const result: InferenceMetrics = {
        latencyMs,
        fps: Math.min(999, Math.round(1000 / latencyMs)),
        megapixelsPerSec: Math.round(((totalPixels / 1e6) / (latencyMs / 1000)) * 10) / 10,
        vramBufferMb: Math.round(((byteSize * 3) / (1024 * 1024)) * 100) / 100,
        width,
        height,
        edgeDensityPct: Math.round((edgeCount / totalPixels) * 1000) / 10,
        backendUsed: usedBackend,
        timestamp: Date.now(),
      };

      setMetrics(result);
      setHistory((prev) => [result, ...prev].slice(0, 6));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }, [edgeMode, hw, threshold]);

  const loadSample = () => {
    if (!srcCanvasRef.current) return;
    drawSyntheticSketch(srcCanvasRef.current);
    setHasImage(true);
    void runInference();
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !srcCanvasRef.current) return;
    const img = new Image();
    img.onload = () => {
      const canvas = srcCanvasRef.current;
      if (!canvas) return;
      const scale = Math.min(1, 960 / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setHasImage(true);
      URL.revokeObjectURL(img.src);
      void runInference();
    };
    img.src = URL.createObjectURL(file);
  };

  return (
    <div className="space-y-6">
      {/* Hardware Adapter Card */}
      <section className="workspace-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>1. Local Hardware Telemetry</h2>
            <p className="text-sm text-[var(--muted)] mt-1">
              Detected compute device in your browser—zero images leave your machine.
            </p>
          </div>
          <span className={`badge ${hw?.backend === "webgpu" ? "badge-ok" : "badge-warn"}`}>
            {hw ? (hw.backend === "webgpu" ? "WebGPU Active" : "CPU Fallback") : "Probing…"}
          </span>
        </div>

        {hw && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Adapter</p>
              <p className="mt-1 font-semibold text-[var(--ink)] truncate" title={hw.adapterName}>
                {hw.adapterName}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Vendor / Arch</p>
              <p className="mt-1 font-mono font-semibold text-[var(--ink)]">
                {hw.vendor} · {hw.architecture}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">CPU Threads</p>
              <p className="mt-1 font-mono font-semibold tabular-nums text-[var(--ink)]">
                {hw.cores} cores
              </p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Max GPU Buffer</p>
              <p className="mt-1 font-mono font-semibold tabular-nums text-[var(--ink)]">
                {hw.maxBufferMb ? `${hw.maxBufferMb} MB` : hw.deviceMemoryGb ? `${hw.deviceMemoryGb} GB RAM` : "N/A"}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Controls & Input */}
      <section className="workspace-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>2. Local Boundary Edge Detection</h2>
            <p className="text-sm text-[var(--muted)] mt-1">
              Runs a Sobel boundary-contour shader on your GPU (or CPU fallback) to isolate plot lines.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={edgeMode}
              onChange={(e) => setEdgeMode(e.target.checked)}
            />
            Edge Hardware Mode (WebGPU)
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={loadSample} className="button-primary">
            Load Sample Plot Sketch
          </button>
          <label className="button-secondary cursor-pointer">
            Upload Sketch Image
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={handleFile}
            />
          </label>
          <button
            type="button"
            onClick={() => void runInference()}
            disabled={!hasImage || running}
            className="button-secondary"
          >
            {running ? "Running…" : "Re-run Inference"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-3 text-sm font-medium">
            <span>Edge sensitivity threshold: <strong className="font-mono">{threshold}</strong></span>
            <input
              type="range"
              min={20}
              max={150}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </label>
        </div>

        {error && <p className="notice notice-danger text-sm">{error}</p>}

        {/* Side-by-side Canvases */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">
              Input Plot Sketch
            </p>
            <canvas
              ref={srcCanvasRef}
              className="w-full rounded-lg border border-[var(--line)] bg-white"
            />
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-2">
              Detected Boundary Contours
            </p>
            <canvas
              ref={outCanvasRef}
              className="w-full rounded-lg border border-[var(--line)] bg-[#151e19]"
            />
          </div>
        </div>
      </section>

      {/* Live Inference Metrics */}
      {metrics && (
        <section className="workspace-card space-y-4">
          <h2>3. Inference Benchmark</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 text-sm">
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Latency</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums">{metrics.latencyMs} ms</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Throughput</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums">{metrics.fps} FPS</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">VRAM Buffers</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums">{metrics.vramBufferMb} MB</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Edge Density</p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums">{metrics.edgeDensityPct}%</p>
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-3">
              <p className="text-xs font-semibold uppercase text-[var(--muted)]">Backend</p>
              <p className="mt-1 text-sm font-bold font-mono">
                {metrics.backendUsed === "webgpu" ? "WebGPU Shader" : "CPU Fallback"}
              </p>
            </div>
          </div>

          {history.length > 1 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
                Recent Runs
              </p>
              {history.map((h) => (
                <div
                  key={h.timestamp}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs font-mono"
                >
                  <span>{h.width}×{h.height} ({h.backendUsed})</span>
                  <span>{h.latencyMs} ms · {h.fps} FPS · {h.megapixelsPerSec} MP/s</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
