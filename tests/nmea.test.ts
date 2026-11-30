import { describe, expect, it } from "vitest";
import { parseNmeaSentence } from "../app/api/hardware/nmea-stream/route";

function withChecksum(payload: string) {
  let checksum = 0;
  for (const character of payload) checksum ^= character.charCodeAt(0);
  return `$${payload}*${checksum.toString(16).toUpperCase().padStart(2, "0")}`;
}

describe("NMEA parser", () => {
  it("parses a valid GGA fix and checksum", () => {
    const parsed = parseNmeaSentence(withChecksum("GPGGA,120000,1301.1190,N,07743.3140,E,1,08,1.0,920.4,M,0.0,M,,"));
    expect(parsed.type).toBe("GPGGA");
    expect(parsed.checksumValid).toBe(true);
    expect(parsed.lat).toBeCloseTo(13.01865, 5);
    expect(parsed.lng).toBeCloseTo(77.7219, 5);
    expect(parsed.satellites).toBe(8);
  });

  it("does not expose coordinates from a void RMC fix", () => {
    const parsed = parseNmeaSentence(withChecksum("GPRMC,120000,V,1301.1190,N,07743.3140,E,,,"));
    expect(parsed.fixLabel).toBe("Void");
    expect(parsed.lat).toBeNull();
    expect(parsed.lng).toBeNull();
  });

  it("rejects malformed coordinates and normalizes invalid numeric fields", () => {
    const parsed = parseNmeaSentence(withChecksum("GPGGA,120000,1399.0000,N,07743.3140,E,1,999,broken,high,M,0.0,M,,"));
    expect(parsed.lat).toBeNull();
    expect(parsed.satellites).toBeNull();
    expect(parsed.hdop).toBeNull();
    expect(parsed.altitudeM).toBeNull();
  });
});
