import type { SupabaseClient } from "@supabase/supabase-js";
import { Resvg } from "@resvg/resvg-js";
import { renderPlot } from "./render/renderPlot";
import { styleV2 } from "../design/styleV2";
import type { PlotGeometry } from "./schema";

const MODES = ["thumbnail", "detailed"] as const;

export async function renderAndStore(
  client: SupabaseClient,
  plotId: string,
  plot: PlotGeometry,
  version: number | string
) {
  const svgs: Record<string, string> = {};
  const urls: Record<string, string> = {};

  for (const mode of MODES) {
    const svg = renderPlot(plot, { mode });
    svgs[mode] = svg;

    const png = new Resvg(svg, {
      fitTo: { mode: "width", value: styleV2.canvas[mode].w * 2 },
      font: { loadSystemFonts: true, defaultFontFamily: "Arial" },
    })
      .render()
      .asPng();

    const base =
      typeof version === "number" ? `${plotId}/v${version}/${mode}` : `${plotId}/${version}/${mode}`;
    const overwrite = typeof version === "string";
    const files = [
      { path: `${base}.svg`, body: Buffer.from(svg), type: "image/svg+xml" },
      { path: `${base}.png`, body: Buffer.from(png), type: "image/png" },
    ];
    for (const f of files) {
      const { error } = await client.storage
        .from("renders")
        .upload(f.path, f.body, { contentType: f.type, upsert: overwrite });
      if (error) throw new Error(`Upload ${f.path}: ${error.message}`);
    }
    const { data: signed, error: signedError } = await client.storage.from("renders").createSignedUrl(`${base}.png`, 3600);
    if (signedError || !signed) throw new Error(`Could not create render link: ${signedError?.message ?? "unknown error"}`);
    urls[mode] = signed.signedUrl;
  }

  const { error } = await client
    .from("plots")
    .update({ svg_thumbnail: svgs.thumbnail, svg_detailed: svgs.detailed, updated_at: new Date().toISOString() })
    .eq("id", plotId);
  if (error) throw new Error(error.message);

  return { thumbnailPng: urls.thumbnail, detailedPng: urls.detailed };
}
