import gsap from "gsap";
import type { DiffKind } from "@/lib/saved-build";

/**
 * The live check, as a scene: the clapper snaps shut, rolls while the shops
 * answer, every row is resolved in turn, the total is stamped, cut.
 *
 * Transform and opacity only. The markup is always in its final state, so a
 * killed or skipped timeline leaves the result on screen, never a gap.
 * `root` is the price list; everything is looked up inside it.
 */

// Rows only hold what their outcome needs (an unchanged one has no stamp), so
// a lookup that finds nothing is normal here.
gsap.config({ nullTargetWarn: false });

const q = (root: Element, sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));

/** The arm rests closed; CSS lifts it a little on hover. */
const SHUT = 0;
const OPEN_WIDE = -12;
/** Held ajar while the film runs: clear of the stage above it. */
const AJAR = -2;
const AJAR_WIDE = -5;

/** Arm down, board takes the hit, ink ticks fly off the hinge side. */
function snap(tl: gsap.core.Timeline, root: Element, at: number, weight = 1) {
  const arm = q(root, ".bm-clap-arm");
  const board = q(root, ".bm-clap-rig");
  tl.to(arm, { rotation: OPEN_WIDE * weight, duration: 0.14, ease: "power2.out" }, at)
    .to(arm, { rotation: SHUT, duration: 0.075, ease: "power4.in" }, at + 0.14)
    .to(board, { y: 5 * weight, rotation: 0.7 * weight, duration: 0.05, ease: "power2.out" }, at + 0.215)
    .to(board, { y: 0, rotation: 0, duration: 0.5, ease: "elastic.out(1.1, 0.35)" }, at + 0.265)
    .fromTo(q(root, ".bm-clap-tick"),
      { scaleX: 0.1, x: 0, opacity: 1 },
      { scaleX: 1, x: 14, duration: 0.14, ease: "power3.out", immediateRender: false }, at + 0.215)
    .to(q(root, ".bm-clap-tick"), { x: 24, opacity: 0, duration: 0.18, ease: "power1.in" }, at + 0.355);
}

/** Press to rolling: the snap, then the arm lifting again. */
export function clapShut(root: Element): gsap.core.Timeline {
  const tl = gsap.timeline();
  snap(tl, root, 0);
  tl.to(q(root, ".bm-clap-arm"), { rotation: AJAR, duration: 0.3, ease: "power2.inOut" }, 0.62);
  return tl;
}

/** While the request is out: film runs through the board, the lamp blinks, light passes down the list. */
export function rollingLoop(root: Element): gsap.core.Timeline {
  const tl = gsap.timeline();
  tl.fromTo(q(root, ".bm-clap-film"), { x: 0 }, { x: -52, duration: 1.1, ease: "none", repeat: -1 }, 0)
    .fromTo(q(root, ".bm-clap-lamp"), { opacity: 1 }, { opacity: 0.15, duration: 0.5, ease: "steps(1)", repeat: -1, repeatDelay: 0.5, yoyo: true }, 0)
    .fromTo(q(root, ".bm-clap-arm"), { rotation: AJAR }, { rotation: AJAR_WIDE, duration: 0.55, ease: "sine.inOut", repeat: -1, yoyo: true }, 0)
    .fromTo(q(root, ".bm-sweep"), { yPercent: -100, opacity: 1 }, { yPercent: 100, duration: 1.7, ease: "power1.inOut", repeat: -1, repeatDelay: 0.25 }, 0);
  return tl;
}

/** The stamp comes down hard, over-presses, and the ink ring spreads. */
function slam(tl: gsap.core.Timeline, scope: Element, at: number) {
  const stamp = q(scope, ".acc-stamp");
  if (!stamp.length) return;
  tl.fromTo(stamp,
    { scale: 2.5, rotation: -9, opacity: 0 },
    { scale: 0.93, rotation: -2, opacity: 1, duration: 0.17, ease: "power3.in", immediateRender: false }, at)
    .to(stamp, { scale: 1, duration: 0.22, ease: "back.out(3)" }, at + 0.17)
    .fromTo(q(scope, ".acc-stamp-ring"),
      { scale: 0.96, opacity: 0.7 },
      { scale: 1.22, opacity: 0, duration: 0.34, ease: "power2.out", immediateRender: false }, at + 0.17)
    // The paper under it takes the hit.
    .fromTo(q(scope, ".bm-hit"),
      { y: 3 },
      { y: 0, duration: 0.3, ease: "elastic.out(1.2, 0.4)", immediateRender: false }, at + 0.17);
}

/** Strike, stamp, chip. Returns where the next row can start. */
function resolveRow(tl: gsap.core.Timeline, row: HTMLElement, kind: DiffKind, at: number): number {
  const stamped = kind === "up" || kind === "down" || kind === "oos" || kind === "back";
  const land = stamped ? at + 0.2 : at;
  tl.fromTo(q(row, ".bm-row-flash"),
    { opacity: 1 },
    { opacity: 0, duration: stamped ? 0.75 : 0.4, ease: "power1.out", immediateRender: false }, land)
    .to(q(row, ".bm-dim"), { opacity: 1, duration: 0.1 }, at);
  if (stamped) {
    tl.fromTo(q(row, ".bm-strike"),
      { scaleX: 0 },
      { scaleX: 1, duration: 0.18, ease: "power3.inOut", immediateRender: false }, at);
    slam(tl, row, at + 0.14);
  }
  // Date and chip change over as the stamp lands.
  const flip = land + 0.12;
  tl.to(q(row, ".bm-swap-old"), { y: -8, opacity: 0, duration: 0.14, ease: "power2.in" }, flip)
    .fromTo(q(row, ".bm-swap-new"),
      { y: 9, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.2, ease: "power2.out", immediateRender: false }, flip + 0.1)
    .fromTo(q(row, ".bm-pop"),
      { scale: 0.3, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.3, ease: "back.out(2.6)", immediateRender: false }, flip + 0.1)
    .fromTo(q(row, ".bm-tick"),
      { x: -8, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.18, ease: "power2.out", immediateRender: false }, flip + 0.02);
  return at + (stamped ? 0.5 : 0.22);
}

/** Put everything back to how it looked before the reply, in one go. */
function rewind(root: Element) {
  gsap.set(q(root, ".bm-strike"), { scaleX: 0 });
  gsap.set(q(root, ".acc-stamp"), { opacity: 0 });
  gsap.set(q(root, ".bm-swap-old"), { opacity: 1 });
  gsap.set(q(root, ".bm-swap-new, .bm-pop, .bm-tick"), { opacity: 0 });
  gsap.set(q(root, ".bm-dim"), { opacity: 0.55 });
}

/** The reveal. `onRow` counts rows as they resolve; `onEnd` runs after the cut. */
export function reveal(root: Element, cb: { onRow: (n: number) => void; onEnd: () => void }): gsap.core.Timeline {
  rewind(root);
  const tl = gsap.timeline({ onComplete: cb.onEnd });
  let at = 0.15;
  q(root, ".bm-row").forEach((row, i) => {
    const start = at;
    at = resolveRow(tl, row, row.dataset.kind as DiffKind, start);
    tl.call(cb.onRow, [i + 1], start + 0.2);
  });
  at += 0.2;
  q(root, ".bm-tot").forEach((total) => {
    tl.to(q(total, ".bm-dim"), { opacity: 1, duration: 0.1 }, at)
      .fromTo(q(total, ".bm-strike"), { scaleX: 0 }, { scaleX: 1, duration: 0.18, ease: "power3.inOut", immediateRender: false }, at);
    slam(tl, total, at + 0.14);
    tl.fromTo(q(total, ".bm-pop"),
      { scale: 0.3, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.34, ease: "back.out(2.6)", immediateRender: false }, at + 0.36);
    at += q(total, ".acc-stamp").length ? 0.55 : 0.2;
  });
  // Cut, and the arm stays down.
  snap(tl, root, at, 0.9);
  return tl;
}
