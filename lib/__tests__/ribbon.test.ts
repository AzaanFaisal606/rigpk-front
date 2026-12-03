import { describe, expect, it } from "vitest";
import { draw, FACETS, LASTS, pose, REST, VIEW_H, VIEW_W, type Move } from "@/lib/ribbon";

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
const MOVES = Object.keys(LASTS) as Move[];

describe("bookmark ribbon", () => {
  it("rests inside its box, the near half lit and the far half in shade", () => {
    const { ink, facets } = draw(REST, 1);
    numbers(ink).forEach((v, i) => {
      expect(v).toBeGreaterThan(1);
      expect(v).toBeLessThan((i % 2 ? VIEW_H : VIEW_W) - 1);
    });
    expect(facets).toHaveLength(2);
    expect(facets[0].light).toBeGreaterThan(0);
    expect(facets[1].light).toBeLessThan(0);
  });

  it("has the facets a moving one is drawn with", () => {
    expect(draw(pose("save", 0.2)).facets).toHaveLength(FACETS * 2);
  });

  it("drops open when saved and rolls up when not", () => {
    expect(pose("save", 0).len).toBe(0);
    expect(pose("save", LASTS.save).len).toBe(1);
    expect(pose("unsave", 0).len).toBe(1);
    expect(pose("unsave", LASTS.unsave).len).toBe(0);
    const longest = Math.max(...Array.from({ length: 100 }, (_, i) => pose("save", i / 66).len));
    expect(longest).toBeGreaterThan(1.01);
    expect(longest).toBeLessThan(1.12);
  });

  it.each(MOVES)("%s never jumps, and ends where it rests", (move) => {
    const steps = Math.round(LASTS[move] * 120);
    const at = (i: number) => {
      const p = pose(move, (LASTS[move] * i) / steps);
      return [p.len * 23, p.turn(1) * 8, p.sway(1), p.turn(0.4) * 8];
    };
    for (let i = 1; i <= steps; i++) {
      at(i).forEach((v, k) => expect(Math.abs(v - at(i - 1)[k])).toBeLessThan(1.3));
    }
    const end = pose(move, LASTS[move]);
    expect(end.turn(1)).toBe(REST.turn(1));
    expect(end.sway(1)).toBe(0);
  });

  it("draws every frame with real numbers", () => {
    for (const move of MOVES) {
      for (let t = 0; t < LASTS[move]; t += 0.03) {
        const d = draw(pose(move, t));
        expect([d.ink, d.front, d.side, d.glint, ...d.facets.map((f) => f.d)].join()).not.toMatch(/NaN|Infinity/);
      }
    }
  });
});
