import type { BuildSlots } from "@/lib/me-api";

/**
 * Work interrupted by sign-in. Google's redirect throws the page away, so the
 * build being saved (or the part being bookmarked) waits in sessionStorage and is
 * finished when the visitor comes back signed in. One thing at a time: a newer
 * action replaces an older one. Entries expire, so a sign-in abandoned
 * yesterday doesn't save something today.
 */
export type Pending =
  | {
      kind: "build";
      name: string;
      slots: BuildSlots;
      /** Set when overwriting a saved build; falls back to a new one if it's gone. */
      buildId: number | null;
    }
  | { kind: "bookmark"; partId: number };

const KEY = "rigpk-pending";
const TTL_MS = 60 * 60 * 1000;

export function stashPending(pending: Pending): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), pending }));
  } catch {
    // Storage blocked: sign-in still works, the work just isn't carried over.
  }
}

export function peekPending(): Pending | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const { at, pending } = JSON.parse(raw) as { at: number; pending: Pending };
    if (typeof at !== "number" || Date.now() - at > TTL_MS) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return pending?.kind === "build" || pending?.kind === "bookmark" ? pending : null;
  } catch {
    return null;
  }
}

export function clearPending(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing stored
  }
}
