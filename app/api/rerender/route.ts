import { NextResponse } from "next/server";
import { getSignedInUser } from "../../../src/lib/supabase/server";
import { PlotGeometry } from "../../../src/lib/schema";
import { renderAndStore } from "../../../src/lib/renderAssets";

export async function POST() {
  const { supabase, user } = await getSignedInUser();
  if (!user) return NextResponse.json({ ok: false, message: "Sign in to re-render plots." }, { status: 401 });
  const { data, error } = await supabase.from("plots").select("id, verified_geometry");
  if (error) {
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }

  let done = 0;
  const failed: { id: string; reason: string }[] = [];

  for (const row of data ?? []) {
    const parsed = PlotGeometry.safeParse(row.verified_geometry);
    if (!parsed.success) {
      failed.push({ id: row.id, reason: "Stored data does not match the schema" });
      continue;
    }
    try {
      await renderAndStore(supabase, row.id, parsed.data, "current");
      done++;
    } catch (e) {
      failed.push({ id: row.id, reason: String(e) });
    }
  }
  return NextResponse.json({ ok: true, total: data?.length ?? 0, done, failed });
}
