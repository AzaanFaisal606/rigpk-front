"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields, jwtClient } from "better-auth/client/plugins";
import { clearAuthHint } from "@/lib/auth-hint";
import { resetApiToken } from "@/lib/api-token";
import { patchSessionUser } from "@/lib/auth-session";
import { NAME_LIMIT, NAME_LINES, STATUS_LIMIT, cleanLine, cleanLines } from "@/lib/profile";

export { getApiToken } from "@/lib/api-token";
export { hasAuthHint } from "@/lib/auth-hint";
export { useAuthSession, type AuthSessionState, type SessionUser } from "@/lib/auth-session";

/**
 * Better Auth's browser client. Do NOT use `authClient.useSession()`: it
 * fetches /api/auth/get-session on mount for every visitor. Use
 * `useAuthSession()` (lib/auth-session.ts), which asks only when the hint
 * cookie is set.
 *
 * The extra user fields are spelled out rather than inferred from `typeof
 * auth`, so no server module is reachable from the client graph. Keep them in
 * step with lib/auth.ts.
 */
export const authClient = createAuthClient({
  plugins: [
    jwtClient(),
    inferAdditionalFields({
      user: {
        displayName: { type: "string", required: false },
        statusLine: { type: "string", required: false },
        avatar: { type: "string", required: false },
      },
    }),
  ],
  sessionOptions: { refetchOnWindowFocus: false, refetchInterval: 0 },
});

export function signInWithGoogle(callbackURL?: string, errorCallbackURL?: string) {
  return authClient.signIn.social({ provider: "google", callbackURL, errorCallbackURL });
}

export interface ProfilePatch {
  displayName?: string;
  statusLine?: string;
  avatar?: string;
}

export type UpdateProfileResult = { ok: true } | { ok: false; status: number };

/** Saves profile fields and updates the in-memory session. Empty string = back to the default. */
export async function updateProfile(patch: ProfilePatch): Promise<UpdateProfileResult> {
  // Cleaned as the server does, so what shows now is what a reload shows.
  const clean: ProfilePatch = {};
  if (patch.displayName !== undefined) clean.displayName = cleanLines(patch.displayName, NAME_LIMIT, NAME_LINES);
  if (patch.statusLine !== undefined) clean.statusLine = cleanLine(patch.statusLine, STATUS_LIMIT);
  if (patch.avatar !== undefined) clean.avatar = patch.avatar;
  if (Object.keys(clean).length === 0) return { ok: true };
  try {
    const { error } = await authClient.updateUser(clean);
    if (error) return { ok: false, status: error.status ?? 0 };
  } catch {
    return { ok: false, status: 0 };
  }
  patchSessionUser(clean);
  return { ok: true };
}

/** Everything this tab holds about the account. Dropping the hint resets the session and bookmarks. */
function forgetAccount() {
  resetApiToken();
  clearAuthHint();
}

/**
 * Deletes the account and all its data. Better Auth wants a session from the
 * last day for this: "stale-session" means sign in again, then retry.
 */
export async function deleteAccount(): Promise<"deleted" | "stale-session" | "error"> {
  try {
    const { error } = await authClient.deleteUser();
    if (error) {
      const code = error.code ?? "";
      // A session that is gone altogether needs the same thing from the user.
      const stale = code === "SESSION_EXPIRED" || code === "SESSION_NOT_FRESH" || error.status === 401;
      return stale ? "stale-session" : "error";
    }
  } catch {
    return "error";
  }
  forgetAccount();
  return "deleted";
}

/** Throws when the server couldn't be reached: the session cookie is httpOnly, so it would still be live. */
export async function signOut() {
  const { error } = await authClient.signOut();
  if (error) throw new Error("sign-out failed");
  forgetAccount();
}
