import { describe, it, expect } from "vitest";
import { solveTriangle, polygonArea, hasSelfIntersection } from "../src/lib/geometry";

describe("solveTriangle", () => {
  it("builds a 3-4-5 triangle with area 6", () => {
    const r = solveTriangle(4, 5, 3);
    expect(r.ok).toBe(true);
    if (r.ok) expect(polygonArea(r.vertices)).toBeCloseTo(6, 6);
  });

  it("keeps the side lengths it was given", () => {
    const r = solveTriangle(60, 50, 40);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const [P0, P1, P2] = r.vertices;
      const d = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);
      expect(d(P0, P1)).toBeCloseTo(60, 6);
      expect(d(P1, P2)).toBeCloseTo(50, 6);
      expect(d(P2, P0)).toBeCloseTo(40, 6);
    }
  });

  it("rejects sides that cannot form a triangle", () => {
    expect(solveTriangle(1, 1, 5).ok).toBe(false);
  });
});

describe("hasSelfIntersection", () => {
  it("is false for a normal square", () => {
    expect(hasSelfIntersection([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])).toBe(false);
  });
  it("is true for a bow-tie", () => {
    expect(hasSelfIntersection([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 10, y: 0 }, { x: 0, y: 10 }])).toBe(true);
  });
});