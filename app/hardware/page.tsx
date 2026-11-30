import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Survey & Field Tools",
  description:
    "Survey plot boundaries, process imagery locally, and test field sensor workflows with BhuRekha AI.",
};

const TOOLS = [
  {
    href: "/hardware/gps-survey",
    number: "01",
    title: "GPS Boundary Survey",
    desc: "Walk the plot boundary with your phone, mark each corner, and calculate side lengths from GPS readings.",
    details: ["GPS corner marking", "Compass bearings", "Photos tagged to corners"],
  },
  {
    href: "/hardware/edge-inference",
    number: "02",
    title: "Local Boundary Detection",
    desc: "Explore local boundary detection using your computer’s GPU, with a CPU fallback when WebGPU is unavailable.",
    details: ["Local contour detection", "GPU and CPU processing", "Latency and FPS readings"],
  },
  {
    href: "/hardware/simulator",
    number: "03",
    title: "Sensor & Telemetry Testing",
    desc: "Try GPS and drone telemetry workflows with virtual devices and sample NMEA streams.",
    details: ["ESP32 and GPS", "ArduPilot SITL", "NMEA 0183 replay"],
  },
];

export default function HardwareHubPage() {
  return (
    <main className="page-surface hardware-page">
      <div className="page-container">
        <header className="mb-8">
          <p className="eyebrow mb-2">BhuRekha AI · Fieldwork</p>
          <h1 className="page-heading">Survey &amp; Field Tools</h1>
          <p className="page-intro">
            Survey plot boundaries, explore local image processing, or test sensor
            workflows with virtual hardware.
          </p>
        </header>

        <section className="grid items-stretch gap-4 md:grid-cols-3" aria-label="Survey and field tools">
          {TOOLS.map((tool) => (
            <article
              key={tool.href}
              className="surface-card flex h-full flex-col p-6"
            >
              <p className="eyebrow mb-3">{tool.number} · Field tool</p>
              <h2 className="section-title min-h-[3.25rem]">{tool.title}</h2>
              <p className="mt-3 min-h-[4.5rem] text-sm leading-6 text-[var(--muted)]">
                {tool.desc}
              </p>

              <ul className="mt-auto space-y-2 border-t border-[var(--line)] pt-4 text-sm text-[var(--ink-soft)]">
                {tool.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>

              <div className="mt-6">
                <Link href={tool.href} className="button-secondary w-full">
                  Open <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>
          ))}
        </section>

        <p className="mt-4 text-sm text-[var(--muted)]">
          Survey readings can be sent to the Plot Studio for diagram creation.
        </p>

      </div>
    </main>
  );
}
