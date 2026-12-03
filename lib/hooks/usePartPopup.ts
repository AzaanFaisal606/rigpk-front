"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Part } from "@/lib/api";
import { partPath } from "@/lib/part-slug";

/**
 * The history entry a popup pushed carries { rigpkPart: id }. Matching the
 * path alone would also fire on a direct visit to the real part page.
 */
function ownsEntry(id: number, path: string): boolean {
  return window.location.pathname === path &&
    (window.history.state as { rigpkPart?: number } | null)?.rigpkPart === id;
}

/** The one row whose popup is open: a part listed twice on a page opens once. */
let claimant: object | null = null;

/**
 * A part's popup with its own address: opening puts /part/<id>-<slug> in the
 * address bar without a navigation, so the page underneath is untouched, and
 * Back/Forward close and reopen it.
 */
export function usePartPopup(part: Pick<Part, "id" | "name">) {
  const path = partPath(part);
  const [open, setOpen] = useState(false);
  const token = useRef<object>({});

  // Back/Forward drive the popup: leaving our entry closes it, landing on it
  // again (e.g. Back from the model page link) reopens it. The same check
  // runs on mount, because returning to the list remounts the rows.
  useEffect(() => {
    const me = token.current;
    const sync = () => {
      const want = ownsEntry(part.id, path) && (claimant === null || claimant === me);
      if (want) claimant = me;
      else if (claimant === me) claimant = null;
      setOpen(want);
    };
    if (ownsEntry(part.id, path)) queueMicrotask(sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      if (claimant === me) claimant = null;
    };
  }, [part.id, path]);

  // Closing steps back through the entry the popup added, so the list's own
  // URL (filters, search, page) is restored exactly and Forward still works.
  const close = useCallback(() => {
    if (ownsEntry(part.id, path)) window.history.back();
    else setOpen(false);
  }, [part.id, path]);

  const openPopup = useCallback(() => {
    window.history.pushState({ rigpkPart: part.id }, "", path);
    claimant = token.current;
    setOpen(true);
  }, [part.id, path]);

  return { open, close, openPopup };
}
