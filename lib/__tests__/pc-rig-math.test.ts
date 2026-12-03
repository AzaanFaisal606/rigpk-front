import { describe, expect, it } from "vitest";
import {
  easeFrom, leaderPoints, leaveEase, nearestTurn, ramSticks, seatEase, ssdCount,
} from "@/components/account/pc-rig-math";

describe("pc rig math", () => {
  it("draws two sticks for a single kit and caps at the board's slots", () => {
    expect([0, 1, 2, 3, 4, 9].map(ramSticks)).toEqual([2, 2, 2, 3, 4, 4]);
    expect([0, 1, 2, 5].map(ssdCount)).toEqual([1, 1, 2, 2]);
  });

  it("starts a part from rest, passes its place a little and settles", () => {
    expect(leaveEase(0)).toBeCloseTo(0);
    expect(leaveEase(1)).toBe(1);
    expect(leaveEase(0.02)).toBeLessThan(0.01);
    const all = Array.from({ length: 201 }, (_, i) => leaveEase(i / 200));
    expect(Math.max(...all)).toBeGreaterThan(1.02);
    expect(Math.max(...all)).toBeLessThan(1.1);
    expect(Math.abs(leaveEase(1) - leaveEase(0.99))).toBeLessThan(0.005);
  });

  it("turns the short way back, whatever the number of turns", () => {
    for (const from of [-20, -3, 0, 1, 3.5, 6.2, 40]) {
      const to = nearestTurn(from, -0.6);
      expect(Math.abs(to - from)).toBeLessThanOrEqual(Math.PI + 1e-9);
      expect(Math.cos(to)).toBeCloseTo(Math.cos(-0.6));
    }
  });

  it("starts at the current angle and speed and stops dead on target", () => {
    expect(easeFrom(2, 5, 7, 0)).toBe(2);
    expect(easeFrom(2, 5, 7, 1)).toBe(7);
    expect((easeFrom(2, 5, 7, 1e-5) - 2) / 1e-5).toBeCloseTo(5, 2);
    expect((7 - easeFrom(2, 5, 7, 1 - 1e-5)) / 1e-5).toBeCloseTo(0, 2);
  });

  it("seats with a small overshoot and no jump", () => {
    expect(seatEase(0)).toBe(0);
    expect(seatEase(1)).toBe(1);
    const all = Array.from({ length: 201 }, (_, i) => seatEase(i / 200));
    expect(Math.max(...all)).toBeLessThan(1.03);
    expect(Math.max(...all)).toBeGreaterThan(1.01);
    all.slice(1).forEach((v, i) => expect(Math.abs(v - all[i])).toBeLessThan(0.03));
  });

  it("elbows away from the card", () => {
    expect(leaderPoints(100, 50, 300, 80, true)).toBe("100,50 126,50 300.0,80.0");
    expect(leaderPoints(500, 50, 300, 80, false)).toBe("500,50 474,50 300.0,80.0");
  });
});
