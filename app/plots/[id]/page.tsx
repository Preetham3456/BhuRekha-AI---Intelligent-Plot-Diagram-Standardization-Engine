import type { Metadata } from "next";
import Link from "next/link";
import { getSignedInUser } from "../../../src/lib/supabase/server";
import DownloadDxfButton from "../../ui/DownloadDxfButton";
import TerrainViewer from "../../create/TerrainViewer";
import { PlotGeometry } from "../../../src/lib/schema";
import { analyzePlot } from "../../../src/lib/plotAnalysis";
import { AREA_WORD } from "../../../src/lib/units";
import { fmtLength } from "../../../src/lib/format";
import SavedSitePhotos from "../SavedSitePhotos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Saved Plot",
  description: "View a saved plot record, technical drawing, and version history.",
};

const svgSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export default async function PlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getSignedInUser();

  const { data: plot, error } = await supabase
    .from("plots")
    .select("id, verification_state, style_version, svg_thumbnail, svg_detailed, verified_geometry, updated_at")
    .eq("id", id)
    .maybeSingle();

  const { data: versions } = await supabase
    .from("plot_versions")
    .select("version, created_at")
    .eq("plot_id", id)
    .order("version", { ascending: false });

  const geometry = plot ? PlotGeometry.safeParse(plot.verified_geometry) : null;
  const analysis = geometry?.success ? analyzePlot(geometry.data) : null;
  const plotNum = geometry?.success ? geometry.data.plot_number : null;

  return (
    <main className="page-surface">
      <div className="page-container-narrow">
        <div className="workflow-heading">
          <div>
            <p className="eyebrow">Saved Library / Plot Record</p>
            <h1>{plotNum ? `Plot ${plotNum}` : "Plot details"}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/plots" className="button-secondary">
              ← All saved plots
            </Link>
          </div>
        </div>

        {error && (
          <p className="notice notice-danger" role="alert">
            Could not load this plot. Check the database setup and try again.
          </p>
        )}

        {!error && !plot && (
          <section className="surface-card p-6 sm:p-8">
            <h2 className="section-title">Plot not found</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              The link may be expired, or this plot may have been removed from your account.
            </p>
            <Link href="/plots" className="button-secondary mt-5">
              Browse saved plots
            </Link>
          </section>
        )}

        {plot && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
              <span className="badge badge-ok capitalize">{plot.verification_state}</span>
              <span className="badge badge-muted">Style {plot.style_version}</span>
              <span>
                Updated <time dateTime={plot.updated_at}>{new Date(plot.updated_at).toLocaleString()}</time>
              </span>
            </div>

            {analysis && (
              <section className="analysis-card" aria-label="Automatic plot analysis">
                <h2>Automatic plot analysis</h2>
                <div className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
                  <div>
                    <p className="analysis-kicker">Area from geometry</p>
                    <p className="mt-1 font-semibold tabular-nums">
                      {analysis.area ? `${analysis.area.value} ${AREA_WORD[analysis.area.unit]}` : "Unavailable"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      {analysis.area?.quality === "exact"
                        ? "Derived from exact dimensions"
                        : analysis.area
                          ? "Estimated from representative shape"
                          : "Check boundary dimensions"}
                    </p>
                  </div>
                  <div>
                    <p className="analysis-kicker">Road frontage</p>
                    {analysis.frontages.length ? (
                      <ul className="mt-1 space-y-0.5">
                        {analysis.frontages.map((frontage) => (
                          <li key={frontage.side} className="capitalize">
                            <b>{frontage.side}:</b> {fmtLength(frontage.length, frontage.unit)}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-xs text-[var(--muted)]">No road sides marked</p>
                    )}
                  </div>
                  <div>
                    <p className="analysis-kicker">Plot type</p>
                    <p className="mt-1 font-semibold">{analysis.plotType}</p>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">Detected from adjoining road sides</p>
                  </div>
                </div>
              </section>
            )}

            {geometry?.success && geometry.data.terrain_data && <TerrainViewer plot={geometry.data} />}

            <section className="surface-card p-5 sm:p-6">
              <h2 className="section-title">CAD export</h2>
              <p className="mt-1.5 mb-3 text-xs leading-relaxed text-[var(--muted)]">
                Editable DXF layers use local feet coordinates. Marked{" "}
                {plot.verified_geometry?.geometry_mode === "exact"
                  ? "exact dimensional geometry"
                  : "representative geometry, not to scale"}
                ; not georeferenced.
              </p>
              <DownloadDxfButton plot={plot.verified_geometry} />
            </section>

            {plot.svg_thumbnail && (
              <div className="surface-card overflow-hidden p-5 sm:p-6">
                <h2 className="section-title mb-3">Listing preview</h2>
                <div className="plotbox p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={svgSrc(plot.svg_thumbnail)} alt="Thumbnail diagram" className="mx-auto w-full max-w-xl" />
                </div>
              </div>
            )}

            {plot.svg_detailed && (
              <div className="surface-card overflow-hidden p-5 sm:p-6">
                <h2 className="section-title mb-3">Technical drawing</h2>
                <div className="plotbox p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={svgSrc(plot.svg_detailed)} alt="Detailed diagram" className="w-full" />
                </div>
              </div>
            )}

            <SavedSitePhotos plotId={id} />

            <div className="surface-card p-5 sm:p-6">
              <h2 className="section-title mb-3">Version history</h2>
              {(versions ?? []).length === 0 ? (
                <p className="text-sm text-[var(--muted)]">No version history is available.</p>
              ) : (
                <ol className="space-y-1.5 text-sm text-[var(--ink-soft)]">
                  {(versions ?? []).map((v) => (
                    <li key={v.version} className="flex items-center gap-2">
                      <span className="badge badge-muted tabular-nums">v{v.version}</span>
                      <time dateTime={v.created_at}>{new Date(v.created_at).toLocaleString()}</time>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
