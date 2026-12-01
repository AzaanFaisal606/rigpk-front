import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getApiToken, resetApiToken } from "@/lib/api-token";
import { AUTH_HINT_COOKIE } from "@/lib/auth-hint";

/** An unsigned JWT-shaped string: only the payload's exp matters here. */
function fakeJwt(exp: number, sub = "u1"): string {
  const b64url = (o: object) =>
    Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return `${b64url({ alg: "EdDSA" })}.${b64url({ sub, exp })}.sig`;
}

function tokenResponse(token: string, status = 200) {
  return new Response(JSON.stringify({ token }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

let doc: { cookie: string };
const NOW = 1_800_000_000; // seconds

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW * 1000);
  doc = { cookie: `${AUTH_HINT_COOKIE}=1` };
  vi.stubGlobal("document", doc);
  resetApiToken();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("getApiToken", () => {
  it("returns null and makes no request without the hint", async () => {
    doc.cookie = "";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await getApiToken()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches a token from Better Auth's /token endpoint", async () => {
    const token = fakeJwt(NOW + 900);
    const fetchMock = vi.fn().mockResolvedValue(tokenResponse(token));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getApiToken()).toBe(token);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe("/api/auth/token");
  });

  it("returns the cached token until 60 s before exp, then refetches", async () => {
    const first = fakeJwt(NOW + 900);
    const second = fakeJwt(NOW + 1800);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(tokenResponse(first))
      .mockResolvedValueOnce(tokenResponse(second));
    vi.stubGlobal("fetch", fetchMock);

    expect(await getApiToken()).toBe(first);
    vi.setSystemTime((NOW + 839) * 1000); // 61 s before exp: still cached
    expect(await getApiToken()).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime((NOW + 841) * 1000); // inside the 60 s window: refresh
    expect(await getApiToken()).toBe(second);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight request between concurrent callers", async () => {
    const token = fakeJwt(NOW + 900);
    const fetchMock = vi.fn().mockResolvedValue(tokenResponse(token));
    vi.stubGlobal("fetch", fetchMock);
    const [a, b] = await Promise.all([getApiToken(), getApiToken()]);
    expect(a).toBe(token);
    expect(b).toBe(token);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("clears the hint and returns null when there is no session (401)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getApiToken()).toBeNull();
    expect(doc.cookie).toMatch(/Max-Age=0/i);
  });

  it("returns null on a network error without throwing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await getApiToken()).toBeNull();
  });

  it("drops the cached token once the hint is gone", async () => {
    const fetchMock = vi.fn().mockResolvedValue(tokenResponse(fakeJwt(NOW + 900)));
    vi.stubGlobal("fetch", fetchMock);
    await getApiToken();
    doc.cookie = "";
    expect(await getApiToken()).toBeNull();
  });
});
