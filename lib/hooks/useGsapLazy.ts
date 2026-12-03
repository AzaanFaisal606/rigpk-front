"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { gsap as Gsap } from "gsap";

/**
 * GSAP for one-off feedback (a press, a pop) on pages that shouldn't ship it
 * up front: loaded on the first run, scoped to `scope`, reverted on unmount.
 * Nothing runs with reduced motion, so state alone must show the outcome.
 */
export function useGsapLazy(scope: RefObject<Element | null>) {
  const alive = useRef(true);
  const ctx = useRef<ReturnType<typeof Gsap.context> | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      ctx.current?.revert();
      ctx.current = null;
    };
  }, []);

  return useCallback(async (run: (gsap: typeof Gsap, el: Element) => void) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      const { gsap } = await import("gsap");
      const el = scope.current;
      if (!alive.current || !el) return;
      // A quick second run starts from a clean slate.
      ctx.current?.revert();
      ctx.current = gsap.context(() => run(gsap, el), el);
    } catch {
      // The chunk didn't load: no animation, nothing else lost.
    }
  }, [scope]);
}
