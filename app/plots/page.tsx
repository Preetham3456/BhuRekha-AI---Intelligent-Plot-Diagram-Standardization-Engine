import Link from "next/link";
import { getSignedInUser } from "../../src/lib/supabase/server";
import RerenderButton from "./RerenderButton";
import SignOutButton from "../ui/SignOutButton";
import { PlotGeometry } from "../../src/lib/schema";
import { analyzePlot } from "../../src/lib/plotAnalysis";

export const dynamic = "force-dynamic";

const svgSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export default async function PlotsPage() {
  const { supabase } = await getSignedInUser();
  const { data, error } = await supabase
    .from("plots")
    .select("id, verification_state, updated_at, svg_thumbnail, verified_geometry")
    .order("updated_at", { ascending: false });

  return (
    <main className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Saved plots</h1>
          <div className="flex gap-4 text-sm text-gray-500 underline">
            <Link href="/create">New plot</Link>
            <Link href="/">Home</Link>
            <SignOutButton />
          </div>
        </div>
        <RerenderButton />
        {error && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">Could not load saved plots. Check the database setup and try again.</p>}
        {!error && (data ?? []).length === 0 && (
          <section className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
            <h2 className="text-lg font-bold">No saved plots yet</h2>
            <p className="mt-2 text-sm text-gray-600">Create a plot, review the details, and approve it to see it here.</p>
            <Link href="/create" className="mt-4 inline-flex rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white hover:bg-gray-700">
              Create your first plot
            </Link>
          </section>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map((p) => {
            const g = p.verified_geometry as { plot_number?: string | null; zone?: string } | null;
            const parsed = PlotGeometry.safeParse(p.verified_geometry);
            const analysis = parsed.success ? analyzePlot(parsed.data) : null;
            return (
              <Link key={p.id} href={`/plots/${p.id}`}
                className="block overflow-hidden rounded-xl border border-gray-200 bg-white hover:shadow">
                {p.svg_thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={svgSrc(p.svg_thumbnail)} alt="Plot diagram" className="w-full" />
                ) : (
                  <div className="flex h-40 items-center justify-center text-sm text-gray-400">No image</div>
                )}
                <div className="p-3 text-sm">
                  <p className="font-semibold">Plot {g?.plot_number || "(no number)"}</p>
                  <p className="text-xs text-gray-500">
                    {g?.zone ?? "unverified"} <span aria-hidden="true">·</span>{" "}
                    <time dateTime={p.updated_at}>{new Date(p.updated_at).toLocaleDateString()}</time>
                  </p>
                  {analysis?.cornerPlot && <span className="mt-2 inline-flex rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900">Corner plot · {analysis.frontages.length} road sides</span>}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
