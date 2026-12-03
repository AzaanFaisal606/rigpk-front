import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ getBookmarkIds: vi.fn(), addBookmark: vi.fn(), removeBookmark: vi.fn() }));
vi.mock("@/lib/me-api", () => api);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const ok = { ok: true, data: {} };
const fail = (status: number) => ({ ok: false, status });
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

let storage: Map<string, string>;
let doc: { cookie: string };
let mod: typeof import("@/lib/bookmarks");
let pending: typeof import("@/lib/pending");
let hint: typeof import("@/lib/auth-hint");
const goToSignIn = vi.fn();

beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers();
  goToSignIn.mockReset();
  for (const f of Object.values(api)) f.mockReset();
  api.getBookmarkIds.mockResolvedValue({ ok: true, data: { ids: [1, 2] } });
  api.addBookmark.mockResolvedValue(ok);
  api.removeBookmark.mockResolvedValue(ok);
  storage = new Map();
  doc = { cookie: "rigpk_auth=1" };
  vi.stubGlobal("document", doc);
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k),
  });
  mod = await import("@/lib/bookmarks");
  pending = await import("@/lib/pending");
  hint = await import("@/lib/auth-hint");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const store = () => mod.bookmarkStore;
const toggle = (id: number) => store().toggle(id, goToSignIn);

describe("loading", () => {
  it("makes no request without the hint", () => {
    doc.cookie = "";
    store().subscribe(() => {});
    expect(store().phase()).toBe("signed-out");
    expect(api.getBookmarkIds).not.toHaveBeenCalled();
  });

  it("fetches the ids once however many bookmarks mount", async () => {
    for (let i = 0; i < 50; i++) store().subscribe(() => {});
    await flush();
    store().subscribe(() => {});
    expect(api.getBookmarkIds).toHaveBeenCalledTimes(1);
    expect([1, 2, 3].map(store().isSaved)).toEqual([true, true, false]);
  });

  it("retries a failed load, but not at once", async () => {
    api.getBookmarkIds.mockResolvedValueOnce(fail(0));
    store().start();
    await flush();
    expect(store().phase()).toBe("failed");
    store().start();
    expect(api.getBookmarkIds).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(31_000);
    store().start();
    expect(api.getBookmarkIds).toHaveBeenCalledTimes(2);
  });
});

describe("toggle", () => {
  it("is optimistic, then keeps what the server confirmed", async () => {
    store().start();
    await flush();
    toggle(3);
    expect(store().isSaved(3)).toBe(true);
    await flush();
    expect(api.addBookmark).toHaveBeenCalledWith(3);
    expect(store().isSaved(3)).toBe(true);
    toggle(3);
    await flush();
    expect(api.removeBookmark).toHaveBeenCalledWith(3);
    expect(store().isSaved(3)).toBe(false);
  });

  it.each([[0, /Try again/], [409, /200/], [410, /sold out/]])("rolls back on %i and says why", async (status, text) => {
    store().start();
    await flush();
    api.addBookmark.mockResolvedValue(fail(status as number));
    toggle(3);
    expect(store().isSaved(3)).toBe(true);
    await flush();
    expect(store().isSaved(3)).toBe(false);
    expect(store().notice()?.text).toMatch(text as RegExp);
    vi.advanceTimersByTime(6000);
    expect(store().notice()).toBeNull();
  });

  it("rolls a failed removal back to saved", async () => {
    store().start();
    await flush();
    api.removeBookmark.mockResolvedValue(fail(500));
    toggle(1);
    expect(store().isSaved(1)).toBe(false);
    await flush();
    expect(store().isSaved(1)).toBe(true);
  });

  it("sends one request at a time and ends where the visitor left it", async () => {
    store().start();
    await flush();
    const first = deferred<typeof ok>();
    api.addBookmark.mockReturnValueOnce(first.promise);
    toggle(3);
    toggle(3);
    expect(api.removeBookmark).not.toHaveBeenCalled();
    first.resolve(ok);
    await flush();
    expect(api.removeBookmark).toHaveBeenCalledTimes(1);
    expect(store().isSaved(3)).toBe(false);
  });

  it("a removal made while the ids load isn't undone by them", async () => {
    const ids = deferred<{ ok: true; data: { ids: number[] } }>();
    api.getBookmarkIds.mockReturnValueOnce(ids.promise);
    store().start();
    toggle(1); // not known to be saved yet: adds
    await flush();
    toggle(1); // removes
    await flush();
    ids.resolve({ ok: true, data: { ids: [1, 2] } });
    await flush();
    expect(store().isSaved(1)).toBe(false);
    expect(store().isSaved(2)).toBe(true);
  });
});

describe("signed out", () => {
  it("stashes the part and goes to sign in", () => {
    doc.cookie = "";
    toggle(7);
    expect(pending.peekPending()).toEqual({ kind: "bookmark", partId: 7 });
    expect(goToSignIn).toHaveBeenCalledTimes(1);
    expect(store().isSaved(7)).toBe(false);
  });

  it("a session that died mid-save takes the same path", async () => {
    store().start();
    await flush();
    api.addBookmark.mockImplementation(async () => {
      doc.cookie = "";
      hint.clearAuthHint();
      return fail(401);
    });
    toggle(7);
    await flush();
    expect(pending.peekPending()).toEqual({ kind: "bookmark", partId: 7 });
    expect(goToSignIn).toHaveBeenCalledTimes(1);
  });

  it("sign-out forgets every saved part", async () => {
    store().start();
    await flush();
    hint.clearAuthHint();
    expect(store().isSaved(1)).toBe(false);
    expect(store().phase()).toBe("signed-out");
  });

  it("a 401 with the hint still set is a failure, not a trip to sign in", async () => {
    store().start();
    await flush();
    api.addBookmark.mockResolvedValue(fail(401));
    toggle(7);
    await flush();
    expect(goToSignIn).not.toHaveBeenCalled();
    expect(store().isSaved(7)).toBe(false);
  });
});

describe("pending bookmark", () => {
  it("is finished on the first signed-in load", async () => {
    pending.stashPending({ kind: "bookmark", partId: 8 });
    store().start();
    await flush();
    expect(api.addBookmark).toHaveBeenCalledWith(8);
    expect(store().isSaved(8)).toBe(true);
    expect(pending.peekPending()).toBeNull();
  });

  it("stays stashed when the server can't be reached", async () => {
    api.addBookmark.mockResolvedValue(fail(0));
    pending.stashPending({ kind: "bookmark", partId: 8 });
    store().start();
    await flush();
    expect(pending.peekPending()).not.toBeNull();
  });

  it.each([404, 409, 410])("is dropped on %i", async (status) => {
    api.addBookmark.mockResolvedValue(fail(status));
    pending.stashPending({ kind: "bookmark", partId: 8 });
    store().start();
    await flush();
    expect(pending.peekPending()).toBeNull();
  });
});

it("setBookmarkLocal changes the state without a request", async () => {
  store().start();
  await flush();
  mod.setBookmarkLocal(1, false);
  mod.setBookmarkLocal(5, true);
  expect([1, 5].map(store().isSaved)).toEqual([false, true]);
  expect(api.addBookmark).not.toHaveBeenCalled();
  expect(api.removeBookmark).not.toHaveBeenCalled();
});
