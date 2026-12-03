"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBookmark } from "@/lib/bookmarks";
import { useHydrated } from "@/lib/hooks/useHydrated";
import { draw, FACETS, LASTS, pose, REST, VIEW_H, VIEW_W, type Drawing, type Move } from "@/lib/ribbon";

interface Props {
  part: { id: number; name: string };
  className?: string;
  /** Can't be saved, only un-saved. */
  outOfStock?: boolean;
}

/**
 * Save-part bookmark. Nothing is rendered on the server, so cached pages gain
 * no HTML: whoever places it reserves its space in CSS. Never put it inside a
 * link or another button.
 */
export default function SaveMark(props: Props) {
  return useHydrated() ? <MarkButton {...props} /> : null;
}

const STILL = draw(REST, 1);

const shade = (light: number) => ({
  fill: light < 0 ? "#000" : "#fff",
  fillOpacity: Math.abs(light).toFixed(3),
});

/** One ribbon. `moving` gives it the facets a wave needs; `play` then redraws them. */
function Ribbon({ full, moving, svg }: { full: boolean; moving?: boolean; svg?: React.Ref<SVGGElement> }) {
  const facets = moving ? FACETS * 2 : 2;
  return (
    <g ref={svg} className={full ? "mark-full" : "mark-empty"}>
      <path className="mark-ink" d={STILL.ink} />
      <path className="mark-side" d={STILL.side} />
      <path className="mark-face" d={STILL.front} />
      {Array.from({ length: facets }, (_, i) => (
        <path key={i} className="mark-facet" d={STILL.facets[i]?.d} {...shade(STILL.facets[i]?.light ?? 0)} />
      ))}
      <path className="mark-glint" d={STILL.glint} />
    </g>
  );
}

function redraw(g: SVGGElement, to: Drawing) {
  const set = (cls: string, d: string) => g.querySelector(cls)?.setAttribute("d", d);
  set(".mark-ink", to.ink);
  set(".mark-side", to.side);
  set(".mark-face", to.front);
  set(".mark-glint", to.glint);
  g.querySelectorAll(".mark-facet").forEach((el, i) => {
    const f = to.facets[i];
    el.setAttribute("d", f.d);
    const { fill, fillOpacity } = shade(f.light);
    el.setAttribute("fill", fill);
    el.setAttribute("fill-opacity", fillOpacity);
  });
}

function MarkButton({ part, className, outOfStock }: Props) {
  const { saved, error, toggle } = useBookmark(part.id);
  const blocked = !!outOfStock && !saved;
  const [run, setRun] = useState<{ move: Move; id: number } | null>(null);
  const live = useRef<SVGGElement>(null);
  // Set by the visitor's own click: the bookmarks filling in when the saved
  // ids arrive must not all drop at once.
  const clicked = useRef(false);

  const play = useCallback((move: Move) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setRun((last) => ({ move, id: (last?.id ?? 0) + 1 }));
  }, []);

  // Before paint, so the finished state never shows first.
  useLayoutEffect(() => {
    if (!clicked.current) return;
    clicked.current = false;
    play(saved ? "save" : "unsave");
  }, [saved, play]);

  useLayoutEffect(() => {
    if (!run) return;
    let frame = 0;
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = (now - start) / 1000;
      if (t >= LASTS[run.move]) {
        setRun(null);
        return;
      }
      if (live.current) redraw(live.current, draw(pose(run.move, t)));
      frame = requestAnimationFrame(step);
    };
    if (live.current) redraw(live.current, draw(pose(run.move, 0)));
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [run]);

  const swaying = run?.move === "sway";
  const full = saved || run?.move === "unsave";
  // A moving ribbon is redrawn behind React's back: a key of its own, so
  // nothing of that is left when it's still again.
  const ribbon = (isFull: boolean) => (run && isFull === full
    ? <Ribbon key={run.id} full={isFull} moving svg={live} />
    : <Ribbon key="still" full={isFull} />);

  return (
    <>
      <button
        type="button"
        className={className ? `mark-btn ${className}` : "mark-btn"}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${part.name} from saved parts` : `Save ${part.name}`}
        title={saved ? "Remove from saved parts" : blocked ? "Out of stock, can't be saved" : "Save part"}
        disabled={blocked}
        data-moving={run ? "" : undefined}
        onPointerEnter={(e) => { if (e.pointerType === "mouse" && !run && !blocked) play("sway"); }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          clicked.current = true;
          toggle();
        }}
      >
        <svg className="mark-icon" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden="true">
          {(!full || (run && !swaying)) && ribbon(false)}
          {full && ribbon(true)}
        </svg>
      </button>
      {error && createPortal(<p className="mark-toast" role="alert">{error}</p>, document.body)}
    </>
  );
}
