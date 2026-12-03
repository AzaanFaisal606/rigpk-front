"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** False in the server HTML and while hydrating, true after: for UI that must add no HTML. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
