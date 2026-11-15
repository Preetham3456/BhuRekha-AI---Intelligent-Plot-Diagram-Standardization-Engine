import { describe, it, expect } from "vitest";
import { RawExtraction } from "../src/lib/ai/rawExtraction";
import { isBusyError } from "../src/lib/ai/extractPlot";

describe("RawExtraction", () => {
  it("accepts a normal AI reply", () => {
    const r = RawExtraction.safeParse({
      shape: "four",
      length_unit: "ft",
      sides: {
        north: { value: 60, confidence: 0.95 },
        south: { value: 58, confidence: 0.9 },
        east: { value: 90, confidence: 0.95 },
        west: { value: null, confidence: 0 },
      },
      area: { value: 600, unit: "sq_yd", confidence: 0.8 },
      roads: [{ side: "south", width: 40, unit: "ft", name: null, confidence: 0.9 }],
      requires_review: ["sides.west"],
    });
    expect(r.success).toBe(true);
  });

  it("accepts a reply where nothing could be read", () => {
    const r = RawExtraction.safeParse({ sides: {} });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.requires_review).toEqual([]);
  });

  it("rejects a confidence above 1", () => {
    const r = RawExtraction.safeParse({ sides: { north: { value: 60, confidence: 1.5 } } });
    expect(r.success).toBe(false);
  });

  it("rejects an invalid road side", () => {
    const r = RawExtraction.safeParse({ sides: {}, roads: [{ side: "up", width: 40 }] });
    expect(r.success).toBe(false);
  });
});

describe("isBusyError", () => {
  it("detects overload and rate-limit errors", () => {
    expect(isBusyError({ status: 503 })).toBe(true);
    expect(isBusyError({ status: 429 })).toBe(true);
    expect(isBusyError(new Error('{"error":{"code":503,"status":"UNAVAILABLE"}}'))).toBe(true);
  });
  it("does not treat other errors as busy", () => {
    expect(isBusyError(new Error("API key not valid"))).toBe(false);
  });
});