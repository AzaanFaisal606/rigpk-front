import { clearAuthHint, hasAuthHint } from "@/lib/auth-hint";

/**
 * Short-lived JWT for FastAPI (`Authorization: Bearer`), from Better Auth's
 * jwt plugin (`GET /api/auth/token`, 15 min). Cached in memory and refreshed
 * once it is within REFRESH_MARGIN of `exp`. Without the auth hint cookie it
 * returns null and makes no request.
 */
const TOKEN_URL = "/api/auth/token";
const REFRESH_MARGIN_S = 60;

let cached: { token: string; exp: number } | null = null;
let inflight: Promise<string | null> | null = null;

/** `exp` from a JWT payload, without verifying it (FastAPI verifies). */
function readExp(token: string): number | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp : null;
  } catch {
    return null;
  }
}

async function fetchToken(): Promise<string | null> {
  try {
    const res = await fetch(TOKEN_URL, { credentials: "same-origin", cache: "no-store" });
    if (res.status === 401) {
      // No session behind the hint: drop it so we stop asking.
      clearAuthHint();
      cached = null;
      return null;
    }
    if (!res.ok) return null;
    const body = (await res.json()) as { token?: unknown };
    if (typeof body.token !== "string") return null;
    const exp = readExp(body.token);
    if (exp === null) return null;
    cached = { token: body.token, exp };
    return body.token;
  } catch {
    return null;
  }
}

export async function getApiToken(): Promise<string | null> {
  if (!hasAuthHint()) {
    cached = null;
    return null;
  }
  const now = Date.now() / 1000;
  if (cached && cached.exp - REFRESH_MARGIN_S > now) return cached.token;
  if (!inflight) {
    inflight = fetchToken().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}

/** Forget the cached token (sign-out, or FastAPI rejected it). */
export function resetApiToken(): void {
  cached = null;
}
