import { NextResponse } from "next/server";
import {
  appendHardwareTelemetry,
  clearHardwareTelemetry,
  isHardwareSessionId,
  readHardwareTelemetry,
} from "../../../../src/lib/hardware-telemetry";

export type WokwiTelemetry = {
  id: string;
  deviceId: string;
  lat: number;
  lng: number;
  accuracy: number;
  satellites: number;
  soilMoisturePct: number | null;
  cornerLabel: string | null;
  source: string;
  receivedAt: string;
};

export async function GET(req: Request) {
  const sessionId = new URL(req.url).searchParams.get("sessionId");
  if (!isHardwareSessionId(sessionId)) {
    return NextResponse.json({ ok: false, message: "A valid hardware session is required." }, { status: 400 });
  }
  try {
    const packets = await readHardwareTelemetry<WokwiTelemetry>("wokwi", sessionId, 30);
    return NextResponse.json({ ok: true, count: packets.length, latest: packets[0] ?? null, packets });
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
      { ok: false, message: "Valid numeric lat (-90..90) and lng (-180..180) are required." },
      { status: 400 },
    );
  }

  const accuracy = body.accuracy === undefined ? 3.2 : body.accuracy;
  const satellites = body.satellites === undefined ? 8 : body.satellites;
  const soilMoisture = body.soilMoisturePct;
  if (typeof accuracy !== "number" || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1000) {
    return NextResponse.json({ ok: false, message: "Accuracy must be between 0 and 1000 metres." }, { status: 400 });
  }
  if (typeof satellites !== "number" || !Number.isFinite(satellites) || satellites < 0 || satellites > 100) {
    return NextResponse.json({ ok: false, message: "Satellite count must be between 0 and 100." }, { status: 400 });
  }
  if (soilMoisture !== undefined && soilMoisture !== null &&
    (typeof soilMoisture !== "number" || !Number.isFinite(soilMoisture) || soilMoisture < 0 || soilMoisture > 100)) {
    return NextResponse.json({ ok: false, message: "Soil moisture must be between 0 and 100 percent." }, { status: 400 });
  }

  const entry: WokwiTelemetry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    deviceId: typeof body.deviceId === "string" && body.deviceId.trim() ? body.deviceId.trim().slice(0, 80) : "esp32-bhurekha-01",
    lat,
    lng,
    accuracy,
    satellites: Math.round(satellites),
    soilMoisturePct: typeof soilMoisture === "number" ? soilMoisture : null,
    cornerLabel: typeof body.cornerLabel === "string" ? body.cornerLabel.slice(0, 80) : null,
    source: typeof body.source === "string" ? body.source.slice(0, 80) : "wokwi-esp32",
    receivedAt: new Date().toISOString(),
  };

  try {
    await appendHardwareTelemetry("wokwi", sessionId, entry);
    return NextResponse.json({ ok: true, entry });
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
    await clearHardwareTelemetry("wokwi", sessionId);
    return NextResponse.json({ ok: true, cleared: true });
  } catch {
    return NextResponse.json({ ok: false, message: "Telemetry could not be cleared." }, { status: 503 });
  }
}
