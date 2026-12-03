export const DEFAULT_NEXT = "/account";

const BASE = "https://rigpk.invalid";

/**
 * Where to go after sign-in, from `?next=`. Only a path on this site: anything
 * a browser could read as another host falls back to /account, and so do the
 * sign-in page itself (a loop) and API routes (not pages).
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || raw.length > 2000) return DEFAULT_NEXT;
  if (!raw.startsWith("/") || raw.startsWith("//") || /[\\\u0000-\u001f\u007f-\u009f]/.test(raw)) {
    return DEFAULT_NEXT;
  }
  // The auth server refuses an encoded separator in the path.
  if (/%2f|%5c/i.test(raw.split(/[?#]/)[0])) return DEFAULT_NEXT;
  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return DEFAULT_NEXT;
  }
  // "/./" and "/x/.." can normalise into "//host", so check the parsed path too.
  if (url.origin !== BASE || url.pathname.startsWith("//")) return DEFAULT_NEXT;
  if (/^\/(signin|api)(\/|$)/i.test(url.pathname)) return DEFAULT_NEXT;
  return url.pathname + url.search + url.hash;
}

export function signInPath(next: string): string {
  return `/signin?next=${encodeURIComponent(next)}`;
}

/** The page the visitor is on, to come back to. Browser only. */
export function currentPath(): string {
  return window.location.pathname + window.location.search;
}
