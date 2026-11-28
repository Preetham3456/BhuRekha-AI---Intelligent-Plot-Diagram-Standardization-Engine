import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about BhuRekha AI — turning handwritten plot measurements, sale deeds, and survey sketches into verified architectural diagrams.",
};

const PILLARS = [
  {
    title: "Verification before export",
    desc: "AI extracts only what is clearly visible on a sketch or deed. Missing or uncertain figures stay flagged until you review and confirm them.",
  },
  {
    title: "Built for land workflows",
    desc: "Designed for real estate brokers, developers, and surveyors who need standardized plot plans with frontage, area, road orientation, and corner detection.",
  },
  {
    title: "Production-ready outputs",
    desc: "Export clean SVG and high-resolution PNG listing sheets alongside layered CAD DXF files ready for AutoCAD and drafting tools.",
  },
];

export default function AboutPage() {
  return (
    <main className="page-surface">
      <div className="page-container-narrow space-y-8">
        <section className="surface-card surface-card-raised p-6 sm:p-10">

          {/* Logo — centred, with breathing room below */}
          <div className="flex justify-center mb-10">
            <div className="home-brand-showcase">
              <Image
                src="/logo-v2.png"
                alt="BhuRekha AI — From Sketch to Structure"
                width={752}
                height={457}
                className="home-brand-showcase-img"
                priority
              />
            </div>
          </div>

          {/* Page heading, clearly separated from logo */}
          <p className="eyebrow">About BhuRekha AI</p>
          <h1 className="page-heading mt-3">From sketch to structure, with every figure verified.</h1>

          <div className="prose mt-6">
            <p>
              <strong>BhuRekha AI</strong> is an architectural plot diagram studio built to turn rough hand-drawn
              sketches, sale deed descriptions, and multi-parcel survey sheets into standardized, presentation-grade
              land diagrams.
            </p>
            <p>
              Land listings often rely on hard-to-read photos or inconsistent drawings. BhuRekha AI bridges that gap by
              combining structured AI extraction with deterministic geometry calculations and human-in-the-loop review —
              so nothing is guessed and every approved diagram is backed by your confirmed measurements.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {PILLARS.map((item) => (
              <article key={item.title} className="rounded-xl border border-[var(--line)] bg-[var(--paper-tint)] p-4">
                <h2 className="text-[15px] font-bold text-[var(--ink)]">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{item.desc}</p>
              </article>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3 border-t border-[var(--line)] pt-6">
            <Link href="/create" className="button-primary">
              Open Plot Studio <span aria-hidden="true">→</span>
            </Link>
            <Link href="/privacy" className="button-secondary">
              Document privacy
            </Link>
          </div>

        </section>
      </div>
    </main>
  );
}
