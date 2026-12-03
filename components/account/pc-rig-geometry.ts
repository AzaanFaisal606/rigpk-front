import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry,
  EdgesGeometry, ExtrudeGeometry, Matrix4, Path, Shape, ShapeGeometry, Vector3,
} from "three";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import type { SlotKey } from "@/lib/types";

// The whole PC, drawn in code. Units are roughly 1.2 mm. Looking at the glass
// side: +x is the front of the case, +y up, +z towards the viewer. Each part is
// one merged flat-shaded mesh plus two sets of ink lines (outline and detail).

/** Face tones: 0 is the darkest maroon, 1 the lightest. */
const HOLE = 0;
const DEEP = 0.36;
const MID = 0.6;
const LIGHT = 0.82;

type Ink = "main" | "detail" | "none";
type V3 = [number, number, number];
interface Look { tone?: number; ink?: Ink; at?: V3; rot?: V3; basis?: boolean }

export interface PartGeometry {
  fill: BufferGeometry;
  main: LineSegmentsGeometry;
  detail: LineSegmentsGeometry;
}

/** A fan's hole in a part; the spinning rotor is a separate shared mesh. */
export interface FanSpot { at: V3; r: number; axis: "x" | "z"; dir: 1 | -1 }

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _n = new Vector3();
const _m = new Matrix4();
const _r = new Matrix4();

/** Light is fixed to the PC, not the camera, so tones never pop as it turns. */
function faceShade(n: Vector3): number {
  const s = n.y * 0.24 + Math.abs(n.z) * 0.02 - Math.abs(n.x) * 0.13;
  return Math.round(s * 12) / 12;
}

/** x to y, y to z, z to x: a stick drawn flat, plugged into the board. */
const STAND_UP = new Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);

class Sketch {
  private pos: number[] = [];
  private tone: number[] = [];
  private lines: Record<"main" | "detail", number[]> = { main: [], detail: [] };

  add(geo: BufferGeometry, { tone = MID, ink = "main", at, rot, basis }: Look = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (basis) g.applyMatrix4(STAND_UP);
    if (rot) {
      _m.identity();
      _m.multiply(_r.makeRotationZ(rot[2])).multiply(_r.makeRotationY(rot[1])).multiply(_r.makeRotationX(rot[0]));
      g.applyMatrix4(_m);
    }
    if (at) g.translate(...at);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i += 3) {
      _a.fromBufferAttribute(p, i);
      _b.fromBufferAttribute(p, i + 1);
      _c.fromBufferAttribute(p, i + 2);
      _n.subVectors(_b, _a).cross(_c.clone().sub(_a)).normalize();
      const t = Math.max(0, Math.min(1, tone + (tone === HOLE ? 0 : faceShade(_n))));
      for (const v of [_a, _b, _c]) this.pos.push(v.x, v.y, v.z);
      this.tone.push(t, t, t);
    }
    if (ink !== "none") {
      const e = new EdgesGeometry(g, 28);
      this.lines[ink].push(...(e.getAttribute("position").array as Float32Array));
      e.dispose();
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, look: Look = {}): this {
    return this.add(new BoxGeometry(w, h, d), { ...look, at: [x, y, z] });
  }

  cyl(x: number, y: number, z: number, r: number, len: number, axis: "x" | "y" | "z", look: Look = {}): this {
    const rot: V3 = axis === "y" ? [0, 0, 0] : axis === "x" ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
    return this.add(new CylinderGeometry(r, r, len, 28), { ...look, at: [x, y, z], rot });
  }

  disc(x: number, y: number, z: number, r: number, look: Look = {}): this {
    return this.add(new CircleGeometry(r, 36), { ...look, at: [x, y, z] });
  }

  /** A plate cut from `shape` (drawn in x/y, or z/y for side plates). */
  plate(shape: Shape, depth: number, look: Look = {}): this {
    const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 18 });
    g.translate(0, 0, -depth / 2);
    return this.add(g, look);
  }

  line(ink: "main" | "detail", pts: V3[], close = false): this {
    const list = close ? [...pts, pts[0]] : pts;
    for (let i = 1; i < list.length; i++) this.lines[ink].push(...list[i - 1], ...list[i]);
    return this;
  }

  rect(ink: "main" | "detail", x: number, y: number, z: number, w: number, h: number): this {
    const a = w / 2, b = h / 2;
    return this.line(ink, [[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z]], true);
  }

  build(): PartGeometry {
    const fill = new BufferGeometry();
    fill.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3));
    fill.setAttribute("tone", new BufferAttribute(new Float32Array(this.tone), 1));
    return { fill, main: segments(this.lines.main), detail: segments(this.lines.detail) };
  }
}

function segments(list: number[]): LineSegmentsGeometry {
  const g = new LineSegmentsGeometry();
  // An instanced geometry with nothing in it still needs its attributes.
  g.setPositions(list.length ? list : [0, 0, 0, 0, 0, 0]);
  return g;
}

function poly(pts: [number, number][]): Shape {
  const s = new Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}
function rectShape(x0: number, y0: number, x1: number, y1: number): Shape {
  return poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
}
function rectHole(x0: number, y0: number, x1: number, y1: number): Path {
  const p = new Path();
  p.moveTo(x0, y0).lineTo(x0, y1).lineTo(x1, y1).lineTo(x1, y0).closePath();
  return p;
}
function roundHole(x: number, y: number, r: number): Path {
  const p = new Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
}

/** Case half-sizes. */
export const CASE = { x: 190, y: 220, z: 95 };
const BOARD_Z = -66;

/* ── Fan rotor, unit radius, facing +z ── */
export function rotor(): PartGeometry {
  const s = new Sketch();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const at = (r: number, t: number): [number, number] => [Math.cos(a + t) * r, Math.sin(a + t) * r];
    const sh = new Shape();
    sh.moveTo(...at(0.26, 0));
    sh.quadraticCurveTo(...at(0.62, 0.02), ...at(0.93, 0.36));
    sh.quadraticCurveTo(...at(0.97, 0.56), ...at(0.91, 0.78));
    sh.quadraticCurveTo(...at(0.6, 0.62), ...at(0.26, 0.6));
    s.add(new ShapeGeometry(sh, 6), { tone: 0.66, ink: "detail" });
  }
  // The hub goes on both faces: a rotor is also seen from behind.
  s.add(new CylinderGeometry(0.28, 0.28, 0.12, 24), { tone: LIGHT, rot: [Math.PI / 2, 0, 0] });
  return s.build();
}

/** Square fan frame with a round opening, centred, `depth` thick, facing z. */
function fanFrame(size: number, depth: number, s: Sketch, look: Look) {
  const h = size / 2;
  const c = h * 0.8;
  const sh = poly([
    [-c, -h], [c, -h], [h, -c], [h, c], [c, h], [-c, h], [-h, c], [-h, -c],
  ]);
  sh.holes.push(roundHole(0, 0, h * 0.93));
  s.plate(sh, depth, look);
}

/* ── Case shell ── */
export function caseShell(): PartGeometry {
  const s = new Sketch();
  const { x, y, z } = CASE;
  // Tray behind the board, with cable grommets.
  const tray = rectShape(-x, -y, x, y);
  for (const gy of [130, 40, -50]) tray.holes.push(rectHole(78, gy - 30, 96, gy + 30));
  s.plate(tray, 5, { tone: 0.2, ink: "detail", at: [0, 0, -z + 3] });
  for (const tz of [-z + 0.5, -z + 5.5]) s.rect("main", 0, 0, tz, x * 2, y * 2);
  // Rear: I/O, exhaust, seven slots, PSU bay. Drawn in (z, y), turned to face -x.
  const rear = rectShape(-z, -y, z, y);
  rear.holes.push(rectHole(-62, 92, -18, 192), roundHole(36, 138, 47), rectHole(-82, -210, 50, -120));
  s.plate(rear, 5, { tone: 0.42, at: [-x + 2, 0, 0], rot: [0, -Math.PI / 2, 0] });
  for (let i = 0; i < 6; i++) s.box(-x - 1, -80 + i * 25, -3, 3, 13, 108, { tone: HOLE, ink: "detail" });
  // Floor and top.
  s.box(0, -y + 3, 0, x * 2, 6, z * 2, { tone: 0.4 });
  const top = rectShape(-x, -z, x, z);
  for (let i = 0; i < 9; i++) top.holes.push(rectHole(-140 + i * 24, -58, -130 + i * 24, 58));
  s.plate(top, 6, { tone: 0.46, ink: "detail", at: [0, y - 3, 0], rot: [-Math.PI / 2, 0, 0] });
  s.line("main", [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]], true);
  // Glass-side rails, and the shroud over the PSU bay.
  s.box(x - 6, 0, z - 5, 12, y * 2 - 12, 10, { tone: 0.5 });
  s.box(-x + 6, 0, z - 5, 12, y * 2 - 12, 10, { tone: 0.5 });
  s.box(0, -114, 2, x * 2 - 10, 6, z * 2 - 14, { tone: 0.5 });
  // Drive cage in the basement.
  s.box(112, -166, -10, 92, 92, 110, { tone: 0.3 });
  for (const dy of [-190, -166, -142]) s.box(112, dy, 46, 80, 14, 3, { tone: MID, ink: "detail" });
  // Top I/O near the front edge, and the feet.
  s.cyl(x - 22, y + 2, 34, 9, 5, "y", { tone: LIGHT });
  for (const dz of [6, -18, -42]) s.box(x - 22, y + 1.5, dz, 9, 4, 17, { tone: HOLE, ink: "detail" });
  for (const fx of [-x + 34, x - 34]) for (const fz of [-z + 22, z - 22]) {
    s.box(fx, -y - 8, fz, 52, 16, 26, { tone: 0.16 });
  }
  return s.build();
}
export const CASE_FANS: FanSpot[] = [{ at: [-CASE.x + 10, 138, 36], r: 45, axis: "x", dir: -1 }];

/* ── Case front: mesh frame with three intakes ── */
const FRONT_FANS = [136, 0, -136];
export function caseFront(): PartGeometry {
  const s = new Sketch();
  const { x, y, z } = CASE;
  const sh = poly([
    [-z, -y], [z, -y], [z, y - 22], [z - 22, y], [-z, y],
  ]);
  for (const fy of FRONT_FANS) sh.holes.push(roundHole(0, fy, 60));
  s.plate(sh, 16, { tone: 0.56, at: [x + 10, 0, 0], rot: [0, -Math.PI / 2, 0] });
  const fx = x + 18.5;
  for (const fy of FRONT_FANS) {
    for (const r of [44, 28]) {
      const ring: V3[] = Array.from({ length: 32 }, (_, i) => {
        const a = (i / 32) * Math.PI * 2;
        return [fx - 4, fy + Math.cos(a) * r, Math.sin(a) * r];
      });
      s.line("detail", ring, true);
    }
    s.line("detail", [[fx - 4, fy - 60, 0], [fx - 4, fy + 60, 0]]);
    s.line("detail", [[fx - 4, fy, -60], [fx - 4, fy, 60]]);
    for (const [dy, dz] of [[56, 74], [-56, 74], [56, -74], [-56, -74]] as const) {
      s.line("detail", [[fx, fy + dy - 5, dz], [fx, fy + dy + 5, dz]]);
    }
  }
  return s.build();
}
export const FRONT_FAN_SPOTS: FanSpot[] = FRONT_FANS.map((fy) => ({
  at: [CASE.x + 6, fy, 0], r: 58, axis: "x", dir: 1,
}));

/* ── Glass side ── */
export function caseGlass(): PartGeometry {
  const s = new Sketch();
  const { x, y, z } = CASE;
  const gz = z + 3;
  s.box(0, 0, gz, x * 2 - 6, y * 2 - 6, 4, { tone: LIGHT });
  const f = gz + 2.4;
  for (const o of [0, 34, 92]) {
    s.line("detail", [[-x + 34 + o, y - 190, f], [-x + 150 + o, y - 34, f]]);
  }
  s.line("detail", [[x - 120, -y + 40, f], [x - 50, -y + 134, f]]);
  for (const sx of [-x + 18, x - 18]) for (const sy of [-y + 18, y - 18]) {
    s.cyl(sx, sy, gz + 3, 6, 5, "z", { tone: LIGHT });
  }
  return s.build();
}

/* ── Motherboard ── */
export function board(): PartGeometry {
  const s = new Sketch();
  const z = BOARD_Z + 4;
  const sh = poly([
    [-170, -84], [62, -84], [62, 60], [56, 66], [56, 100], [62, 106], [62, 196], [-170, 196],
  ]);
  s.plate(sh, 7, { tone: DEEP, at: [0, 0, BOARD_Z] });
  // Rear I/O with ports, VRM heatsinks with fins.
  s.box(-158, 142, z + 18, 30, 100, 36, { tone: MID });
  for (const py of [176, 154, 132, 110]) s.box(-174, py, z + 18, 3, 13, 22, { tone: HOLE, ink: "detail" });
  s.box(-130, 124, z + 12, 18, 106, 24, { tone: LIGHT });
  for (let i = 0; i < 7; i++) s.line("detail", [[-139, 80 + i * 15, z + 24.3], [-121, 80 + i * 15, z + 24.3]]);
  s.box(-66, 182, z + 10, 92, 16, 20, { tone: LIGHT });
  for (let i = 0; i < 7; i++) s.line("detail", [[-104 + i * 13, 174, z + 20.3], [-104 + i * 13, 190, z + 20.3]]);
  // Socket with its lever.
  s.box(-68, 124, z + 2, 74, 74, 6, { tone: MID });
  s.box(-68, 124, z + 5, 58, 58, 2, { tone: HOLE, ink: "detail" });
  s.line("main", [[-24, 92, z + 4], [-24, 160, z + 4], [-30, 160, z + 4]]);
  // Four DIMM slots.
  for (let i = 0; i < 4; i++) s.box(-4 + i * 16, 124, z + 4, 8, 128, 8, { tone: i % 2 ? MID : 0.16, ink: i % 2 ? "main" : "detail" });
  // 24-pin power, SATA.
  s.box(54, 22, z + 8, 14, 52, 16, { tone: MID });
  for (let i = 0; i < 5; i++) s.line("detail", [[47, 2 + i * 10, z + 16.3], [61, 2 + i * 10, z + 16.3]]);
  for (const sy of [-30, -50]) s.box(56, sy, z + 6, 12, 14, 12, { tone: HOLE, ink: "detail" });
  // x16 slots, one steel-clad, and the M.2 bays.
  s.box(-66, 6, z + 5, 140, 10, 10, { tone: LIGHT });
  s.line("detail", [[-134, 6, z + 10.3], [2, 6, z + 10.3]]);
  s.box(-66, -56, z + 5, 140, 9, 9, { tone: HOLE, ink: "detail" });
  for (const my of [52, -26]) {
    s.box(-108, my, z + 3, 8, 26, 6, { tone: HOLE, ink: "main" });
    s.rect("detail", -54, my, z, 96, 24);
    s.cyl(-2, my, z + 2, 4, 5, "z", { tone: LIGHT, ink: "detail" });
  }
  // Chipset heatsink.
  s.box(24, -46, z + 6, 44, 50, 12, { tone: LIGHT });
  for (const o of [-14, 0, 14]) s.line("detail", [[10 + Math.max(0, o), -64, z + 12.3], [38 + Math.min(0, o), -28, z + 12.3]]);
  // Coin cell and traces.
  s.cyl(-148, 18, z + 2, 10, 5, "z", { tone: LIGHT });
  for (let i = 0; i < 4; i++) {
    s.line("detail", [[-26 + i * 6, 82, z], [-26 + i * 6, 72 - i * 3, z], [2 + i * 8, 48 - i * 4, z], [2 + i * 8, 18, z]]);
    s.line("detail", [[-160, -20 - i * 7, z], [-142, -20 - i * 7, z], [-130, -32 - i * 7, z]]);
  }
  for (const [hx, hy] of [[-162, -76], [54, -76], [54, 188], [-162, 188], [-162, 60]] as const) {
    s.cyl(hx, hy, z, 4, 2, "z", { tone: HOLE, ink: "detail" });
  }
  return s.build();
}

/* ── CPU ── */
export function cpu(): PartGeometry {
  const s = new Sketch();
  const z = BOARD_Z + 13;
  s.box(-68, 124, z, 60, 60, 5, { tone: DEEP });
  const w = 24, n = 17;
  s.plate(poly([[-w, -n], [-n, -n], [-n, -w], [n, -w], [n, -n], [w, -n], [w, n], [n, n], [n, w], [-n, w], [-n, n], [-w, n]]), 7,
    { tone: 1, at: [-68, 124, z + 5] });
  const f = z + 9;
  s.line("detail", [[-82, 134, f], [-54, 134, f]]);
  s.line("detail", [[-82, 126, f], [-60, 126, f]]);
  s.line("detail", [[-82, 118, f], [-66, 118, f]]);
  s.line("main", [[-95, 102, z + 2.8], [-95, 97, z + 2.8], [-90, 97, z + 2.8]], true);
  for (let i = 0; i < 7; i++) {
    s.line("detail", [[-86 + i * 6, 95, z - 2.7], [-86 + i * 6, 153, z - 2.7]]);
    s.line("detail", [[-97, 106 + i * 6, z - 2.7], [-39, 106 + i * 6, z - 2.7]]);
  }
  return s.build();
}

/* ── RAM ── */
const STICK_ORDER = [1, 3, 0, 2];
export function ram(sticks: number): PartGeometry {
  const s = new Sketch();
  for (const i of STICK_ORDER.slice(0, sticks)) {
    const x = -4 + i * 16;
    const z = BOARD_Z + 13;
    // PCB, then a heat spreader with a stepped top.
    s.box(x, 124, z + 8, 3, 122, 14, { tone: DEEP, ink: "detail" });
    const sh = poly([[-61, 0], [61, 0], [61, 28], [44, 36], [-30, 36], [-40, 28], [-61, 28]]);
    // Drawn lying down: turned so its length runs up the board and its top faces out.
    s.plate(sh, 9, { tone: MID, at: [x, 124, z + 10], basis: true });
    s.box(x, 131, z + 47, 6, 66, 4, { tone: 1, ink: "detail" });
    for (let k = 0; k < 4; k++) {
      for (const side of [-4.7, 4.7]) {
        s.line("detail", [[x + side, 92 + k * 16, z + 16], [x + side, 106 + k * 16, z + 34]]);
      }
    }
    for (let k = 0; k < 10; k++) s.line("detail", [[x + 1.8, 72 + k * 11.5, z + 2], [x + 1.8, 72 + k * 11.5, z + 8]]);
  }
  return s.build();
}
/* ── M.2 SSD ── */
export function ssd(count: number): PartGeometry {
  const s = new Sketch();
  for (const y of [52, -26].slice(0, count)) {
    const z = BOARD_Z + 12;
    s.box(-54, y, z, 100, 25, 4, { tone: DEEP });
    s.box(-82, y, z + 4, 24, 17, 5, { tone: LIGHT });
    s.box(-52, y, z + 4, 22, 17, 5, { tone: MID });
    s.box(-23, y, z + 4, 22, 17, 5, { tone: MID });
    s.line("detail", [[-60, y, z + 6.8], [-44, y, z + 6.8]]);
    s.line("detail", [[-31, y, z + 6.8], [-15, y, z + 6.8]]);
    for (let i = 0; i < 4; i++) s.line("detail", [[-104, y - 8 + i * 5, z + 2.3], [-98, y - 8 + i * 5, z + 2.3]]);
    s.cyl(-5, y, z, 4, 6, "z", { tone: HOLE, ink: "detail" });
  }
  return s.build();
}

/* ── Tower cooler, fans front and back ── */
const COOLER = { x: -68, y: 124, z: 12, w: 50, h: 124, d: 88 };
export function cooler(): PartGeometry {
  const s = new Sketch();
  const { x, y, z, w, h, d } = COOLER;
  // Cold plate and heat pipes.
  s.box(x, y, BOARD_Z + 26, 48, 48, 10, { tone: LIGHT });
  for (const py of [-42, -20, 20, 42]) {
    s.cyl(x, y + py, z - d / 2 - 3, 4, 14, "z", { tone: LIGHT, ink: "detail" });
    s.line("main", [[x, y + py, z - d / 2 - 8], [x, y + py * 0.4, BOARD_Z + 30]]);
  }
  // Fin stack: a solid block with fin lines reads better than real gaps.
  s.box(x, y, z, w, h, d, { tone: 0.4 });
  for (let i = 1; i < 11; i++) {
    const fz = z - d / 2 + (d / 11) * i;
    s.line("detail", [[x - w / 2 - 0.4, y - h / 2 - 0.4, fz], [x + w / 2 + 0.4, y - h / 2 - 0.4, fz]]);
    s.line("detail", [[x - w / 2 - 0.4, y + h / 2 + 0.4, fz], [x + w / 2 + 0.4, y + h / 2 + 0.4, fz]]);
  }
  // Top plate with pipe ends.
  s.box(x, y, z + d / 2 + 3, w, h, 6, { tone: LIGHT });
  for (const py of [-42, -20, 20, 42]) s.cyl(x, y + py, z + d / 2 + 7, 4.5, 3, "z", { tone: 1, ink: "detail" });
  s.box(x, y, z + d / 2 + 6.5, 20, 20, 1.5, { tone: DEEP, ink: "detail" });
  for (const sx of [1, -1] as const) {
    fanFrame(108, 22, s, { tone: MID, at: [x + sx * (w / 2 + 12), y, z], rot: [0, Math.PI / 2, 0] });
  }
  return s.build();
}
export const COOLER_FANS: FanSpot[] = [1, -1].map((sx) => ({
  at: [COOLER.x + sx * (COOLER.w / 2 + 18), COOLER.y, COOLER.z], r: 49, axis: "x", dir: sx as 1 | -1,
}));

/* ── Graphics card: drawn around its own centre, fans facing +z ── */
export const GPU = { at: [-36, -22, -2] as V3, len: 264, h: 108, t: 44 };
const GPU_FANS_X = [-86, 0, 86];
export function gpu(): PartGeometry {
  const s = new Sketch();
  const { h, t } = GPU;
  // PCB + backplate, then the angular shroud with three wells.
  s.box(0, 0, -t / 2 + 3, 258, h - 10, 6, { tone: DEEP });
  const sh = poly([
    [-128, -40], [-118, -54], [-54, -54], [-46, -48], [46, -48], [54, -54], [120, -54], [132, -42],
    [132, 40], [118, 54], [56, 54], [46, 46], [-46, 46], [-56, 54], [-118, 54], [-128, 44],
  ]);
  for (const x of GPU_FANS_X) sh.holes.push(roundHole(x, 0, 38));
  s.plate(sh, t - 12, { tone: MID, at: [0, 0, 4] });
  // Fin floor seen through the wells.
  for (const x of GPU_FANS_X) s.disc(x, 0, 4, 39, { tone: HOLE, ink: "none" });
  // Accent cuts on the face.
  const f = t / 2 - 1.6;
  for (const sx of [-43, 43]) {
    s.line("detail", [[sx - 6, 40, f], [sx + 6, 22, f]]);
    s.line("detail", [[sx - 6, -40, f], [sx + 6, -22, f]]);
  }
  s.line("main", [[-122, 0, f], [-126, 30, f]]);
  // Gold fingers, power socket, light bar along the top edge.
  s.box(-62, -h / 2 - 1, -t / 2 + 3, 96, 12, 4, { tone: LIGHT });
  for (let i = 0; i < 11; i++) s.line("detail", [[-106 + i * 9, -h / 2 + 1, -t / 2 + 5.2], [-106 + i * 9, -h / 2 - 7, -t / 2 + 5.2]]);
  s.box(60, h / 2, -2, 30, 9, 16, { tone: HOLE });
  s.box(-40, h / 2 + 0.5, 4, 96, 4, 10, { tone: 1, ink: "detail" });
  // Bracket with ports.
  s.box(-135, -4, 0, 4, h + 18, t, { tone: LIGHT });
  for (const py of [34, 10, -14]) s.box(-138, py, 0, 3, 16, 9, { tone: HOLE, ink: "detail" });
  // Backplate art.
  const b = -t / 2 - 0.4;
  for (const o of [0, 22, 44]) s.line("detail", [[40 + o, -36, b], [78 + o, 36, b]]);
  s.rect("detail", -50, 0, b, 90, 26);
  return s.build();
}
export const GPU_FANS: FanSpot[] = GPU_FANS_X.map((x) => ({ at: [x, 0, 14], r: 36, axis: "z", dir: 1 }));

/* ── Power supply ── */
const PSU = { x: -116, y: -165, z: -14, w: 136, h: 88, d: 128 };
export function psu(): PartGeometry {
  const s = new Sketch();
  const { x, y, z, w, h, d } = PSU;
  s.box(x, y, z, w, h, d, { tone: MID });
  const f = z + d / 2 + 0.6;
  // Fan well and wire grille on the glass side.
  s.disc(x - 18, y, f, 37, { tone: HOLE, ink: "main" });
  // Rating label.
  s.box(x + 44, y, f, 34, 62, 1, { tone: 1, ink: "detail" });
  for (const ly of [20, 10, 0, -10]) s.line("detail", [[x + 34, y + ly, f + 1], [x + (ly === 0 ? 46 : 54), y + ly, f + 1]]);
  // Back: socket and rocker switch.
  s.box(x - w / 2 - 1, y + 10, z + 26, 3, 34, 30, { tone: HOLE });
  s.box(x - w / 2 - 1, y - 24, z + 26, 3, 18, 22, { tone: LIGHT, ink: "detail" });
  for (let i = 0; i < 5; i++) s.line("detail", [[x - w / 2 - 0.5, y - 34 + i * 17, z - 50], [x - w / 2 - 0.5, y - 34 + i * 17, z]]);
  // Modular sockets and a loom leaving the front.
  const px = x + w / 2;
  for (const [sy, sz] of [[22, 30], [22, -10], [-20, 30]] as const) s.box(px + 2, y + sy, z + sz, 4, 18, 28, { tone: HOLE, ink: "detail" });
  s.box(px + 8, y - 20, z - 14, 16, 20, 34, { tone: LIGHT });
  for (let i = 0; i < 4; i++) {
    const cz = z - 26 + i * 8;
    const pts: V3[] = Array.from({ length: 11 }, (_, k) => {
      const u = k / 10;
      return [px + 16 + u * 40, y - 20 + Math.sin(u * Math.PI * 0.9) * (14 + i * 2) - u * 18, cz];
    });
    s.line("main", pts);
  }
  return s.build();
}
export const PSU_FANS: FanSpot[] = [{ at: [PSU.x - 18, PSU.y, PSU.z + PSU.d / 2 + 2.5], r: 33, axis: "z", dir: 1 }];

/* ── Ghosts: the few lines that still say which part is missing ── */
function ring(s: Sketch, x: number, y: number, z: number, r: number, axis: "x" | "z") {
  s.line("main", Array.from({ length: 36 }, (_, i): V3 => {
    const a = (i / 36) * Math.PI * 2;
    const u = Math.cos(a) * r, v = Math.sin(a) * r;
    return axis === "z" ? [x + u, y + v, z] : [x, y + u, z + v];
  }), true);
}
export type GhostKind = Exclude<SlotKey, "case"> | "case-shell" | "case-front" | "case-glass";
export function ghost(kind: GhostKind): LineSegmentsGeometry {
  const s = new Sketch();
  const { x, y, z } = CASE;
  switch (kind) {
    case "case-shell":
      s.box(0, 0, 0, x * 2, y * 2, z * 2);
      s.line("main", [[-x, -114, z], [x, -114, z]]);
      ring(s, -x, 138, 36, 45, "x");
      break;
    case "case-front":
      s.line("main", [[x + 18, -y, -z], [x + 18, y, -z], [x + 18, y, z], [x + 18, -y, z]], true);
      for (const fy of FRONT_FANS) ring(s, x + 18, fy, 0, 60, "x");
      break;
    case "case-glass":
      s.rect("main", 0, 0, z + 3, x * 2, y * 2);
      break;
    case "motherboard":
      s.rect("main", -54, 56, BOARD_Z, 232, 280);
      s.rect("main", -68, 124, BOARD_Z, 70, 70);
      s.rect("main", 20, 124, BOARD_Z, 62, 128);
      s.rect("main", -66, 6, BOARD_Z, 140, 12);
      s.rect("main", 24, -46, BOARD_Z, 44, 50);
      break;
    case "cpu":
      s.rect("main", -68, 124, BOARD_Z + 13, 60, 60);
      s.rect("main", -68, 124, BOARD_Z + 19, 44, 44);
      break;
    case "ram":
      for (const i of [1, 3]) s.box(-4 + i * 16, 124, BOARD_Z + 36, 8, 122, 46);
      break;
    case "ssd":
      s.box(-54, 52, BOARD_Z + 14, 100, 25, 8);
      break;
    case "cooling":
      s.box(COOLER.x, COOLER.y, COOLER.z, COOLER.w + 46, COOLER.h, COOLER.d);
      for (const sx of [1, -1]) ring(s, COOLER.x + sx * (COOLER.w / 2 + 23), COOLER.y, COOLER.z, 42, "x");
      break;
    case "gpu":
      s.box(0, 0, 0, 258, GPU.h, GPU.t);
      for (const gx of GPU_FANS_X) ring(s, gx, 0, GPU.t / 2, 37, "z");
      break;
    case "psu":
      s.box(PSU.x, PSU.y, PSU.z, PSU.w, PSU.h, PSU.d);
      ring(s, PSU.x - 18, PSU.y, PSU.z + PSU.d / 2, 35, "z");
      break;
  }
  const g = s.build();
  g.fill.dispose();
  g.detail.dispose();
  return g.main;
}

/* ── Turntable ── */
export function turntable(r: number): { arc: LineSegmentsGeometry; ticks: LineSegmentsGeometry } {
  const arc: number[] = [];
  const ticks: number[] = [];
  const p = (a: number, k: number): V3 => [Math.sin(a) * k, 0, Math.cos(a) * k];
  const n = 96;
  const from = Math.PI * 0.12, to = Math.PI * 1.9;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n;
    arc.push(...p(a, r), ...p(b, r));
  }
  arc.push(...p(to, r), ...p(to - 0.09, r - 18), ...p(to, r), ...p(to - 0.09, r + 18));
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ticks.push(...p(a, r - 16), ...p(a, r - (i % 4 ? 24 : 36)));
  }
  return { arc: segments(arc), ticks: segments(ticks) };
}
