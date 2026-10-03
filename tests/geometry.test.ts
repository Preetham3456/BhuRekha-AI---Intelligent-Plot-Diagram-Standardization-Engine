import { describe, it, expect } from "vitest";
import { solveTrapezoid, polygonArea } from "../src/lib/geometry";

describe("solveTrapezoid", () => {
  it("builds a 60 x 90 rectangle", () => {
    const r = solveTrapezoid(60, 60, 90, 90);
    expect(r.ok).toBe(true);
    if (r.ok) expect(polygonArea(r.vertices)).toBeCloseTo(5400, 3);
  });

  it("builds a trapezoid and the area matches the formula", () => {
    const r = solveTrapezoid(50, 60, 90, 90);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const h = Math.sqrt(90 * 90 - 5 * 5);
      expect(polygonArea(r.vertices)).toBeCloseTo(((50 + 60) / 2) * h, 3);
    }
  });

  it("keeps the side lengths it was given", () => {
    const r = solveTrapezoid(50, 70, 80, 95);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const [A, B, C, D] = r.vertices;
      const dist = (p: { x: number; y: number }, q: { x: number; y: number }) =>
        Math.hypot(p.x - q.x, p.y - q.y);
      expect(dist(A, B)).toBeCloseTo(50, 6); // north
      expect(dist(B, C)).toBeCloseTo(95, 6); // east
      expect(dist(C, D)).toBeCloseTo(70, 6); // south
      expect(dist(D, A)).toBeCloseTo(80, 6); // west
    }
  });

  it("rejects sides that cannot close", () => {
    expect(solveTrapezoid(10, 100, 5, 5).ok).toBe(false);
  });

  it("rejects equal top and bottom with different legs", () => {
    expect(solveTrapezoid(60, 60, 90, 80).ok).toBe(false);
  });
});