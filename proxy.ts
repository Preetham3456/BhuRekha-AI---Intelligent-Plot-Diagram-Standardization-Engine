import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return response;

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isApi = path.startsWith("/api/");
  // Wokwi devices post telemetry directly to this endpoint without a browser session.
  const isWokwiTelemetryWebhook = path === "/api/hardware/wokwi-webhook" && request.method === "POST";
  const isPublic =
    path === "/" ||
    path === "/privacy" ||
    path === "/about" ||
    path === "/login" ||
    path === "/signup" ||
    path === "/auth/callback" ||
    isWokwiTelemetryWebhook;

  if (!user && !isPublic) {
    if (isApi) return NextResponse.json({ ok: false, message: "Sign in to continue." }, { status: 401 });
    const destination = request.nextUrl.clone();
    destination.pathname = "/login";
    destination.searchParams.set("next", path);
    return NextResponse.redirect(destination);
  }
  if (user && (path === "/login" || path === "/signup")) {
    const destination = request.nextUrl.clone();
    destination.pathname = "/create";
    destination.search = "";
    return NextResponse.redirect(destination);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"] };
