import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

// Better Auth's endpoints: sign-in, Google callback, sign-out, get-session,
// token (JWT for FastAPI), jwks. Only signed-in browsers reach these: the
// client gates every call on the rigpk_auth hint cookie.
export const { GET, POST } = toNextJsHandler(auth);
