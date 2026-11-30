/**
 * Standalone Synthetic NMEA 0183 GPS Replay Script.
 *
 * Usage:
 *   npm.cmd exec tsx scripts/nmea-replay.ts
 *   npm.cmd exec tsx scripts/nmea-replay.ts -- --rtk
 */

const TARGET_URL = process.env.BHUREKHA_URL ?? "http://localhost:3000/api/hardware/nmea-stream";
const SESSION_ID = process.env.BHUREKHA_SESSION_ID;
const USE_RTK = process.argv.includes("--rtk");

const CORNERS = [
  { lat: 13.01865, lng: 77.72190 },
  { lat: 13.01865, lng: 77.72207 },
  { lat: 13.01854, lng: 77.72207 },
  { lat: 13.01854, lng: 77.72190 },
];

function nmeaChecksum(payload: string): string {
  let xor = 0;
  for (let i = 0; i < payload.length; i++) xor ^= payload.charCodeAt(i);
  return xor.toString(16).toUpperCase().padStart(2, "0");
}

function toNmeaCoord(dec: number, isLat: boolean): { val: string; hemi: string } {
  const abs = Math.abs(dec);
  const deg = Math.floor(abs);
  const min = (abs - deg) * 60;
  const degPad = String(deg).padStart(isLat ? 2 : 3, "0");
  const minPad = min.toFixed(4).padStart(7, "0");
  const hemi = isLat ? (dec >= 0 ? "N" : "S") : (dec >= 0 ? "E" : "W");
  return { val: `${degPad}${minPad}`, hemi };
}

function buildGpgga(lat: number, lng: number, rtk: boolean): string {
  const now = new Date();
  const utc =
    String(now.getUTCHours()).padStart(2, "0") +
    String(now.getUTCMinutes()).padStart(2, "0") +
    String(now.getUTCSeconds()).padStart(2, "0");
  const la = toNmeaCoord(lat, true);
  const ln = toNmeaCoord(lng, false);
  const fixQ = rtk ? 4 : 1;
  const sats = rtk ? 14 : 7;
  const hdop = rtk ? "0.6" : "2.1";
  const body = `GPGGA,${utc},${la.val},${la.hemi},${ln.val},${ln.hemi},${fixQ},${sats},${hdop},920.4,M,-87.2,M,,`;
  return `$${body}*${nmeaChecksum(body)}`;
}

async function main() {
  if (!SESSION_ID) {
    throw new Error("Set BHUREKHA_SESSION_ID to the session shown on the Sensor & Telemetry Testing page.");
  }
  console.log(`Streaming NMEA 0183 (${USE_RTK ? "RTK Fixed" : "Standard GPS Drift"}) -> ${TARGET_URL}`);
  let step = 0;
  setInterval(async () => {
    const corner = CORNERS[step % CORNERS.length];
    const jitter = USE_RTK ? 0.0000002 : 0.000045;
    const lat = corner.lat + (Math.random() - 0.5) * jitter;
    const lng = corner.lng + (Math.random() - 0.5) * jitter;
    const sentence = buildGpgga(lat, lng, USE_RTK);
    try {
      const res = await fetch(TARGET_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sentence, sessionId: SESSION_ID }),
      });
      console.log(`[${res.status}] ${sentence}`);
    } catch (err) {
      console.error("Failed to send NMEA sentence:", err);
    }
    step++;
  }, 1000);
}

void main();
