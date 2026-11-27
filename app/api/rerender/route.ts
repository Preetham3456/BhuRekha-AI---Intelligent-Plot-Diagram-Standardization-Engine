import { NextResponse } from "next/server";
import { getSignedInUser } from "../../../src/lib/supabase/server";
import { PlotGeometry } from "../../../src/lib/schema";
import { renderAndStore } from "../../../src/lib/renderAssets";
import { styleV2 } from "../../../src/design/styleV2";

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
      const upgraded = { ...parsed.data, style_version: styleV2.version };
      await renderAndStore(supabase, row.id, upgraded, "current");
      const { error: updateError } = await supabase
        .from("plots")
        .update({ style_version: styleV2.version, verified_geometry: upgraded })
        .eq("id", row.id);
      if (updateError) throw new Error(updateError.message);
      done++;
    } catch (e) {
      failed.push({ id: row.id, reason: String(e) });
    }
  }
  return NextResponse.json({ ok: true, total: data?.length ?? 0, done, failed });
}
