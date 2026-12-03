/**
 * `rigpk_auth=1`: a data-free, non-httpOnly cookie that says "this browser
 * signed in". Better Auth's after hook (lib/auth.ts) sets it on sign-in and
 * clears it on sign-out / account deletion / an empty session fetch.
 *
 * The client reads it before touching /api/auth/*, so anonymous visitors
 * never call Vercel for auth. A stale hint costs one get-session call, which
 * then clears it.
 */
export const AUTH_HINT_COOKIE = "rigpk_auth";

/** 30 days, in seconds. */
export const AUTH_HINT_MAX_AGE = 30 * 24 * 60 * 60;

/**
 * Runs inline in <head>, so the navbar's signed-in shape is right in the first
 * paint: the cached HTML holds both and CSS picks by `html[data-auth]`.
 */
export const AUTH_INIT_SCRIPT = `(function(){try{if(/(^|;\\s*)${AUTH_HINT_COOKIE}=1(;|$)/.test(document.cookie))document.documentElement.dataset.auth=""}catch(e){}})()`;

export function hasAuthHint(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((c) => c.trim() === `${AUTH_HINT_COOKIE}=1`);
}

const clearedListeners = new Set<() => void>();

/** Runs when the hint is dropped (sign-out, dead session), so signed-in UI resets. */
export function onAuthHintCleared(listener: () => void): () => void {
  clearedListeners.add(listener);
  return () => {
    clearedListeners.delete(listener);
  };
}

export function clearAuthHint(): void {
  if (typeof document === "undefined") return;
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_HINT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
  delete document.documentElement?.dataset?.auth;
  clearedListeners.forEach((l) => l());
}
