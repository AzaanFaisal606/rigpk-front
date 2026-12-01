import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_HINT_COOKIE, clearAuthHint, hasAuthHint } from "@/lib/auth-hint";

function fakeDocument(cookie: string) {
  const doc = { cookie };
  vi.stubGlobal("document", doc);
  return doc;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("hasAuthHint", () => {
  it("is false on the server (no document)", () => {
    expect(hasAuthHint()).toBe(false);
  });

  it("is false with no cookies", () => {
    fakeDocument("");
    expect(hasAuthHint()).toBe(false);
  });

  it("is true when the hint cookie is 1", () => {
    fakeDocument(`theme=dark; ${AUTH_HINT_COOKIE}=1; other=x`);
    expect(hasAuthHint()).toBe(true);
  });

  it("is true when the hint is the only cookie", () => {
    fakeDocument(`${AUTH_HINT_COOKIE}=1`);
    expect(hasAuthHint()).toBe(true);
  });

  it("is false for an empty or other value", () => {
    fakeDocument(`${AUTH_HINT_COOKIE}=`);
    expect(hasAuthHint()).toBe(false);
    fakeDocument(`${AUTH_HINT_COOKIE}=0`);
    expect(hasAuthHint()).toBe(false);
  });

  it("ignores cookies whose name only ends with the hint name", () => {
    fakeDocument(`x${AUTH_HINT_COOKIE}=1`);
    expect(hasAuthHint()).toBe(false);
  });
});

describe("clearAuthHint", () => {
  it("writes an expiring cookie for the hint", () => {
    const doc = fakeDocument(`${AUTH_HINT_COOKIE}=1`);
    clearAuthHint();
    expect(doc.cookie).toContain(`${AUTH_HINT_COOKIE}=`);
    expect(doc.cookie).toMatch(/Max-Age=0/i);
    expect(doc.cookie).toMatch(/Path=\//i);
  });

  it("is a no-op on the server", () => {
    expect(() => clearAuthHint()).not.toThrow();
  });
});
