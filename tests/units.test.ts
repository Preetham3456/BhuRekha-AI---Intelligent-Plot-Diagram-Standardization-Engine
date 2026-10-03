import { describe, it, expect } from "vitest";
import { areaToSqFt, sqFtToArea, convertArea } from "../src/lib/units";

describe("area units", () => {
  it("converts sq yd to sq ft", () => {
    expect(areaToSqFt(600, "sq_yd")).toBe(5400);
  });
  it("converts sq ft to acre", () => {
    expect(sqFtToArea(43560, "acre")).toBe(1);
  });
  it("converts acre to sq yd", () => {
    expect(convertArea(1, "acre", "sq_yd")).toBeCloseTo(4840, 6);
  });
  it("treats gaj and sq yd as the same", () => {
    expect(convertArea(100, "gaj", "sq_yd")).toBeCloseTo(100, 9);
  });
});