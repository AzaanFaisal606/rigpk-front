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

export function hasAuthHint(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((c) => c.trim() === `${AUTH_HINT_COOKIE}=1`);
}

export function clearAuthHint(): void {
  if (typeof document === "undefined") return;
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${AUTH_HINT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`;
}
