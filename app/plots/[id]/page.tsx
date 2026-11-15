import Link from "next/link";
import { supabaseAdmin as supabase } from "../../../src/lib/dbAdmin";

export const dynamic = "force-dynamic";

const svgSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export default async function PlotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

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

  return (
    <main className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-6">
      <div className="mx-auto max-w-4xl">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Saved plot</h1>
          <Link href="/plots" className="text-sm text-gray-500 underline">All plots</Link>
        </div>

        {error && <p className="text-red-700">Could not load: {error.message}</p>}
        {!error && !plot && <p className="text-gray-500">Plot not found.</p>}

        {plot && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              State: <b>{plot.verification_state}</b> · Style {plot.style_version} · Updated{" "}
              {new Date(plot.updated_at).toLocaleString()}
            </p>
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
              <ul className="text-sm">
                {(versions ?? []).map((v) => (
                  <li key={v.version}>Version {v.version}: {new Date(v.created_at).toLocaleString()}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}