import { describe, expect, it } from "vitest";
import { ASSEMBLED_AT, buildPieces, CENTER, FLYING, LEAVE_AT, landsAt, placedCount, RADIUS, TIMING } from "@/components/intro/pieces";

describe("intro globe", () => {
  it("has ten flying pieces with their own turn, the rest are in place", () => {
    const pieces = buildPieces();
    const order = pieces.filter((p) => p.fly >= 0).map((p) => p.fly).sort((a, b) => a - b);
    expect(order).toEqual(Array.from({ length: FLYING }, (_, i) => i));
    expect(pieces.length).toBeGreaterThan(FLYING);
  });

  it("is the same on every visit and has no broken outlines", () => {
    const pieces = buildPieces();
    expect(buildPieces()).toEqual(pieces);
    for (const p of pieces) {
      expect(p.path).toMatch(/^M[^NaN]*Z$/);
      expect(Math.hypot(p.cx - CENTER, p.cy - CENTER)).toBeLessThan(RADIUS + 60);
    }
  });

  it("counts the pieces in place", () => {
    expect(placedCount(0)).toBe(0);
    expect(placedCount(landsAt(0))).toBe(1);
    expect(placedCount(landsAt(4))).toBe(5);
    expect(placedCount(ASSEMBLED_AT)).toBe(FLYING);
  });

  it("stays short: the globe within 4 s, everything within 6 s", () => {
    expect(ASSEMBLED_AT).toBeLessThanOrEqual(4);
    expect(LEAVE_AT + TIMING.fade).toBeLessThanOrEqual(6);
  });
});
