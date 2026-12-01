import { describe, expect, it } from "vitest";
import { config } from "@/proxy";

// proxy.ts runs on every matched request. Better Auth's routes and the
// privacy page must never pass through it (rewrites/404s would break the
// OAuth callback, and it would spend function time on auth traffic).
describe("proxy matcher", () => {
  it("does not match /api/auth/*, /privacy or /terms", () => {
    for (const pattern of config.matcher) {
      expect(pattern.startsWith("/api")).toBe(false);
      expect(pattern.startsWith("/privacy")).toBe(false);
      expect(pattern.startsWith("/terms")).toBe(false);
      expect(pattern.startsWith("/:")).toBe(false); // a root catch-all would match them
    }
  });
});
