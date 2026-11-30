import { NextResponse } from "next/server";

// Haversine formula — returns distance in metres between two lat/lng points
function haversineMetres(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const R = 6_371_000; // Earth radius in metres
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Initial compass bearing FROM point A TO point B (degrees, 0 = north, clockwise)
function bearingDeg(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// Map a compass bearing to the nearest cardinal direction
function cardinalFromBearing(deg: number): "north" | "south" | "east" | "west" {
  if (deg >= 315 || deg < 45) return "north";
  if (deg >= 45 && deg < 135) return "east";
  if (deg >= 135 && deg < 225) return "south";
  return "west";
}

export type GpsWaypoint = {
  lat: number;
  lng: number;
  label: string; // "NE corner", "NW corner", etc.
  accuracy?: number; // metres
};

export async function POST(req: Request) {
  let body: { waypoints?: unknown; unit?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON body" }, { status: 400 });
  }

  const { waypoints, unit = "m" } = body;

  if (unit !== "m" && unit !== "ft") {
    return NextResponse.json({ ok: false, message: "Unit must be metres (m) or feet (ft)." }, { status: 400 });
  }

  if (!Array.isArray(waypoints) || waypoints.length < 2) {
    return NextResponse.json(
      { ok: false, message: "Need at least 2 GPS waypoints to compute distances." },
      { status: 400 },
    );
  }

  if (waypoints.length > 8) {
    return NextResponse.json(
      { ok: false, message: "Maximum 8 waypoints supported (4-corner plot)." },
      { status: 400 },
    );
  }

  // Validate each waypoint
  const pts: GpsWaypoint[] = [];
  for (const candidate of waypoints) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      return NextResponse.json(
        { ok: false, message: "Each waypoint must be an object with valid coordinates." },
        { status: 400 },
      );
    }
    const pt = candidate as Record<string, unknown>;
    if (
      typeof pt.lat !== "number" || typeof pt.lng !== "number" ||
      pt.lat < -90 || pt.lat > 90 || pt.lng < -180 || pt.lng > 180
    ) {
      return NextResponse.json(
        { ok: false, message: "Each waypoint must have valid lat/lng numbers." },
        { status: 400 },
      );
    }
    if (pt.accuracy !== undefined && (typeof pt.accuracy !== "number" || !Number.isFinite(pt.accuracy) || pt.accuracy < 0)) {
      return NextResponse.json(
        { ok: false, message: "Waypoint accuracy must be a non-negative number." },
        { status: 400 },
      );
    }
    pts.push({
      lat: pt.lat,
      lng: pt.lng,
      accuracy: pt.accuracy as number | undefined,
      label: typeof pt.label === "string" ? pt.label.slice(0, 80) : "",
    });
  }

  // Compute side lengths between consecutive waypoints (closing back to first)
  const sides: {
    from: string;
    to: string;
    metres: number;
    bearing: number;
    cardinal: string;
    midLat: number;
    midLng: number;
  }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const metres = haversineMetres(a.lat, a.lng, b.lat, b.lng);
    const bearing = bearingDeg(a.lat, a.lng, b.lat, b.lng);
    sides.push({
      from: a.label || `P${i + 1}`,
      to: b.label || `P${(i + 1) % pts.length + 1}`,
      metres,
      bearing,
      cardinal: cardinalFromBearing(bearing),
      midLat: (a.lat + b.lat) / 2,
      midLng: (a.lng + b.lng) / 2,
    });
  }

  // Convert metres to feet if needed
  const toUnit = (m: number) => unit === "ft" ? m * 3.28084 : m;
  const round1 = (n: number) => Math.round(n * 10) / 10;

  // Centroid of the plot
  const centroidLat = pts.reduce((a, p) => a + p.lat, 0) / pts.length;
  const centroidLng = pts.reduce((a, p) => a + p.lng, 0) / pts.length;

  // Map each edge to the side of the plot it lies on (north/south/east/west)
  // using its midpoint offset from the plot centroid (works clockwise or counter-clockwise).
  const cardinalMap: Record<string, number> = { north: 0, south: 0, east: 0, west: 0 };
  const cosLat = Math.cos((centroidLat * Math.PI) / 180) || 1;
  for (const s of sides) {
    const dLat = s.midLat - centroidLat;
    const dLng = (s.midLng - centroidLng) * cosLat;
    const sideDir: keyof typeof cardinalMap =
      Math.abs(dLat) >= Math.abs(dLng)
        ? dLat >= 0
          ? "north"
          : "south"
        : dLng >= 0
          ? "east"
          : "west";
    cardinalMap[sideDir] = Math.max(cardinalMap[sideDir], round1(toUnit(s.metres)));
  }

  // Best average accuracy across all waypoints
  const accuracyValues = pts.map((p) => p.accuracy).filter((v): v is number => typeof v === "number");
  const avgAccuracy = accuracyValues.length
    ? Math.round(accuracyValues.reduce((a, b) => a + b, 0) / accuracyValues.length)
    : null;

  // Approximate total perimeter
  const totalMetres = sides.reduce((s, x) => s + x.metres, 0);

  return NextResponse.json({
    ok: true,
    unit,
    sides: cardinalMap,
    details: sides.map((s) => ({
      from: s.from,
      to: s.to,
      metres: round1(s.metres),
      value: round1(toUnit(s.metres)),
      unit,
      bearing: round1(s.bearing),
      cardinal: s.cardinal,
    })),
    meta: {
      waypointCount: pts.length,
      avgAccuracyMetres: avgAccuracy,
      perimeterMetres: round1(totalMetres),
      centroid: { lat: round1(centroidLat * 1e5) / 1e5, lng: round1(centroidLng * 1e5) / 1e5 },
    },
    // Query-string ready for /create page prefill
    queryString: `north=${cardinalMap.north}&south=${cardinalMap.south}&east=${cardinalMap.east}&west=${cardinalMap.west}&unit=${unit}&source=gps`,
  });
}
