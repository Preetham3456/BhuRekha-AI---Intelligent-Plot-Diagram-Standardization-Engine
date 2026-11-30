import { NextResponse } from "next/server";
import { getSignedInUser } from "../../../../../src/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LABELS: Record<string, string> = {
  "start-nw-corner": "Start / NW corner",
  "ne-corner": "NE corner",
  "se-corner": "SE corner",
  "sw-corner": "SW corner",
  "site-photo": "Site photo",
};
const SLUGS = Object.fromEntries(Object.entries(LABELS).map(([slug, label]) => [label, slug]));
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type Context = { params: Promise<{ id: string }> };

async function ownedPlot(id: string) {
  if (!UUID.test(id)) return { response: NextResponse.json({ ok: false, message: "Invalid plot id." }, { status: 400 }) };
  const { supabase, user } = await getSignedInUser();
  if (!user) return { response: NextResponse.json({ ok: false, message: "Sign in to save survey photos with a plot." }, { status: 401 }) };
  const { data: plot, error } = await supabase.from("plots").select("id").eq("id", id).maybeSingle();
  if (error || !plot) return { response: NextResponse.json({ ok: false, message: "Plot not found in your account." }, { status: 404 }) };
  return { supabase, plot };
}

export async function POST(request: Request, { params }: Context) {
  const { id } = await params;
  const access = await ownedPlot(id);
  if ("response" in access) return access.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid photo upload." }, { status: 400 });
  }
  const photo = form.get("photo");
  const photoId = form.get("photoId");
  const label = form.get("label");
  if (typeof File === "undefined" || !(photo instanceof File) || typeof photoId !== "string" || !UUID.test(photoId) || typeof label !== "string" || !Object.hasOwn(SLUGS, label)) {
    return NextResponse.json({ ok: false, message: "Photo, photo id, or corner label is invalid." }, { status: 400 });
  }
  const extension = EXTENSIONS[photo.type];
  if (!extension) return NextResponse.json({ ok: false, message: "Use a JPG, PNG, or WebP photo." }, { status: 400 });
  if (photo.size === 0 || photo.size > 3 * 1024 * 1024) {
    return NextResponse.json({ ok: false, message: "Each prepared photo must be smaller than 3 MB." }, { status: 413 });
  }

  const path = `${id}/photos/${photoId}-${SLUGS[label]}.${extension}`;
  const { error } = await access.supabase.storage.from("renders").upload(path, photo, {
    contentType: photo.type,
    upsert: true,
  });
  if (error) {
    console.error("Saving survey photo failed", error);
    return NextResponse.json({ ok: false, message: "Could not store this photo. Check your storage setup and try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const access = await ownedPlot(id);
  if ("response" in access) return access.response;

  const { data: files, error } = await access.supabase.storage.from("renders").list(`${id}/photos`, {
    limit: 100,
    sortBy: { column: "name", order: "asc" },
  });
  if (error) {
    console.error("Reading saved survey photos failed", error);
    return NextResponse.json({ ok: false, message: "Could not load the saved site photos." }, { status: 500 });
  }

  const photos = await Promise.all((files ?? []).filter((file) => file.id).map(async (file) => {
    const path = `${id}/photos/${file.name}`;
    const slug = file.name.slice(37).replace(/\.[^.]+$/, "");
    const { data, error: signedError } = await access.supabase.storage.from("renders").createSignedUrl(path, 3600);
    if (signedError || !data) return null;
    return { path, label: LABELS[slug] ?? "Site photo", url: data.signedUrl };
  }));
  return NextResponse.json({ ok: true, photos: photos.filter((photo) => photo !== null) });
}
