"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { hasAuthHint, onAuthHintCleared } from "@/lib/auth-hint";
import { addBookmark, getBookmarkIds, removeBookmark } from "@/lib/me-api";
import { currentPath, signInPath } from "@/lib/next-path";
import { clearPending, peekPending, stashPending } from "@/lib/pending";

/**
 * The visitor's saved parts, as ids. One store per tab: the ids are fetched
 * once, when the first bookmark mounts, and only with the auth hint, so anonymous
 * visitors cost nothing. Toggles show at once and roll back if the server
 * says no.
 */
type Phase = "idle" | "loading" | "ready" | "failed" | "signed-out";

let phase: Phase = "idle";
/** What the server last confirmed. */
let confirmed = new Set<number>();
/** What the visitor wants, for parts whose request hasn't settled. */
const wanted = new Map<number, boolean>();
/** Parts with a request in flight: one at a time each, so replies can't cross. */
const busy = new Set<number>();
/** Parts removed while the id list was loading: a list read before the removal would bring them back. */
const removedEarly = new Set<number>();
let notice: { partId: number; text: string } | null = null;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
let failedAt = 0;
/** Bumped on sign-out, so a reply from the previous session is dropped. */
let generation = 0;

const RETRY_AFTER_MS = 30_000;
const NOTICE_MS = 5_000;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setNotice(partId: number, text: string) {
  notice = { partId, text };
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice = null;
    emit();
  }, NOTICE_MS);
}

function isSaved(partId: number): boolean {
  return wanted.get(partId) ?? confirmed.has(partId);
}

function reset() {
  generation++;
  phase = "signed-out";
  confirmed = new Set();
  wanted.clear();
  busy.clear();
  removedEarly.clear();
  notice = null;
  emit();
}
onAuthHintCleared(reset);

function failureText(status: number, adding: boolean): string {
  if (status === 409) return "You can save up to 200 parts. Remove one first.";
  if (status === 404) return "This part is no longer on RigPK.";
  if (status === 410) return "This part just sold out, so it can't be saved.";
  if (status === 401) return "Your sign-in couldn't be confirmed. Try again.";
  return adding ? "Couldn't save the part. Try again." : "Couldn't remove the part. Try again.";
}

/** Sends requests for one part until the server agrees with what's wanted. */
async function settle(partId: number, onSignedOut?: () => void): Promise<boolean> {
  if (busy.has(partId)) return false;
  const mine = generation;
  busy.add(partId);
  let ok = true;
  while (wanted.has(partId)) {
    const target = wanted.get(partId) as boolean;
    const res = target ? await addBookmark(partId) : await removeBookmark(partId);
    if (mine !== generation) {
      // The session ended under us (me-api drops the hint on a real 401).
      if (!res.ok && res.status === 401) onSignedOut?.();
      return false;
    }
    if (!res.ok) {
      wanted.delete(partId);
      removedEarly.delete(partId);
      ok = false;
      setNotice(partId, failureText(res.status, target));
      // Gone for good: no point coming back to it.
      if ([404, 409, 410].includes(res.status)) finishPending(partId);
      break;
    }
    if (target) confirmed.add(partId);
    else confirmed.delete(partId);
    if (wanted.get(partId) === target) wanted.delete(partId);
  }
  busy.delete(partId);
  emit();
  return ok;
}

function finishPending(partId: number) {
  const pending = peekPending();
  if (pending?.kind === "bookmark" && pending.partId === partId) clearPending();
}

async function load() {
  const mine = generation;
  phase = "loading";
  // The bookmark that sent them to sign in, finished now that they're back.
  const pending = peekPending();
  if (pending?.kind === "bookmark") {
    const { partId } = pending;
    wanted.set(partId, true);
    void settle(partId).then((ok) => { if (ok) finishPending(partId); });
  }
  const res = await getBookmarkIds();
  if (mine !== generation) return;
  if (res.ok && Array.isArray(res.data?.ids)) {
    // Toggles that landed while the list was on its way are newer than it, so
    // keep them: a save from this tab is either in the list or in `confirmed`.
    confirmed = new Set([...res.data.ids, ...confirmed]);
    removedEarly.forEach((id) => confirmed.delete(id));
    phase = "ready";
  } else {
    phase = "failed";
    failedAt = Date.now();
  }
  removedEarly.clear();
  emit();
}

function start() {
  if (phase === "loading" || phase === "ready") return;
  if (phase === "failed" && Date.now() - failedAt < RETRY_AFTER_MS) return;
  if (!hasAuthHint()) {
    phase = "signed-out";
    return;
  }
  void load();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

function toggle(partId: number, goToSignIn: () => void) {
  const toSignIn = () => {
    stashPending({ kind: "bookmark", partId });
    goToSignIn();
  };
  if (!hasAuthHint()) {
    toSignIn();
    return;
  }
  start();
  const next = !isSaved(partId);
  if (phase === "loading") {
    if (next) removedEarly.delete(partId);
    else removedEarly.add(partId);
  }
  wanted.set(partId, next);
  if (notice?.partId === partId) notice = null;
  emit();
  // Only a save is worth finishing after sign-in.
  void settle(partId, next ? toSignIn : goToSignIn);
}

/** Record a change made elsewhere (the account page), without a request. */
export function setBookmarkLocal(partId: number, saved: boolean): void {
  if (saved) confirmed.add(partId);
  else confirmed.delete(partId);
  wanted.delete(partId);
  if (phase === "loading") {
    if (saved) removedEarly.delete(partId);
    else removedEarly.add(partId);
  }
  emit();
}

export interface Bookmark {
  /** The saved state is known (always, when signed out). */
  ready: boolean;
  saved: boolean;
  /** Why the last toggle of this part failed, for a few seconds. */
  error: string | null;
  toggle(): void;
}

export function useBookmark(partId: number): Bookmark {
  const router = useRouter();
  const saved = useSyncExternalStore(subscribe, () => isSaved(partId), () => false);
  const ready = useSyncExternalStore(
    subscribe, () => phase === "ready" || phase === "signed-out", () => false,
  );
  const error = useSyncExternalStore(
    subscribe, () => (notice?.partId === partId ? notice.text : null), () => null,
  );
  const onToggle = useCallback(() => {
    toggle(partId, () => router.push(signInPath(currentPath())));
  }, [partId, router]);
  return { ready, saved, error, toggle: onToggle };
}

/** The store without React, for tests. */
export const bookmarkStore = {
  start,
  toggle,
  isSaved,
  phase: () => phase,
  notice: () => notice,
  subscribe,
};
