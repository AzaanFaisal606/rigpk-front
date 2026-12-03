import {
  CircleGeometry, Color, DoubleSide, FrontSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera,
  Scene, ShaderMaterial, Vector3, WebGLRenderer, type BufferGeometry, type Object3D,
} from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import type { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { gsap } from "gsap";
import type { SlotKey } from "@/lib/types";
import * as geo from "./pc-rig-geometry";
import { easeFrom, leaveEase, nearestTurn, seatEase } from "./pc-rig-math";

// The 3D PC on the account's build stage. Plain class, no React: PcStage owns
// the markup and hears about anchors through onFrame. One rAF loop, and it only
// runs while something is moving.

const NEUTRAL = -0.6;                     // three-quarter view: glass side + front
const TURN = (Math.PI * 2) / 24;          // 24 s a turn
const TILT = 0.21;                        // camera looks slightly down
const RADIUS = 338;                       // half-width the turntable needs
const ASSEMBLED_ZOOM = 1.1;
const FOV = 13;
const SECONDS_HOME = 2.1;
const SWING = 0.55;                       // how far off neutral it arrives

export interface RigSlots { filled: Record<SlotKey, boolean>; sticks: number; drives: number }

export interface RigOptions {
  host: HTMLElement;
  slots: RigSlots;
  reduced: boolean;
  /** Screen anchors in host pixels: [x, y] per slot, reused between calls. */
  onFrame: (anchors: Record<SlotKey, [number, number]>) => void;
  onToggle: (exploded: boolean) => void;
  onLost: () => void;
}

interface Node {
  slot: SlotKey;
  group: Group;
  inner: Group;               // centre-of-part frame, for parts that turn as they leave
  fill: Mesh;
  main: LineSegments2;
  detail: LineSegments2;
  ghost: LineSegments2;
  rotors: Group;
  mat: ShaderMaterial;
  out: Vector3;               // travel when exploded
  flip: number;               // x-rotation while seated, unwound on the way out
  step: number;               // order in the assembly
  e: number;                  // 0 seated, 1 out
  hot: number;                // 0..1 hover lift
}

const fillVertex = /* glsl */ `
  attribute float tone;
  varying float vTone;
  void main() {
    vTone = tone;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fillFragment = /* glsl */ `
  uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
  uniform float hot;
  varying float vTone;
  void main() {
    float t = clamp(vTone + hot * 0.28, 0.0, 1.0) * 3.0;
    vec3 c = t < 1.0 ? mix(c0, c1, t) : t < 2.0 ? mix(c1, c2, t - 1.0) : mix(c2, c3, t - 2.0);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export class PcRig {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 1, 9000);
  private spin = new Group();             // yaw + tilt
  private nodes: Node[] = [];
  private rotors: { obj: Object3D; dir: number }[] = [];
  private disposables: { dispose(): void }[] = [];
  private palette = { c0: new Color(), c1: new Color(), c2: new Color(), c3: new Color() };
  private lineMain: LineMaterial;
  private lineDetail: LineMaterial;
  private lineGhost: LineMaterial;
  private lineRing: LineMaterial;
  private glassMat: MeshBasicMaterial;
  private floorMat: MeshBasicMaterial;
  private floor = new Group();
  private rotorFill: BufferGeometry;
  private rotorMain: LineSegmentsGeometry;
  private rotorDetail: LineSegmentsGeometry;
  private anchors = {} as Record<SlotKey, [number, number]>;

  private exploded = false;
  private tl: gsap.core.Timeline | null = null;
  private s = { yaw: NEUTRAL, tilt: 0, turn: 0, zoom: ASSEMBLED_ZOOM, fan: 0 };
  private vel = 0;
  private dragging = false;
  private hover: SlotKey | null = null;
  private w = 0;
  private h = 0;
  private visible = true;
  private raf = 0;
  private last = 0;
  private intro: gsap.core.Timeline | null = null;
  private dead = false;

  constructor(private o: RigOptions) {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    // Throws when WebGL is unavailable; PcStage falls back to the flat art.
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setClearColor(0x000000, 0);
    canvas.addEventListener("webglcontextlost", this.lost);

    const line = (extra: Partial<LineMaterial> = {}) =>
      this.keep(new LineMaterial({ color: 0xffffff, linewidth: 2, ...extra }));
    this.lineMain = line();
    this.lineDetail = line({ linewidth: 1.1 });
    this.lineGhost = line({ linewidth: 1.5, dashed: true, dashSize: 9, gapSize: 7 });
    this.lineRing = line({ linewidth: 2 });
    this.glassMat = this.keep(new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false, side: DoubleSide }));
    this.floorMat = this.keep(new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false }));

    const r = geo.rotor();
    this.rotorFill = this.keep(r.fill);
    this.rotorMain = this.keep(r.main);
    this.rotorDetail = this.keep(r.detail);

    this.scene.add(this.spin);
    this.buildParts();
    this.buildFloor();
    this.setSlots(o.slots);
    this.readTheme();
    this.camera.position.set(0, 0, 1000);
    o.host.append(canvas);

    if (o.reduced) {
      // No intro to play: show the outcome, open and still.
      this.apply(true);
      this.exploded = true;
      queueMicrotask(() => { if (!this.dead) o.onToggle(true); });
    } else this.s.yaw = NEUTRAL - SWING;
    document.addEventListener("visibilitychange", this.wake);
  }

  /* ── Public ── */

  /** Canvas size in CSS px, and the free width between the card columns. */
  resize(width: number, height: number, freeWidth: number) {
    if (!width || !height || this.dead) return;
    this.w = width;
    this.h = height;
    const small = width < 640;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
    this.renderer.setSize(width, height);
    const px = Math.min((freeWidth * 0.98) / (RADIUS * 2), (height - (small ? 120 : 94)) / 575);
    const dist = height / (2 * px * Math.tan((FOV * Math.PI) / 360));
    this.camera.aspect = width / height;
    this.camera.position.z = dist;
    this.camera.near = Math.max(10, dist - 620);
    this.camera.far = dist + 620;
    // Sit high, so the turntable clears the button in both views.
    this.camera.setViewOffset(width, height, 0, small ? 38 : 48, width, height);
    this.camera.updateProjectionMatrix();
    this.lineMain.linewidth = small ? 1.5 : 2;
    this.lineDetail.linewidth = small ? 0.8 : 1.1;
    this.lineGhost.linewidth = small ? 1.2 : 1.5;
    this.lineRing.linewidth = small ? 1.4 : 2;
    this.draw();
  }

  /** Once, as the stage comes in: the PC swings round to neutral, then opens. */
  playIntro() {
    if (this.o.reduced) return;
    this.intro = gsap.timeline({ onComplete: () => { this.intro = null; } })
      .to(this.s, { yaw: NEUTRAL, duration: 1.15, ease: "power3.out" }, 0)
      .call(() => this.go(true), undefined, 0.8);
    this.wake();
  }

  toggle(next = !this.exploded) {
    this.stopIntro();
    this.go(next);
  }

  private stopIntro() {
    this.intro?.kill();
    this.intro = null;
  }

  private go(next: boolean) {
    if (this.dead || next === this.exploded) return;
    this.exploded = next;
    this.o.onToggle(next);
    this.tl?.kill();
    this.tl = null;
    if (this.o.reduced) {
      this.apply(next);
      this.vel = 0;
      this.draw();
      return;
    }
    if (next) this.explode();
    else this.assemble();
    this.wake();
  }

  isExploded() { return this.exploded; }

  setHover(slot: SlotKey | null) {
    if (this.hover === slot) return;
    this.hover = slot;
    if (this.o.reduced) for (const n of this.nodes) n.hot = n.slot === slot ? 1 : 0;
    this.wake();
  }

  setVisible(v: boolean) {
    this.visible = v;
    this.wake();
  }

  setSlots(next: RigSlots) {
    const prev = this.o.slots;
    this.o.slots = next;
    for (const n of this.nodes) {
      if (n.slot === "ram" && next.sticks !== prev.sticks) this.swap(n, geo.ram(next.sticks));
      if (n.slot === "ssd" && next.drives !== prev.drives) this.swap(n, geo.ssd(next.drives));
      const on = next.filled[n.slot];
      n.fill.visible = n.main.visible = n.detail.visible = n.rotors.visible = on;
      n.ghost.visible = !on;
    }
    this.wake();
  }

  /** Colours come from the stage's CSS, so both themes work. */
  readTheme() {
    const css = getComputedStyle(this.o.host);
    const get = (name: string, fallback: string) => new Color(css.getPropertyValue(name).trim() || fallback);
    const maroon = get("--purple", "#873260");
    const deep = get("--pcs-deep", "#5b1f40");
    const black = new Color(0x000000);
    this.palette.c0.copy(deep).lerp(black, 0.62);
    this.palette.c1.copy(deep);
    this.palette.c2.copy(maroon).lerp(deep, 0.35);
    this.palette.c3.copy(get("--pcs-lift", "#c86a9c"));
    const ink = get("--pcs-ink", "#ffffff");
    this.lineMain.color.copy(ink);
    this.lineDetail.color.copy(ink).lerp(maroon, 0.42);
    this.lineGhost.color.copy(ink).lerp(maroon, 0.3);
    this.lineRing.color.copy(ink).lerp(maroon, 0.25);
    this.wake();
  }

  dragStart(): boolean {
    if (!this.exploded) return false;
    this.stopIntro();
    this.dragging = true;
    this.vel = 0;
    this.wake();
    return true;
  }

  dragMove(dx: number, dy: number, dt: number) {
    if (!this.dragging) return;
    const turn = dx * 0.0085;
    this.s.yaw += turn;
    this.s.tilt = Math.max(-0.24, Math.min(0.4, this.s.tilt + dy * 0.0035));
    const v = turn / Math.max(0.008, dt);
    this.vel = this.vel * 0.6 + Math.max(-7, Math.min(7, v)) * 0.4;
    this.wake();
  }

  dragEnd(idle: boolean) {
    if (!this.dragging) return;
    this.dragging = false;
    if (idle || this.o.reduced || !this.exploded) this.vel = 0;
    this.wake();
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.intro?.kill();
    this.tl?.kill();
    document.removeEventListener("visibilitychange", this.wake);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener("webglcontextlost", this.lost);
    for (const n of this.nodes) this.drop(n);
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }

  /* ── Choreography ── */

  private explode() {
    const tl = gsap.timeline();
    const lastStep = 6;
    for (const n of this.nodes) {
      // A part caught mid-flight turns round at once; seated ones wait their turn.
      const at = n.e > 0.002 ? 0 : (lastStep - n.step) * 0.085;
      tl.to(n, { e: 1, duration: 1.25, ease: leaveEase }, at);
    }
    tl.to(this.s, { zoom: 1, duration: 1.4, ease: "power2.inOut" }, 0);
    tl.to(this.s, { fan: 1, duration: 1.6, ease: "power1.in" }, 0.2);
    tl.to(this.s, { turn: TURN, duration: 2.2, ease: "power2.inOut" }, 0.5);
    this.tl = tl;
  }

  private assemble() {
    const s = this.s;
    const y0 = s.yaw;
    const y1 = nearestTurn(y0, NEUTRAL);
    // Leave at the speed it was turning, or the hand-over would hitch.
    const m0 = Math.max(-5, Math.min(5, this.vel * SECONDS_HOME));
    s.turn = 0;
    this.vel = 0;
    this.dragging = false;
    const u = { v: 0 };
    const tl = gsap.timeline();
    tl.to(u, {
      v: 1, duration: SECONDS_HOME, ease: "none",
      onUpdate: () => { s.yaw = easeFrom(y0, m0, y1, u.v); },
      onComplete: () => { s.yaw = NEUTRAL; },
    }, 0);
    for (const n of this.nodes) {
      const at = n.e < 0.998 ? 0 : 0.05 + n.step * 0.17;
      tl.to(n, { e: 0, duration: 1, ease: seatEase }, at);
    }
    tl.to(s, { tilt: 0, duration: 1.3, ease: "power2.inOut" }, 0);
    tl.to(s, { fan: 0, duration: 1.6, ease: "power2.out" }, 0);
    tl.to(s, { zoom: ASSEMBLED_ZOOM, duration: 1.5, ease: "power2.inOut" }, 0.55);
    this.tl = tl;
  }

  /** Jumps straight to a state (reduced motion). */
  private apply(open: boolean) {
    for (const n of this.nodes) n.e = open ? 1 : 0;
    Object.assign(this.s, { zoom: open ? 1 : ASSEMBLED_ZOOM, yaw: open ? -NEUTRAL * 0.9 : NEUTRAL, tilt: 0, turn: 0, fan: 0 });
  }

  /* ── Loop ── */

  private wake = () => {
    if (this.dead || this.raf || !this.visible || document.hidden) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    this.raf = 0;
    if (this.dead || !this.visible || document.hidden) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    const s = this.s;
    let moving = !!this.intro || (!!this.tl && this.tl.progress() < 1) || this.dragging;

    if (this.exploded && !this.dragging && !this.o.reduced) {
      // A flick fades into the turntable's own speed.
      this.vel += (s.turn - this.vel) * (1 - Math.exp(-dt * 2.4));
      s.yaw += this.vel * dt;
      s.tilt += (0 - s.tilt) * (1 - Math.exp(-dt * 0.9));
      moving = true;
    }
    if (s.fan > 0.001) for (const r of this.rotors) r.obj.rotation.z -= r.dir * s.fan * 3.2 * dt;
    for (const n of this.nodes) {
      const want = n.slot === this.hover ? 1 : 0;
      if (Math.abs(want - n.hot) > 0.004) {
        n.hot += (want - n.hot) * (1 - Math.exp(-dt * 14));
        moving = true;
      } else n.hot = want;
    }
    this.draw();
    if (moving) this.raf = requestAnimationFrame(this.tick);
  };

  private v = new Vector3();

  private draw() {
    if (this.dead || !this.w) return;
    const s = this.s;
    this.spin.rotation.set(TILT + s.tilt, s.yaw, 0);
    this.spin.scale.setScalar(s.zoom);
    // Assembled, the PC sits dead centre; the open stack is centred by its offsets.
    for (const n of this.nodes) {
      const lift = n.hot * 16 * Math.min(1, 0.35 + Math.max(0, n.e));
      n.group.position.copy(n.out).multiplyScalar(n.e);
      n.group.position.z += n.slot === "case" && n.out.z < 0 ? -lift * 0.4 : lift;
      if (n.flip) n.inner.rotation.x = n.flip * (1 - Math.max(0, Math.min(1, (n.e - 0.1) / 0.8)));
      n.mat.uniforms.hot.value = n.hot;
    }
    this.renderer.render(this.scene, this.camera);
    for (const n of this.nodes) {
      const a = ANCHOR[n.slot];
      if (a.node !== undefined && a.node !== n.step) continue;
      this.v.set(a.at[0], a.at[1], a.at[2]);
      n.inner.localToWorld(this.v).project(this.camera);
      const out = (this.anchors[n.slot] ??= [0, 0]);
      out[0] = (this.v.x * 0.5 + 0.5) * this.w;
      out[1] = (-this.v.y * 0.5 + 0.5) * this.h;
    }
    this.o.onFrame(this.anchors);
  }

  /* ── Building ── */

  private keep<T extends { dispose(): void }>(x: T): T {
    this.disposables.push(x);
    return x;
  }

  private lost = (e: Event) => {
    e.preventDefault();
    this.o.onLost();
  };

  private buildParts() {
    const { sticks, drives } = this.o.slots;
    const add = (
      slot: SlotKey, step: number, part: geo.PartGeometry, out: [number, number, number],
      fans: geo.FanSpot[] = [], opts: { pivot?: [number, number, number]; flip?: number; glass?: boolean; ghost?: geo.GhostKind } = {},
    ) => {
      const group = new Group();
      const pivot = new Group();
      const inner = new Group();
      if (opts.pivot) pivot.position.set(...opts.pivot);
      group.add(pivot);
      pivot.add(inner);
      const mat = this.keep(new ShaderMaterial({
        vertexShader: fillVertex, fragmentShader: fillFragment, side: FrontSide,
        uniforms: {
          c0: { value: this.palette.c0 }, c1: { value: this.palette.c1 },
          c2: { value: this.palette.c2 }, c3: { value: this.palette.c3 }, hot: { value: 0 },
        },
        // Faces step back so the ink on their edges is never half buried.
        polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3,
      }));
      const fill = new Mesh(part.fill, opts.glass ? this.glassMat : mat);
      if (opts.glass) fill.renderOrder = 3;
      const main = new LineSegments2(part.main, this.lineMain);
      const detail = new LineSegments2(part.detail, this.lineDetail);
      const ghost = new LineSegments2(this.keep(geo.ghost(opts.ghost ?? (slot as geo.GhostKind))), this.lineGhost);
      ghost.computeLineDistances();
      const rotors = new Group();
      for (const f of fans) {
        const mount = new Group();
        mount.position.set(...f.at);
        if (f.axis === "x") mount.rotation.y = (f.dir * Math.PI) / 2;
        const blades = new Group();
        blades.scale.setScalar(f.r);
        const m = new Mesh(this.rotorFill, this.rotorMat(mat));
        blades.add(m, new LineSegments2(this.rotorMain, this.lineMain), new LineSegments2(this.rotorDetail, this.lineDetail));
        mount.add(blades);
        rotors.add(mount);
        this.rotors.push({ obj: blades, dir: f.dir });
      }
      inner.add(fill, main, detail, ghost, rotors);
      this.spin.add(group);
      const node: Node = {
        slot, group, inner, fill, main, detail, ghost, rotors, mat,
        out: new Vector3(...out), flip: opts.flip ?? 0, step, e: 0, hot: 0,
      };
      this.nodes.push(node);
    };
    add("case", 0, geo.caseShell(), [0, 0, -205], geo.CASE_FANS, { ghost: "case-shell" });
    add("motherboard", 1, geo.board(), [0, 0, -18]);
    add("cpu", 2, geo.cpu(), [0, 0, 62]);
    add("ram", 2, geo.ram(sticks), [26, 18, 98]);
    add("ssd", 2, geo.ssd(drives), [0, 0, 66]);
    add("cooling", 3, geo.cooler(), [0, 10, 142], geo.COOLER_FANS);
    add("gpu", 4, geo.gpu(), [6, -26, 208], geo.GPU_FANS, { pivot: geo.GPU.at, flip: Math.PI / 2 });
    add("psu", 5, geo.psu(), [-8, 0, 140], geo.PSU_FANS);
    add("case", 6, geo.caseFront(), [44, 0, -205], geo.FRONT_FAN_SPOTS, { ghost: "case-front" });
    add("case", 6, geo.caseGlass(), [0, 0, 178], [], { glass: true, ghost: "case-glass" });
  }

  private rotorMat(base: ShaderMaterial) {
    const m = this.keep(base.clone());
    m.side = DoubleSide;
    // clone() copies uniform values; share them, so theme and hover still reach it.
    m.uniforms = base.uniforms;
    return m;
  }

  private buildFloor() {
    const { arc, ticks } = geo.turntable(296);
    this.keep(arc);
    this.keep(ticks);
    const y = -geo.CASE.y - 17;
    const disc = new Mesh(this.keep(new CircleGeometry(296, 72)), this.floorMat);
    disc.rotation.x = -Math.PI / 2;
    const ring = new LineSegments2(arc, this.lineRing);
    const marks = new LineSegments2(ticks, this.lineDetail);
    this.floor.position.y = y;
    this.floor.add(disc, ring, marks);
    this.spin.add(this.floor);
  }

  private swap(n: Node, part: geo.PartGeometry) {
    n.fill.geometry.dispose();
    n.main.geometry.dispose();
    n.detail.geometry.dispose();
    n.fill.geometry = part.fill;
    n.main.geometry = part.main;
    n.detail.geometry = part.detail;
  }

  private drop(n: Node) {
    n.fill.geometry.dispose();
    n.main.geometry.dispose();
    n.detail.geometry.dispose();
  }
}

/** Where each leader line lands, in the part's own frame. `node` picks the case piece by step. */
const ANCHOR: Record<SlotKey, { at: [number, number, number]; node?: number }> = {
  case: { at: [-geo.CASE.x, geo.CASE.y - 30, geo.CASE.z], node: 0 },
  motherboard: { at: [-170, -50, -62] },
  cpu: { at: [-92, 124, -44] },
  ssd: { at: [-100, 52, -50] },
  psu: { at: [-178, -165, 51] },
  ram: { at: [28, 184, -20] },
  cooling: { at: [-42, 160, 62] },
  gpu: { at: [128, 30, 20] },
};
