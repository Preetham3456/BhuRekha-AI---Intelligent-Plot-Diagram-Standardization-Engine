import Link from "next/link";
import { getSignedInUser } from "../../../src/lib/supabase/server";
import SignOutButton from "../../ui/SignOutButton";
import DownloadDxfButton from "../../ui/DownloadDxfButton";
import TerrainViewer from "../../create/TerrainViewer";
import { PlotGeometry } from "../../../src/lib/schema";
import { analyzePlot } from "../../../src/lib/plotAnalysis";
import { AREA_WORD } from "../../../src/lib/units";
import { fmtLength } from "../../../src/lib/format";

export const dynamic = "force-dynamic";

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

  return (
    <main className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Saved plot</h1>
          <Link href="/plots" className="text-sm text-gray-500 underline">All plots</Link>
          <SignOutButton />
        </div>

        {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">Could not load this plot. Check the database setup and try again.</p>}
        {!error && !plot && (
          <section className="rounded-xl border border-gray-200 bg-white p-6">
            <h2 className="text-lg font-bold">Plot not found</h2>
            <p className="mt-2 text-sm text-gray-600">The link may be old, or this plot may have been removed.</p>
            <Link href="/plots" className="mt-4 inline-flex rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold hover:bg-gray-50">
              Browse saved plots
            </Link>
          </section>
        )}

        {plot && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              State: <b>{plot.verification_state}</b> <span aria-hidden="true">·</span> Style {plot.style_version} <span aria-hidden="true">·</span> Updated{" "}
              <time dateTime={plot.updated_at}>{new Date(plot.updated_at).toLocaleString()}</time>
            </p>
            {analysis && <section className="rounded-xl border border-blue-200 bg-blue-50/60 p-4" aria-label="Automatic plot analysis">
              <h2 className="text-sm font-bold text-blue-950">Automatic plot analysis</h2>
              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-blue-800">Area from geometry</p><p className="mt-1 font-semibold">{analysis.area ? `${analysis.area.value} ${AREA_WORD[analysis.area.unit]}` : "Unavailable"}</p><p className="text-xs text-gray-500">{analysis.area?.quality === "exact" ? "Derived from exact dimensions" : analysis.area ? "Estimated from representative geometry" : "Check boundary dimensions"}</p></div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-blue-800">Road frontage</p>{analysis.frontages.length ? <ul className="mt-1 space-y-0.5">{analysis.frontages.map((frontage) => <li key={frontage.side} className="capitalize">{frontage.side}: {fmtLength(frontage.length, frontage.unit)}</li>)}</ul> : <p className="mt-1 text-gray-600">No road sides marked</p>}</div>
                <div><p className="text-xs font-semibold uppercase tracking-wide text-blue-800">Plot type</p><p className="mt-1 font-semibold">{analysis.plotType}</p><p className="text-xs text-gray-500">Detected from adjoining marked road sides</p></div>
              </div>
            </section>}
            {geometry?.success && geometry.data.terrain_data && <TerrainViewer plot={geometry.data} />}
            <section className="rounded-xl border border-blue-200 bg-white p-4">
              <h2 className="text-sm font-bold">CAD drawing</h2>
              <p className="my-2 text-xs text-gray-600">Editable DXF layers use local feet coordinates. This plot is marked {plot.verified_geometry?.geometry_mode === "exact" ? "exact dimensional geometry" : "representative geometry, not to scale"}; it is not georeferenced.</p>
              <DownloadDxfButton plot={plot.verified_geometry} />
            </section>
            {plot.svg_thumbnail && (
              <div className="rounded-xl border border-gray-200 bg-white p-3">
                <h2 className="mb-2 text-sm font-bold">Thumbnail</h2>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={svgSrc(plot.svg_thumbnail)} alt="Thumbnail diagram" className="w-full max-w-xl" />
              </div>
            )}
            {plot.svg_detailed && (
              <div className="rounded-xl border border-gray-200 bg-white p-3">
                <h2 className="mb-2 text-sm font-bold">Detailed</h2>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={svgSrc(plot.svg_detailed)} alt="Detailed diagram" className="w-full" />
              </div>
            )}
            <div className="rounded-xl border border-gray-200 bg-white p-3">
              <h2 className="mb-2 text-sm font-bold">Versions</h2>
              {(versions ?? []).length === 0 ? (
                <p className="text-sm text-gray-500">No version history is available.</p>
              ) : (
                <ol className="space-y-1 text-sm">
                  {(versions ?? []).map((v) => (
                    <li key={v.version}>Version {v.version}: <time dateTime={v.created_at}>{new Date(v.created_at).toLocaleString()}</time></li>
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
