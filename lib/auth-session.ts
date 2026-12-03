"use client";

import { useSyncExternalStore } from "react";
import type { authClient } from "@/lib/auth-client";
import { clearAuthHint, hasAuthHint, onAuthHintCleared } from "@/lib/auth-hint";

/**
 * The tab's session, kept apart from lib/auth-client.ts so the navbar (on
 * every page) doesn't ship Better Auth's client to anonymous visitors: it is
 * imported only once the hint cookie says there is a session to ask for.
 */
export type SessionData = NonNullable<Awaited<ReturnType<typeof authClient.getSession>>["data"]>;
export type SessionUser = SessionData["user"];

export type AuthSessionState =
  | { status: "loading"; session: null }
  | { status: "signed-out"; session: null }
  | { status: "signed-in"; session: SessionData };

const LOADING: AuthSessionState = { status: "loading", session: null };
const SIGNED_OUT: AuthSessionState = { status: "signed-out", session: null };

/**
 * One get-session per tab load, shared by every hook caller, and only when
 * the hint cookie is set. Window focus never refetches.
 */
let sessionState: AuthSessionState = LOADING;
let started = false;
const listeners = new Set<() => void>();

function setSessionState(next: AuthSessionState) {
  sessionState = next;
  listeners.forEach((l) => l());
}

export function setSignedOut() {
  if (sessionState.status !== "signed-out") setSessionState(SIGNED_OUT);
}

/** Merge changed fields into the in-memory user, so every hook caller re-renders. */
export function patchSessionUser(patch: Partial<SessionUser>) {
  if (sessionState.status !== "signed-in") return;
  const { session } = sessionState;
  setSessionState({
    status: "signed-in",
    session: { ...session, user: { ...session.user, ...patch } },
  });
}

onAuthHintCleared(setSignedOut);

async function loadSession() {
  const { authClient } = await import("@/lib/auth-client");
  // A blip must not read as signed out, so it gets a second try.
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 1500));
    const { data, error } = await authClient.getSession();
    // `user` too: a proxy or error page answering 200 is not a session.
    if (data?.user) return setSessionState({ status: "signed-in", session: data });
    if (!error && !data) {
      // Answered, and there is no session: the hint was stale.
      clearAuthHint();
      return setSignedOut();
    }
  }
  // Unreachable, not signed out: the hint stays for the next page load.
  setSignedOut();
}

function startSessionLoad() {
  if (started) return;
  started = true;
  if (!hasAuthHint()) {
    setSignedOut();
    return;
  }
  loadSession().catch(setSignedOut);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  startSessionLoad();
  return () => {
    listeners.delete(listener);
  };
}

export function useAuthSession(): AuthSessionState {
  return useSyncExternalStore(subscribe, () => sessionState, () => LOADING);
}
