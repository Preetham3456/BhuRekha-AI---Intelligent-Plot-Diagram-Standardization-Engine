import Image from "next/image";
import Link from "next/link";

function PlotSheet() {
  return (
    <div className="home-art" aria-label="Illustrative property plan sheet">
      <div className="plan-sheet">
        <div className="plan-sheet-head">
          <div>
            <div className="plan-sheet-brand">BhuRekha AI · Land Plan</div>
            <div className="plan-sheet-meta">VERIFIED LISTING DIAGRAM · SAMPLE</div>
          </div>
          <span className="plan-sheet-stamp">REVIEWED</span>
        </div>
        <div className="plan-sheet-body">
          <svg
            className="plan-drawing"
            viewBox="0 0 300 270"
            fill="none"
            role="img"
            aria-label="A surveyed plot outline with dimensions"
          >
            <path className="parcel" d="m72 201 31-130 123 27 16 120-170-17Z" />
            <path className="dimension" d="M60 201h-23m210 17h21M103 58V43m123 46 9-15" />
            <path
              className="dimension"
              d="m37 201 6-3v6l-6-3Zm231 17-6-3v6l6-3Zm-165-175 3 6h-6l3-6Zm13 0 3 6h-6l3-6Z"
              fill="#8d867a"
            />
            <circle className="dot" cx="72" cy="201" r="4" />
            <circle className="dot" cx="103" cy="71" r="4" />
            <circle className="dot" cx="226" cy="98" r="4" />
            <circle className="dot" cx="242" cy="218" r="4" />
            <text x="114" y="143">PLOT 24</text>
            <text x="116" y="158" className="minor">RESIDENTIAL</text>
            <text x="92" y="191" className="minor">58 FT</text>
            <text x="182" y="84" className="minor">42 FT</text>
            <text x="15" y="17" className="minor">N</text>
            <path d="M20 25v16m0-16-4 6m4-6 4 6" stroke="#163a2e" strokeWidth="1.5" />
          </svg>
          <div className="plan-sheet-stats">
            <div>
              <span className="plan-stat-label">Plot area</span>
              <span className="plan-stat-value tabular-nums">486 sq yd</span>
            </div>
            <div>
              <span className="plan-stat-label">Frontage</span>
              <span className="plan-stat-value tabular-nums">58 ft</span>
            </div>
            <div>
              <span className="plan-stat-label">Plot type</span>
              <span className="plan-stat-value">Single road</span>
            </div>
          </div>
        </div>
        <div className="plan-sheet-foot">
          <span>Illustrative geometry · local coordinates</span>
          <span>24 / 01</span>
        </div>
      </div>
      <div className="art-note">
        <span aria-hidden="true">✓</span>
        <span>SVG · PNG · CAD DXF</span>
      </div>
    </div>
  );
}

const CAPABILITIES = [
  {
    title: "Measured drawings",
    desc: "Triangles and four-sided plots, with automatic area, frontage, and corner detection from your dimensions.",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="size-4.5" aria-hidden="true">
        <path d="M3 15.5 7 4.5l9.5 3.5L13 17 3 15.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "AI sketch reading",
    desc: "Rough sketches, sale deeds, and multi-parcel survey sheets start a structured draft without guessing missing figures.",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="size-4.5" aria-hidden="true">
        <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 14.5v-9Z" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 8h6M7 11.5h3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    title: "Listing & CAD exports",
    desc: "Export a clean listing thumbnail, a full technical sheet, or an editable layered DXF file for CAD workflows.",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="size-4.5" aria-hidden="true">
        <path d="M10 3.5v9m0 0-3.5-3.5M10 12.5l3.5-3.5M4 15.5h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    title: "Private versioned library",
    desc: "Every account stores its own approved plots, edit history, and re-rendered diagrams securely.",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" className="size-4.5" aria-hidden="true">
        <rect x="4" y="4" width="12" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7.5 10h5M10 7.5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function Home() {
  return (
    <main className="home-page page-surface">
      <div className="home-container">
        <section className="home-hero">
          <div className="home-copy">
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
            <p className="eyebrow">Architectural plot diagrams for serious listings</p>
            <h1 className="home-title">
              Show the land <em>before the visit.</em>
            </h1>
            <p className="home-description">
              Turn handwritten measurements, sale deeds, or survey sketches into verified plot diagrams. Review every figure before locking and exporting.
            </p>
            <div className="home-actions">
              <Link href="/create" className="button-primary">
                Open Plot Studio <span aria-hidden="true">→</span>
              </Link>
              <Link href="/plots" className="button-secondary">
                Browse saved library
              </Link>
            </div>
            <p className="home-trust-line">
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="m5 10 3.1 3.1L15.5 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.2" />
              </svg>
              <span>AI extracts only what is visible. Nothing is treated as final until you confirm it.</span>
            </p>
          </div>
          <PlotSheet />
        </section>

        <section className="home-proof" aria-label="How BhuRekha AI works">
          <article className="proof-item">
            <span className="proof-number">01 · INPUT</span>
            <h2 className="proof-title">Enter or upload</h2>
            <p className="proof-copy">Type the sides you know, or upload a sketch, sale deed, or survey image to draft automatically.</p>
          </article>
          <article className="proof-item">
            <span className="proof-number">02 · VERIFY</span>
            <h2 className="proof-title">Review every figure</h2>
            <p className="proof-copy">Low-confidence and missing fields stay highlighted. Drag corners or edit numbers before approval.</p>
          </article>
          <article className="proof-item">
            <span className="proof-number">03 · EXPORT</span>
            <h2 className="proof-title">Save &amp; share</h2>
            <p className="proof-copy">Lock the verified record to your library and export crisp SVG, PNG, and layered CAD DXF files.</p>
          </article>
        </section>

        <section className="home-capabilities" aria-label="What the studio includes">
          <div>
            <p className="eyebrow">The working set</p>
            <h2>A focused studio for the whole plot.</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">
              Built for land brokers, developers, and surveyors who need clean, trustworthy visuals on desktop and mobile.
            </p>
          </div>
          <div className="capability-list">
            {CAPABILITIES.map((cap) => (
              <article key={cap.title} className="capability">
                <span className="capability-icon">{cap.icon}</span>
                <strong>{cap.title}</strong>
                <p>{cap.desc}</p>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className="home-close">
        <div className="home-close-inner">
          <div>
            <h2>Begin with the plot in front of you.</h2>
            <p>Unknown details stay unverified until someone checks them.</p>
          </div>
          <div className="home-actions mt-0">
            <Link href="/create" className="button-primary">Start a plot</Link>
            <Link href="/privacy" className="button-secondary">How uploads are handled</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
