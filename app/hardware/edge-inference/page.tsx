import type { Metadata } from "next";
import Link from "next/link";
import EdgeDetector from "./EdgeDetector";

export const metadata: Metadata = {
  title: "Local Boundary Detection",
  description:
    "Run local boundary-detection shaders on your PC GPU via WebGPU with live latency, FPS, and VRAM buffer telemetry.",
};

export default function EdgeInferencePage() {
  return (
    <main className="page-surface hardware-page">
      <div className="page-container">
        <div className="mb-8">
          <p className="eyebrow mb-2">Survey &amp; Field Tools · Local Processing</p>
          <h1 className="page-heading">Local Boundary Detection</h1>
          <p className="page-intro">
            Pre-process plot sketches and detect boundary contours locally on your PC&apos;s GPU
            using WebGPU compute shaders—with live latency, FPS, and buffer telemetry.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 items-center">
            <Link href="/hardware" className="text-link text-sm">
              ← Survey &amp; Field Tools
            </Link>
            <span className="text-[var(--muted)] text-sm">·</span>
            <Link href="/create" className="text-link text-sm">
              Plot Studio ↗
            </Link>
          </div>
        </div>

        <EdgeDetector />
      </div>
    </main>
  );
}
