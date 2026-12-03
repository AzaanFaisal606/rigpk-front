import type { SlotKey } from "@/lib/types";

/** Slots down the left and right edge of the stage. */
export const LEFT_SLOTS: readonly SlotKey[] = ["case", "motherboard", "cpu", "ssd", "psu"];
export const RIGHT_SLOTS: readonly SlotKey[] = ["ram", "cooling", "gpu"];

/** Sticks to draw: one listing is usually a two-stick kit, then one per unit. */
export function ramSticks(qty: number): number {
  return Math.max(2, Math.min(4, Math.floor(qty) || 0));
}

/** M.2 drives to draw; the board has two slots. */
export function ssdCount(qty: number): number {
  return Math.max(1, Math.min(2, Math.floor(qty) || 0));
}

/** The angle equivalent to `to` that is closest to `from` (radians). */
export function nearestTurn(from: number, to: number): number {
  const full = Math.PI * 2;
  return to + Math.round((from - to) / full) * full;
}

/** Cubic from y0 (leaving at slope m0) to y1, arriving at rest. u is 0..1. */
export function easeFrom(y0: number, m0: number, y1: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * y1;
}

/** Travels home, presses a hair too far, then lets go: a part clicking in. */
export function seatEase(p: number): number {
  const over = 1.022;
  if (p < 0.78) {
    const q = p / 0.78;
    const s = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
    return over * s;
  }
  const q = (p - 0.78) / 0.22;
  return over - (over - 1) * q * q * (3 - 2 * q);
}

/** Parts leaving: gathers speed from rest, runs a little past its place and eases back. */
export function leaveEase(p: number): number {
  const q = Math.pow(p, 1.7) - 1;
  const over = 1.1;
  return 1 + (over + 1) * q * q * q + over * q * q;
}

/** Leader line from a card's edge to its part: out sideways, then straight there. */
export function leaderPoints(
  cardX: number, cardY: number, partX: number, partY: number, left: boolean,
): string {
  const elbow = cardX + (left ? 26 : -26);
  return `${cardX},${cardY} ${elbow},${cardY} ${partX.toFixed(1)},${partY.toFixed(1)}`;
}
