import { describe, expect, it } from "vitest";
import { POST } from "../app/api/hardware/gps-to-form/route";

const request = (body: unknown) =>
  new Request("http://localhost/api/hardware/gps-to-form", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const corners = [
  { lat: 13.01865, lng: 77.7219, accuracy: 4, label: "NW corner" },
  { lat: 13.01865, lng: 77.72207, accuracy: 4, label: "NE corner" },
  { lat: 13.01854, lng: 77.72207, accuracy: 5, label: "SE corner" },
  { lat: 13.01854, lng: 77.7219, accuracy: 4, label: "SW corner" },
];

describe("GPS-to-form endpoint", () => {
  it("converts an ordered four-corner walk into plot measurements", async () => {
    const response = await POST(request({ waypoints: corners, unit: "m" }));
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.ok).toBe(true);
    expect(result.meta.waypointCount).toBe(4);
    expect(result.sides.north).toBeGreaterThan(15);
    expect(result.sides.east).toBeGreaterThan(10);
    expect(result.queryString).toContain("unit=m&source=gps");
  });

  it("rejects invalid units and malformed waypoints instead of throwing", async () => {
    const badUnit = await POST(request({ waypoints: corners, unit: "yards" }));
    const badWaypoint = await POST(request({ waypoints: [corners[0], null], unit: "m" }));

    expect(badUnit.status).toBe(400);
    expect(badWaypoint.status).toBe(400);
  });

  it("rejects non-finite coordinates and negative accuracy", async () => {
    const badCoordinate = await POST(request({
      waypoints: [{ lat: 100, lng: 77 }, corners[1]],
    }));
    const badAccuracy = await POST(request({
      waypoints: [{ ...corners[0], accuracy: -1 }, corners[1]],
    }));

    expect(badCoordinate.status).toBe(400);
    expect(badAccuracy.status).toBe(400);
  });
});
