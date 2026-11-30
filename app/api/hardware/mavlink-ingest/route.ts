import { NextResponse } from "next/server";
import {
  appendHardwareTelemetry,
  clearHardwareTelemetry,
  isHardwareSessionId,
  readHardwareTelemetry,
} from "../../../../src/lib/hardware-telemetry";

export type MavlinkPacket = {
  id: string;
  lat: number;
  lng: number;
  alt: number;
  relativeAlt: number;
  heading: number;
  groundspeed: number;
  batteryPct: number;
  mode: string;
  waypointIndex: number | null;
  source: string;
  receivedAt: string;
};

export async function GET(req: Request) {
  const sessionId = new URL(req.url).searchParams.get("sessionId");
  if (!isHardwareSessionId(sessionId)) {
    return NextResponse.json({ ok: false, message: "A valid hardware session is required." }, { status: 400 });
  }
  try {
    const newestFirst = await readHardwareTelemetry<MavlinkPacket>("mavlink", sessionId, 60);
    const trail = newestFirst.reverse();
    return NextResponse.json({ ok: true, count: trail.length, latest: trail.at(-1) ?? null, trail });
  } catch {
    return NextResponse.json({ ok: false, message: "Telemetry storage is unavailable." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON payload" }, { status: 400 });
  }

  const lat = body.lat;
  const lng = body.lng;
  const sessionId = body.sessionId;
  if (!isHardwareSessionId(sessionId)) {
    return NextResponse.json({ ok: false, message: "A valid hardware session is required." }, { status: 400 });
  }
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json(
      { ok: false, message: "Valid numeric lat and lng are required." },
      { status: 400 },
    );
  }

  const finiteOr = (value: unknown, fallback: number) =>
    typeof value === "number" && Number.isFinite(value) ? value : fallback;
  const batteryPct = finiteOr(body.batteryPct, 92);
  const waypointIndex = finiteOr(body.waypointIndex, Number.NaN);

  const packet: MavlinkPacket = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    lat,
    lng,
    alt: finiteOr(body.alt, 45),
    relativeAlt: finiteOr(body.relativeAlt, 35),
    heading: ((finiteOr(body.heading, 0) % 360) + 360) % 360,
    groundspeed: Math.max(0, finiteOr(body.groundspeed, 5.2)),
    batteryPct: Math.min(100, Math.max(0, batteryPct)),
    mode: typeof body.mode === "string" && body.mode.trim() ? body.mode.trim().slice(0, 40) : "AUTO",
    waypointIndex: Number.isInteger(waypointIndex) && waypointIndex >= 0 ? waypointIndex : null,
    source: typeof body.source === "string" ? body.source.slice(0, 80) : "ardupilot-sitl",
    receivedAt: new Date().toISOString(),
  };

  try {
    await appendHardwareTelemetry("mavlink", sessionId, packet);
    return NextResponse.json({ ok: true, packet });
  } catch {
    return NextResponse.json({ ok: false, message: "Telemetry could not be saved." }, { status: 503 });
  }
}

export async function DELETE(req: Request) {
  const sessionId = new URL(req.url).searchParams.get("sessionId");
  if (!isHardwareSessionId(sessionId)) {
    return NextResponse.json({ ok: false, message: "A valid hardware session is required." }, { status: 400 });
  }
  try {
    await clearHardwareTelemetry("mavlink", sessionId);
    return NextResponse.json({ ok: true, cleared: true });
  } catch {
    return NextResponse.json({ ok: false, message: "Telemetry could not be cleared." }, { status: 503 });
  }
}
