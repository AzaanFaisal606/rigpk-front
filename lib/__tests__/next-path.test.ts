import { describe, expect, it } from "vitest";
import { DEFAULT_NEXT, safeNext, signInPath } from "@/lib/next-path";

describe("safeNext", () => {
  it.each(["/account", "/account?build=3&tab=builds", "/part/12-msi-rtx", "/market/ram?q=a%20b", "/", "/signing"])(
    "keeps %s", (p) => expect(safeNext(p)).toBe(p),
  );
  it.each([
    null, undefined, "", "account", "//evil.com", "/\\evil.com", "\\/evil.com", "https://evil.com", "javascript:alert(1)",
    "/\t/evil.com", "/\n/evil.com", "/.//evil.com", "/x/..//evil.com", "/%2f/evil.com", "/a%5cb",
    "/signin", "/signin?next=/signin", "/api/auth/sign-out", "/" + "a".repeat(3000),
  ])("refuses %j", (p) => expect(safeNext(p)).toBe(DEFAULT_NEXT));

  it("round-trips through signInPath", () => {
    const next = "/build?edit=4&slot=gpu";
    expect(safeNext(new URLSearchParams(signInPath(next).split("?")[1]).get("next"))).toBe(next);
  });
});
