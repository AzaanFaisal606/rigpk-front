"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import type { SavedBuildItemWithCurrent } from "@/lib/me-api";
import type { SlotKey } from "@/lib/types";
import { SLOTS, SLOT_LABELS } from "@/lib/slots";
import { ChassisArt } from "./ChassisArt";
import { offsetIn } from "./offset";
import type { PcRig, RigSlots } from "./pc-rig";
import { LEFT_SLOTS, RIGHT_SLOTS, leaderPoints, ramSticks, ssdCount } from "./pc-rig-math";

interface Props {
  items: SavedBuildItemWithCurrent[];
  onPart: (item: SavedBuildItemWithCurrent) => void;
  onEmpty: (slot: SlotKey) => void;
}

/** A card's end of its leader line, in stage pixels. */
interface CardEnd { x: number; y: number; left: boolean }

/** How far a pointer moves before it's a drag, not a click. */
const DRAG_SLOP = 5;

function rigSlots(bySlot: Partial<Record<SlotKey, SavedBuildItemWithCurrent>>): RigSlots {
  const filled = {} as Record<SlotKey, boolean>;
  for (const s of SLOTS) filled[s] = !!bySlot[s];
  return {
    filled,
    sticks: ramSticks(bySlot.ram?.qty ?? 1),
    drives: ssdCount(bySlot.ssd?.qty ?? 1),
  };
}

/** The build modal's maroon stage: a 3D PC, its slot cards and the lines between them. View only. */
export function PcStage({ items, onPart, onEmpty }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<PcRig | null>(null);
  const cardRefs = useRef<Partial<Record<SlotKey, HTMLButtonElement | null>>>({});
  const lineRefs = useRef<Partial<Record<SlotKey, SVGPolylineElement | null>>>({});
  const pinRefs = useRef<Partial<Record<SlotKey, SVGRectElement | null>>>({});
  const measureRef = useRef<() => void>(() => {});

  const [mode, setMode] = useState<"loading" | "rig" | "flat">("loading");
  const [open, setOpen] = useState(false);
  const [hot, setHot] = useState<SlotKey | null>(null);
  const viewId = useId();

  const bySlot = useMemo(() => {
    const map: Partial<Record<SlotKey, SavedBuildItemWithCurrent>> = {};
    for (const item of items) map[item.slot] = item;
    return map;
  }, [items]);
  const slots = useMemo(() => rigSlots(bySlot), [bySlot]);
  const slotsRef = useRef(slots);

  useEffect(() => {
    slotsRef.current = slots;
    rigRef.current?.setSlots(slots);
    // Filling a slot changes card heights, so the lines' ends move.
    measureRef.current();
  }, [slots]);

  useEffect(() => {
    const root = rootRef.current;
    const host = viewRef.current;
    if (!root || !host) return;
    let gone = false;
    let teardown = () => {};

    import("./pc-rig")
      .then(({ PcRig: Rig }) => {
        if (gone) return;
        const ends: Partial<Record<SlotKey, CardEnd>> = {};
        let lines = true;

        const rig = new Rig({
          host,
          slots: slotsRef.current,
          reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onToggle: setOpen,
          onLost: () => {
            teardown();
            teardown = () => {};
            setMode("flat");
          },
          onFrame: (anchors) => {
            if (!lines) return;
            for (const slot of SLOTS) {
              const end = ends[slot];
              const a = anchors[slot];
              if (!end || !a) continue;
              lineRefs.current[slot]?.setAttribute("points", leaderPoints(end.x, end.y, a[0], a[1], end.left));
              pinRefs.current[slot]?.setAttribute("transform", `translate(${a[0].toFixed(1)} ${a[1].toFixed(1)})`);
            }
          },
        });
        rigRef.current = rig;

        const measure = () => {
          const stacked = host.offsetHeight < root.offsetHeight - 10;
          lines = !stacked;
          let l = 0;
          let r = root.clientWidth;
          for (const slot of SLOTS) {
            const el = cardRefs.current[slot];
            if (!el) continue;
            const left = LEFT_SLOTS.includes(slot);
            const p = offsetIn(el, root);
            ends[slot] = { x: left ? p.x + el.offsetWidth : p.x, y: p.y + el.offsetHeight / 2, left };
            if (left) l = Math.max(l, p.x + el.offsetWidth);
            else r = Math.min(r, p.x);
          }
          const free = stacked ? host.clientWidth : Math.max(260, r - l);
          rig.resize(host.clientWidth, host.clientHeight, free);
        };
        measureRef.current = measure;
        measure();

        const ro = new ResizeObserver(measure);
        ro.observe(host);
        for (const slot of SLOTS) {
          const el = cardRefs.current[slot];
          if (el) ro.observe(el);
        }
        // The intro waits until the stage is actually on screen.
        let introduced = false;
        const io = new IntersectionObserver((es) => {
          const on = es[es.length - 1].isIntersecting;
          rig.setVisible(on);
          if (on && !introduced) {
            introduced = true;
            rig.playIntro();
          }
        }, { threshold: 0.05 });
        io.observe(host);
        const theme = new MutationObserver(() => rig.readTheme());
        theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

        const undrag = wireDrag(root, host, rig);
        teardown = () => {
          ro.disconnect();
          io.disconnect();
          theme.disconnect();
          undrag();
          rig.dispose();
          rigRef.current = null;
          measureRef.current = () => {};
        };
        setMode("rig");
      })
      .catch(() => {
        // No WebGL, or the chunk didn't load: the flat drawing stands in.
        if (!gone) setMode("flat");
      });

    return () => {
      gone = true;
      teardown();
    };
  }, []);

  const highlight = (slot: SlotKey | null) => {
    setHot(slot);
    rigRef.current?.setHover(slot);
  };

  const card = (slot: SlotKey) => {
    const item = bySlot[slot];
    const label = SLOT_LABELS[slot];
    const shared = {
      ref: (el: HTMLButtonElement | null) => { cardRefs.current[slot] = el; },
      type: "button" as const,
      onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") highlight(slot); },
      onPointerLeave: () => highlight(null),
      onFocus: (e: React.FocusEvent) => { if (e.target.matches(":focus-visible")) highlight(slot); },
      onBlur: () => highlight(null),
    };
    if (!item) {
      return (
        // Keyed by slot only, so a card that fills or empties keeps its observed element.
        <button key={slot} {...shared} className="pcs-card pcs-card--empty" onClick={() => onEmpty(slot)}>
          <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
          <span>Add {label}</span>
        </button>
      );
    }
    const gone = !!item.current && !item.current.in_stock;
    return (
      <button key={slot} {...shared} className="pcs-card" aria-haspopup="dialog" onClick={() => onPart(item)}>
        <span className="pcs-card-top">
          <span className="pcs-card-slot">{label}</span>
          {item.qty > 1 && <span className="pcs-card-qty">×{item.qty}</span>}
          {gone && <span className="pcs-card-out">Out of stock</span>}
        </span>
        <span className="pcs-card-name">{item.name}</span>
      </button>
    );
  };

  return (
    <div className="pcs">
      <div
        ref={rootRef}
        className="pcs-stage"
        data-mode={mode}
        data-open={open || undefined}
        role="group"
        aria-label="Parts in this build"
      >
        <span className="pcs-dots" aria-hidden="true" />
        <span className="pcs-hatch" aria-hidden="true" />
        <div ref={viewRef} id={viewId} className="pcs-view">
          {mode !== "rig" && <ChassisArt off={SLOTS.filter((s) => !bySlot[s])} className="pcs-flat" />}
        </div>
        <svg className="pcs-wire" aria-hidden="true">
          {SLOTS.map((s) => (
            <g key={s} data-off={!bySlot[s] || undefined} data-hot={hot === s || undefined}>
              <polyline ref={(el) => { lineRefs.current[s] = el; }} />
              <rect ref={(el) => { pinRefs.current[s] = el; }} x="-4" y="-4" width="8" height="8" />
            </g>
          ))}
        </svg>
        <div className="pcs-col pcs-col--l">{LEFT_SLOTS.map(card)}</div>
        <div className="pcs-col pcs-col--r">{RIGHT_SLOTS.map(card)}</div>
        {mode === "rig" && (
          <button
            type="button"
            className="pcs-toggle"
            aria-label={open ? "Assemble the PC" : "Explode the PC"}
            aria-controls={viewId}
            onClick={() => rigRef.current?.toggle()}
          >
            <span>{open ? "Assemble" : "Explode"}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** Horizontal drag turns the open PC. Starts past a small slop, so taps and card clicks never count. */
function wireDrag(root: HTMLElement, host: HTMLElement, rig: PcRig): () => void {
  let id: number | null = null;
  let live = false;
  let x0 = 0;
  let x = 0;
  let y = 0;
  let t = 0;

  const down = (e: PointerEvent) => {
    if (id !== null || e.button !== 0 || !rig.isExploded()) return;
    if (!(e.target instanceof Element) || !host.contains(e.target)) return;
    id = e.pointerId;
    live = false;
    x0 = x = e.clientX;
    y = e.clientY;
    t = e.timeStamp;
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    if (!live) {
      if (Math.abs(e.clientX - x0) < DRAG_SLOP) return;
      if (!rig.dragStart()) { id = null; return; }
      live = true;
      root.setPointerCapture(e.pointerId);
      root.dataset.grab = "";
    }
    rig.dragMove(e.clientX - x, e.clientY - y, (e.timeStamp - t) / 1000);
    x = e.clientX;
    y = e.clientY;
    t = e.timeStamp;
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    // Held still before letting go: nothing to fling.
    if (live) rig.dragEnd(e.timeStamp - t > 90);
    id = null;
    live = false;
    delete root.dataset.grab;
  };

  root.addEventListener("pointerdown", down);
  root.addEventListener("pointermove", move);
  root.addEventListener("pointerup", up);
  root.addEventListener("pointercancel", up);
  return () => {
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointermove", move);
    root.removeEventListener("pointerup", up);
    root.removeEventListener("pointercancel", up);
    delete root.dataset.grab;
  };
}

export default PcStage;
