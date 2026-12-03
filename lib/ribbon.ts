/**
 * The bookmark ribbon: a strip of cloth hung from its top edge, folded down
 * the middle and turned a little away from the viewer. Every pose is worked
 * out from how far each height has turned and swayed, and each facet is lit by
 * the way it faces. Plain strings for SVG, no DOM.
 */
export const VIEW_W = 24;
export const VIEW_H = 30;
/** Facets down the length while it moves. At rest one is enough. */
export const FACETS = 9;

const CX = 13;
const TOP = 3;
const LEN = 23;
const HALF = 8.9;
const NOTCH = 0.21;
const DEPTH = 0.1;        // how much the near edge looms over the far one
const THICK = 0.4;        // how far its side shows past an edge, against half its width
const REST_TURN = 0.5;
const FOLD = 0.36;        // each half leans this far back from the crease
const LIGHT = -0.12;      // where the light is, as a turn
const TWO_PI = Math.PI * 2;

export interface Pose {
  /** How much of it is out: 0 rolled up, 1 full length, a little past 1 stretched. */
  len: number;
  turn: (v: number) => number;
  sway: (v: number) => number;
  /** Where the glint is down the near half, 0 to 1. */
  glint: number;
}

export interface Drawing {
  /** The whole outline, the front, and the side that shows. */
  ink: string;
  front: string;
  side: string;
  glint: string;
  /** Left and right facet per row, with how lit each is: -1 black to 1 white. */
  facets: { d: string; light: number }[];
}

export const REST: Pose = { len: 1, turn: () => REST_TURN, sway: () => 0, glint: 0.2 };

type Pt = [number, number];
const n = (x: number) => Math.round(x * 100) / 100;
const path = (pts: Pt[]) => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

function at(pose: Pose, u: number, v: number): Pt {
  const turn = pose.turn(v);
  const near = 1 - u * Math.sin(turn) * DEPTH;
  return [
    CX + pose.sway(v) + u * HALF * Math.cos(turn),
    TOP + LEN / 2 + (v - 0.5) * LEN * near,
  ];
}

function lit(facing: number): number {
  const d = Math.cos(facing - LIGHT) - 0.89;
  return Math.max(-0.5, d > 0 ? d * 1.4 : d * 0.8);
}

export function draw(pose: Pose, rows = FACETS): Drawing {
  const len = Math.max(0, pose.len);
  const mid = len - Math.min(NOTCH, len * 0.5);
  const left: Pt[] = [];
  const crease: Pt[] = [];
  const right: Pt[] = [];
  const sideL: Pt[] = [];
  const sideR: Pt[] = [];
  for (let i = 0; i <= rows; i++) {
    const v = (len * i) / rows;
    const shows = THICK * Math.sin(pose.turn(v));
    left.push(at(pose, -1, v));
    crease.push(at(pose, 0, (mid * i) / rows));
    right.push(at(pose, 1, v));
    sideL.push(at(pose, -1 - Math.max(0, shows), v));
    sideR.push(at(pose, 1 + Math.max(0, -shows), v));
  }
  const facets = [];
  for (let i = 0; i < rows; i++) {
    const turn = pose.turn((len * (i + 0.5)) / rows);
    facets.push({ d: path([left[i], crease[i], crease[i + 1], left[i + 1]]), light: lit(turn - FOLD) });
    facets.push({ d: path([crease[i], right[i], right[i + 1], crease[i + 1]]), light: lit(turn + FOLD) });
  }
  const g = (u: number, v: number) => at(pose, u, Math.max(0, Math.min(1, v)) * mid);
  return {
    ink: path([...sideL, left[rows], crease[rows], right[rows], ...sideR.reverse()]),
    front: path([...left, crease[rows], ...[...right].reverse()]),
    side: path([...sideL, ...[...left].reverse()]) + path([...right, ...sideR]),
    glint: path([g(-1, pose.glint + 0.16), g(0, pose.glint - 0.02), g(0, pose.glint + 0.14), g(-1, pose.glint + 0.32)]),
    facets,
  };
}

/* ── Movement ── */

export type Move = "save" | "unsave" | "sway";

/** Seconds. */
export const LASTS: Record<Move, number> = { save: 1.5, unsave: 0.55, sway: 1.1 };

/** A wave running down the cloth: pinned at the top, loosest at the tails. */
function wave(t: number, size: number, speed: number, from = 0): Pick<Pose, "turn" | "sway"> {
  const phase = (v: number) => TWO_PI * (speed * t - 0.62 * v) + from;
  return {
    turn: (v) => REST_TURN + 1.15 * size * Math.pow(v, 0.8) * Math.sin(phase(v)),
    sway: (v) => 2.4 * size * Math.pow(v, 1.4) * Math.sin(phase(v) + 0.9),
  };
}

/** The ribbon `t` seconds into a move. */
export function pose(move: Move, t: number): Pose {
  if (t >= LASTS[move]) return move === "unsave" ? { ...REST, len: 0 } : REST;
  if (move === "save") {
    // Drops open, runs a little past its length and settles.
    const s = (t * t) / (t + 0.1);
    const len = 1 - Math.exp(-6.2 * s) * Math.cos(6.6 * s);
    const size = (1 - Math.exp(-9 * t)) * Math.exp(-3 * t) * fade(t, LASTS.save);
    return { len, ...wave(t, size, 1.55, -0.4), glint: REST.glint + 1.1 * Math.max(0, 1 - t / 0.9) ** 2 };
  }
  if (move === "unsave") {
    const p = t / LASTS.unsave;
    const len = 1 - p * p * (3 - 2 * p);
    return { len, ...wave(t, 0.5 * Math.sin(Math.PI * p), 1.7), glint: REST.glint };
  }
  const size = 0.34 * (1 - Math.exp(-7 * t)) * Math.exp(-2.6 * t) * fade(t, LASTS.sway);
  return { len: 1, ...wave(t, size, 1.3), glint: REST.glint + 0.5 * Math.sin(Math.PI * Math.min(1, t / 0.8)) };
}

/** Brings what's left of a wave to nothing, so the end isn't a jump. */
function fade(t: number, end: number): number {
  const p = Math.max(0, (t - end * 0.6) / (end * 0.4));
  return 1 - p * p * (3 - 2 * p);
}
