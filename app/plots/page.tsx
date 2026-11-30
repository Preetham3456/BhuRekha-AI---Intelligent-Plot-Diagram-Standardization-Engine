import type { Metadata } from "next";
import Link from "next/link";
import { getSignedInUser } from "../../src/lib/supabase/server";
import RerenderButton from "./RerenderButton";
import { PlotGeometry } from "../../src/lib/schema";
import { analyzePlot } from "../../src/lib/plotAnalysis";
import { AREA_WORD } from "../../src/lib/units";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Saved Plot Library",
  description: "Browse approved plot diagrams and verified records saved to your account.",
};

const svgSrc = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

export default async function PlotsPage() {
  const { supabase } = await getSignedInUser();
  const { data, error } = await supabase
    .from("plots")
    .select("id, verification_state, updated_at, svg_thumbnail, verified_geometry")
    .order("updated_at", { ascending: false });

  return (
    <main className="page-surface">
      <div className="page-container">
        <div className="workflow-heading">
          <div>
            <p className="eyebrow">Private Library</p>
            <h1>Saved plots</h1>
            <p>Approved architectural diagrams and verified plot records stored under your account.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/create" className="button-primary">
              Create new plot <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        <div className="library-bar">
          {error ? (
            <p className="m-0 text-sm text-[var(--muted)]">Saved plot count unavailable.</p>
          ) : (
            <p className="m-0 text-sm text-[var(--muted)]">
              <b className="tabular-nums text-[var(--ink)]">{(data ?? []).length}</b> saved{" "}
              {(data ?? []).length === 1 ? "plot" : "plots"}
            </p>
          )}
          {!error && <RerenderButton />}
        </div>

        {error && (
          <p className="notice notice-danger" role="alert">
            Could not load saved plots. Check the database setup and try again.
          </p>
        )}

        {!error && (data ?? []).length === 0 && (
          <section className="surface-card px-6 py-14 text-center sm:px-10">
            <span
              className="mx-auto grid size-14 place-items-center rounded-2xl bg-[var(--forest-soft)] text-2xl text-[var(--forest)]"
              aria-hidden="true"
            >
              ⌂
            </span>
            <h2 className="section-title mt-4">Your plot library is empty</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">
              Create a diagram in the Studio, verify the measurements, and approve it to save it here.
            </p>
            <Link href="/create" className="button-primary mt-6">
              Create your first plot
            </Link>
          </section>
        )}

        <div className="saved-grid grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map((p) => {
            const g = p.verified_geometry as { plot_number?: string | null; zone?: string } | null;
            const parsed = PlotGeometry.safeParse(p.verified_geometry);
            const analysis = parsed.success ? analyzePlot(parsed.data) : null;
            return (
              <Link key={p.id} href={`/plots/${p.id}`} className="saved-plot-card">
                {p.svg_thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={svgSrc(p.svg_thumbnail)} alt="Plot diagram" className="aspect-[4/3] w-full object-contain p-2" />
                ) : (
                  <div className="flex h-44 items-center justify-center bg-[var(--paper-tint)] text-sm text-[var(--muted)]">
                    No thumbnail
                  </div>
                )}
                <div className="flex flex-1 flex-col justify-between p-4 text-sm">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <p className="m-0 font-bold text-[var(--ink)]">
                        Plot {g?.plot_number || "(no number)"}
                      </p>
                      {analysis?.area && (
                        <span className="tabular-nums text-xs font-semibold text-[var(--forest)]">
                          {analysis.area.value} {AREA_WORD[analysis.area.unit]}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs capitalize text-[var(--muted)]">
                      {(g?.zone ?? "unverified").replace(/_/g, " ")} <span aria-hidden="true">·</span>{" "}
                      <time dateTime={p.updated_at}>{new Date(p.updated_at).toLocaleDateString()}</time>
                    </p>
                  </div>
                  {analysis?.cornerPlot && (
                    <span className="badge badge-warn mt-3 self-start">
                      Corner plot · {analysis.frontages.length} roads
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
