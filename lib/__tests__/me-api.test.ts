import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API_BASE } from "@/lib/api";

vi.mock("@/lib/api-token", () => ({
  getApiToken: vi.fn(async () => "tok-123"),
  resetApiToken: vi.fn(),
}));

import { getApiToken, resetApiToken } from "@/lib/api-token";
import {
  addBookmark,
  checkBuild,
  createBuild,
  deleteBuild,
  deleteMyData,
  getBookmarkIds,
  getBuild,
  listBookmarks,
  listBuilds,
  removeBookmark,
  updateBuild,
} from "@/lib/me-api";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(json({}));
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(getApiToken).mockResolvedValue("tok-123");
  vi.mocked(resetApiToken).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const slots = { gpu: { id: 7, qty: 1 } };

// [name, call, method, path]
const CASES: [string, () => Promise<unknown>, string, string][] = [
  ["listBuilds", () => listBuilds(), "GET", "/api/me/builds"],
  ["createBuild", () => createBuild("Mine", slots), "POST", "/api/me/builds"],
  ["getBuild", () => getBuild(5), "GET", "/api/me/builds/5"],
  ["updateBuild", () => updateBuild(5, "Mine", slots), "PUT", "/api/me/builds/5"],
  ["deleteBuild", () => deleteBuild(5), "DELETE", "/api/me/builds/5"],
  ["checkBuild", () => checkBuild(5), "POST", "/api/me/builds/5/check"],
  ["getBookmarkIds", () => getBookmarkIds(), "GET", "/api/me/bookmarks/ids"],
  ["listBookmarks", () => listBookmarks(), "GET", "/api/me/bookmarks"],
  ["addBookmark", () => addBookmark(42), "PUT", "/api/me/bookmarks/42"],
  ["removeBookmark", () => removeBookmark(42), "DELETE", "/api/me/bookmarks/42"],
  ["deleteMyData", () => deleteMyData(), "DELETE", "/api/me/data"],
];

describe.each(CASES)("%s", (_name, call, method, path) => {
  it("sends the bearer token to the right URL and method, uncached", async () => {
    await call();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE}${path}`);
    expect(init.method).toBe(method);
    expect(init.headers.Authorization).toBe("Bearer tok-123");
    expect(init.cache).toBe("no-store");
    expect(init.credentials).toBe("omit");
  });

  it.each([401, 404, 429])("maps HTTP %i to {ok:false,status}", async (status) => {
    fetchMock.mockResolvedValue(json({ detail: "x" }, status));
    expect(await call()).toEqual({ ok: false, status });
  });

  it("makes no request and returns 401 without a token", async () => {
    vi.mocked(getApiToken).mockResolvedValue(null);
    expect(await call()).toEqual({ ok: false, status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns status 0 on a network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await call()).toEqual({ ok: false, status: 0 });
  });
});

describe("me-api bodies and results", () => {
  it("createBuild sends {name, slots} as JSON and returns the body", async () => {
    fetchMock.mockResolvedValue(json({ id: 9 }, 201));
    const res = await createBuild("Mine", slots);
    expect(res).toEqual({ ok: true, data: { id: 9 } });
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ name: "Mine", slots });
  });

  it("updateBuild sends {name, slots}", async () => {
    await updateBuild(3, "Renamed", slots);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ name: "Renamed", slots });
  });

  it("checkBuild returns the build with stored checks and current prices", async () => {
    const build = {
      id: 5, name: "Mine", created_at: "a", updated_at: "b", last_checked_at: "2026-12-01T10:00:00.000000Z",
      items: [{
        slot: "gpu", qty: 1, part_id: 7, source: "czone", url: "https://x", name: "GPU", category: "gpu",
        thumbnail_url: null, price_at_save: 80000, webx_id: 2509147,
        check: { status: "blocked", price_pkr: 91000, in_stock: true, checked_at: "c", detail: "403",
                 last_good_at: "d" },
        current: { price_pkr: 91000, in_stock: true, as_of: "d", from: "check" },
      }],
    };
    fetchMock.mockResolvedValue(json(build));
    const res = await checkBuild(5);
    expect(res).toEqual({ ok: true, data: build });
    if (res.ok) expect(res.data.items[0].current?.from).toBe("check");
  });

  it("a 429 exposes Retry-After as retryAfter", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: "x" }), { status: 429, headers: { "Retry-After": "90" } }),
    );
    expect(await checkBuild(5)).toEqual({ ok: false, status: 429, retryAfter: 90 });
  });

  it("listBuilds returns {builds}", async () => {
    fetchMock.mockResolvedValue(json({ builds: [{ id: 1, name: "a", items: [] }] }));
    const res = await listBuilds();
    expect(res.ok && res.data.builds.map((b) => b.id)).toEqual([1]);
  });

  it("listBookmarks reads {parts} and gives each the Part shape (specs null)", async () => {
    const row = {
      id: 3, source: "czone", name: "GPU", category: "gpu", url: "https://x", thumbnail_url: null,
      last_seen_at: "2026-11-27T00:00:00Z", price_pkr: 1000, condition: null, is_active: false,
      bookmarked_at: "2026-12-01T00:00:00Z",
    };
    fetchMock.mockResolvedValue(json({ parts: [row] }));
    expect(await listBookmarks()).toEqual({ ok: true, data: { parts: [{ ...row, specs: null }] } });
  });

  it("listBookmarks treats a reply without parts as a failure, not an empty list", async () => {
    fetchMock.mockResolvedValue(json({ items: [] }));
    expect(await listBookmarks()).toEqual({ ok: false, status: 0 });
  });

  it("bookmark add/remove return {part_id, bookmarked}", async () => {
    fetchMock.mockResolvedValue(json({ part_id: 42, bookmarked: true }));
    expect(await addBookmark(42)).toEqual({ ok: true, data: { part_id: 42, bookmarked: true } });
    fetchMock.mockResolvedValue(json({ part_id: 42, bookmarked: false }));
    expect(await removeBookmark(42)).toEqual({ ok: true, data: { part_id: 42, bookmarked: false } });
  });

  it("deletes return {deleted: true}", async () => {
    fetchMock.mockImplementation(async () => json({ deleted: true }));
    expect(await deleteBuild(1)).toEqual({ ok: true, data: { deleted: true } });
    expect(await deleteMyData()).toEqual({ ok: true, data: { deleted: true } });
  });

  it("getBookmarkIds returns the parsed ids", async () => {
    fetchMock.mockResolvedValue(json({ ids: [1, 2, 3] }));
    expect(await getBookmarkIds()).toEqual({ ok: true, data: { ids: [1, 2, 3] } });
  });

  it("a 204 reply is ok with null data", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await deleteBuild(1)).toEqual({ ok: true, data: null });
  });

  it("a 401 from FastAPI drops the cached token", async () => {
    fetchMock.mockResolvedValue(json({ detail: "x" }, 401));
    await listBuilds();
    expect(resetApiToken).toHaveBeenCalled();
  });

  it("deleteMyData uses an explicit token when given one (server-side delete hook)", async () => {
    vi.mocked(getApiToken).mockClear();
    await deleteMyData("server-tok");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer server-tok");
    expect(getApiToken).not.toHaveBeenCalled();
  });
});
