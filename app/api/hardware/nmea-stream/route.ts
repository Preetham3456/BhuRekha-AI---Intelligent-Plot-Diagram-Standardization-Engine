import { NextResponse } from "next/server";
import {
  appendHardwareTelemetryBatch,
  clearHardwareTelemetry,
  isHardwareSessionId,
  readHardwareTelemetry,
} from "../../../../src/lib/hardware-telemetry";

export type NmeaParsed = {
  id: string;
  sentence: string;
  type: "GPGGA" | "GPRMC" | "OTHER";
  checksumValid: boolean;
  utcTime: string | null;
  lat: number | null;
  lng: number | null;
  fixQuality: number | null; // 0=invalid, 1=GPS, 2=DGPS, 4=RTK Fixed, 5=RTK Float
  fixLabel: string;
  satellites: number | null;
  hdop: number | null;
  altitudeM: number | null;
  estimatedErrorM: number | null;
  receivedAt: string;
};

function verifyChecksum(sentence: string): boolean {
  const starIdx = sentence.indexOf("*");
  if (!sentence.startsWith("$") || starIdx === -1) return false;
  const payload = sentence.slice(1, starIdx);
  const expected = sentence.slice(starIdx + 1).trim().slice(0, 2).toUpperCase();
  let xor = 0;
  for (let i = 0; i < payload.length; i++) {
    xor ^= payload.charCodeAt(i);
  }
  return xor.toString(16).toUpperCase().padStart(2, "0") === expected;
}

function nmeaCoordToDecimal(raw: string, hemi: string): number | null {
  if (!raw || !hemi) return null;
  const val = Number(raw);
  if (!Number.isFinite(val)) return null;
  const deg = Math.floor(val / 100);
  const min = val - deg * 100;
  const direction = hemi.toUpperCase();
  const isLat = direction === "N" || direction === "S";
  if ((!isLat && direction !== "E" && direction !== "W") || min < 0 || min >= 60) return null;
  if (deg > (isLat ? 90 : 180) || (deg === (isLat ? 90 : 180) && min > 0)) return null;
  let dec = deg + min / 60;
  if (direction === "S" || direction === "W") dec = -dec;
  return Math.round(dec * 1e6) / 1e6;
}

function finiteField(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fixQualityLabel(q: number | null): string {
  switch (q) {
    case 4: return "RTK Fixed (±0.02 m)";
    case 5: return "RTK Float (±0.3 m)";
    case 2: return "DGPS (±1.0 m)";
    case 1: return "Standard GPS (±3–8 m)";
    case 0: return "No Fix";
    default: return "Unknown";
  }
}

export function parseNmeaSentence(rawSentence: string): NmeaParsed {
  const sentence = rawSentence.trim();
  const checksumValid = verifyChecksum(sentence);
  const body = sentence.replace(/^\$/, "").split("*")[0];
  const parts = body.split(",");
  const header = (parts[0] ?? "").toUpperCase();

  if (header === "GPGGA" || header === "GNGGA") {
    const fixValue = finiteField(parts[6]);
    const fixQ = fixValue !== null && Number.isInteger(fixValue) && fixValue >= 0 && fixValue <= 9 ? fixValue : null;
    const satellitesValue = finiteField(parts[7]);
    const satellites = satellitesValue !== null && Number.isInteger(satellitesValue) && satellitesValue >= 0 && satellitesValue <= 99
      ? satellitesValue
      : null;
    const hdopValue = finiteField(parts[8]);
    const hdop = hdopValue !== null && hdopValue >= 0 ? hdopValue : null;
    const estErr =
      fixQ === 4 ? 0.02 : fixQ === 5 ? 0.35 : hdop !== null ? Math.round(hdop * 2.5 * 100) / 100 : null;
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sentence,
      type: "GPGGA",
      checksumValid,
      utcTime: parts[1] || null,
      lat: nmeaCoordToDecimal(parts[2], parts[3]),
      lng: nmeaCoordToDecimal(parts[4], parts[5]),
      fixQuality: Number.isFinite(fixQ) ? fixQ : null,
      fixLabel: fixQualityLabel(fixQ),
      satellites,
      hdop,
      altitudeM: finiteField(parts[9]),
      estimatedErrorM: estErr,
      receivedAt: new Date().toISOString(),
    };
  }

  if (header === "GPRMC" || header === "GNRMC") {
    const activeFix = parts[2] === "A";
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sentence,
      type: "GPRMC",
      checksumValid,
      utcTime: parts[1] || null,
      lat: activeFix ? nmeaCoordToDecimal(parts[3], parts[4]) : null,
      lng: activeFix ? nmeaCoordToDecimal(parts[5], parts[6]) : null,
      fixQuality: activeFix ? 1 : 0,
      fixLabel: activeFix ? "Active RMC Fix" : "Void",
      satellites: null,
      hdop: null,
      altitudeM: null,
      estimatedErrorM: activeFix ? 3.5 : null,
      receivedAt: new Date().toISOString(),
    };
  }

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sentence,
    type: "OTHER",
    checksumValid,
    utcTime: null,
    lat: null,
    lng: null,
    fixQuality: null,
    fixLabel: "Unknown NMEA",
    satellites: null,
    hdop: null,
    altitudeM: null,
    estimatedErrorM: null,
    receivedAt: new Date().toISOString(),
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId");
  if (!isHardwareSessionId(sessionId)) {
    return NextResponse.json({ ok: false, message: "A valid hardware session is required." }, { status: 400 });
  }
  if (searchParams.get("stream") === "1") {
    const encoder = new TextEncoder();
    let timer: ReturnType<typeof setInterval> | null = null;
    let reading = false;
    const stream = new ReadableStream({
      start(controller) {
        const pushSnapshot = async () => {
          if (reading) return;
          reading = true;
          try {
            const entries = await readHardwareTelemetry<NmeaParsed>("nmea", sessionId, 30);
            const payload = JSON.stringify({ ok: true, count: entries.length, latest: entries[0] ?? null, entries });
            controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
          } catch {
            controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ message: "Telemetry storage is unavailable." })}\n\n`));
          } finally {
            reading = false;
          }
        };
        void pushSnapshot();
        timer = setInterval(() => void pushSnapshot(), 1500);
      },
      cancel() {
        if (timer) clearInterval(timer);
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  try {
    const entries = await readHardwareTelemetry<NmeaParsed>("nmea", sessionId, 40);
    return NextResponse.json({ ok: true, count: entries.length, latest: entries[0] ?? null, entries });
  } catch {
    return NextResponse.json({ ok: false, message: "Telemetry storage is unavailable." }, { status: 503 });
  }
}

export async function POST(req: Request) {
  let body: { sentence?: string; sentences?: string[]; sessionId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON payload" }, { status: 400 });
  }

  const rawList = Array.isArray(body.sentences)
    ? body.sentences
    : typeof body.sentence === "string"
      ? [body.sentence]
      : [];
  const sessionId = body.sessionId;

  if (!isHardwareSessionId(sessionId)) {
    return NextResponse.json({ ok: false, message: "A valid hardware session is required." }, { status: 400 });
  }

  if (rawList.length === 0) {
    return NextResponse.json(
      { ok: false, message: "Provide `sentence` or `sentences[]` containing NMEA 0183 strings." },
      { status: 400 },
    );
  }

  if (rawList.length > 20 || rawList.some((sentence) => typeof sentence !== "string" || sentence.length > 1024)) {
    return NextResponse.json(
      { ok: false, message: "Send up to 20 NMEA sentences, each no longer than 1024 characters." },
      { status: 400 },
    );
  }

  const parsed = rawList.slice(0, 20).map((s) => parseNmeaSentence(String(s)));
  try {
    await appendHardwareTelemetryBatch("nmea", sessionId, parsed);
    return NextResponse.json({ ok: true, ingested: parsed.length, latest: parsed[parsed.length - 1] });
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
    await clearHardwareTelemetry("nmea", sessionId);
    return NextResponse.json({ ok: true, cleared: true });
  } catch {
    return NextResponse.json({ ok: false, message: "Telemetry could not be cleared." }, { status: 503 });
  }
}
