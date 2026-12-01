"use client";

import { useSyncExternalStore } from "react";
import { createAuthClient } from "better-auth/react";
import { jwtClient } from "better-auth/client/plugins";
import { clearAuthHint, hasAuthHint } from "@/lib/auth-hint";
import { resetApiToken } from "@/lib/api-token";

export { getApiToken } from "@/lib/api-token";
export { hasAuthHint } from "@/lib/auth-hint";

/**
 * Better Auth's browser client. Do NOT use `authClient.useSession()`: it
 * fetches /api/auth/get-session on mount for every visitor. Use
 * `useAuthSession()` below, which asks only when the hint cookie is set.
 */
export const authClient = createAuthClient({
  plugins: [jwtClient()],
  sessionOptions: { refetchOnWindowFocus: false, refetchInterval: 0 },
});

type SessionData = NonNullable<Awaited<ReturnType<typeof authClient.getSession>>["data"]>;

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

function startSessionLoad() {
  if (started) return;
  started = true;
  if (!hasAuthHint()) {
    setSessionState(SIGNED_OUT);
    return;
  }
  authClient
    .getSession()
    .then(({ data }) => {
      if (!data) clearAuthHint();
      setSessionState(data ? { status: "signed-in", session: data } : SIGNED_OUT);
    })
    .catch(() => setSessionState(SIGNED_OUT));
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

export function signInWithGoogle(callbackURL?: string) {
  return authClient.signIn.social({ provider: "google", callbackURL });
}

export async function signOut() {
  await authClient.signOut();
  clearAuthHint();
  resetApiToken();
  setSessionState(SIGNED_OUT);
}
