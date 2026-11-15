import Link from "next/link";
import { supabaseAdmin as supabase } from "../../src/lib/dbAdmin";
import RerenderButton from "./RerenderButton";

export const dynamic = "force-dynamic";

const svgSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export default async function PlotsPage() {
  const { data, error } = await supabase
    .from("plots")
    .select("id, verification_state, updated_at, svg_thumbnail, verified_geometry")
    .order("updated_at", { ascending: false });

  return (
    <main className="min-h-screen bg-gray-50 p-4 text-gray-900 md:p-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Saved plots</h1>
          <div className="flex gap-4 text-sm text-gray-500 underline">
            <Link href="/create">New plot</Link>
            <Link href="/">Home</Link>
          </div>
        </div>
        <RerenderButton />
        {error && <p className="text-red-700">Could not load plots: {error.message}</p>}
        {!error && (data ?? []).length === 0 && (
          <p className="text-gray-500">Nothing saved yet. Approve a plot on the Create page first.</p>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map((p) => {
            const g = p.verified_geometry as { plot_number?: string | null; zone?: string } | null;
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
                    {g?.zone ?? "unverified"} · {new Date(p.updated_at).toLocaleString()}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}