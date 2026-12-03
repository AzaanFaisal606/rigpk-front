import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFilterOptions, getParts } from "../api";
import { CATALOG_FETCH, CATALOG_REVALIDATE, CATALOG_TAG, LIVE_FETCH, LIVE_TAG } from "../catalog-cache";
import { getPrebuilt, getPrebuilts } from "../prebuilts-api";

const root = path.resolve(__dirname, "../..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

// Segment config must be a literal, so these pages repeat CATALOG_REVALIDATE.
const ISR_ROUTES = [
  "app/part/[slug]/page.tsx",
  "app/gpu/[model]/page.tsx",
  "app/cpu/[model]/page.tsx",
  "app/gaming-pc-under/[budget]/page.tsx",
  "app/sitemap.ts",
];

describe("catalog cache", () => {
  it("pins the tag the backend refreshes", () => {
    // scripts/refresh_site_cache.py (backend repo) sends this exact tag.
    expect(CATALOG_TAG).toBe("catalog");
    expect(CATALOG_FETCH).toEqual({ revalidate: CATALOG_REVALIDATE, tags: [CATALOG_TAG] });
  });

  it.each(ISR_ROUTES)("%s keeps its revalidate literal in step", route => {
    const m = read(route).match(/^export const revalidate = (\d+);$/m);
    expect(m?.[1]).toBe(String(CATALOG_REVALIDATE));
  });
});

describe("live fetches", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubFetch(status: number, body: unknown) {
    const calls: (RequestInit & { next?: unknown })[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit = {}) => {
      calls.push(init);
      return new Response(JSON.stringify(body), { status });
    });
    return calls;
  }

  it("pins the tag the backend deletes", () => {
    expect(LIVE_TAG).toBe("catalog-live");
    expect(LIVE_FETCH.tags).toEqual([LIVE_TAG]);
  });

  it("tags every read a dynamic page makes", async () => {
    const calls = stubFetch(200, { items: [], total: 0 });
    await getParts({ category: "gpu" });
    await getFilterOptions("gpu");
    await getPrebuilts();
    await getPrebuilt(1);
    expect(calls.map(c => c.next)).toEqual(Array(4).fill(LIVE_FETCH));
  });

  it("caches no search, and lets static pages pick their own tag", async () => {
    const calls = stubFetch(200, { items: [], total: 0 });
    await getParts({ q: "rtx" });
    await getPrebuilts({ q: "rtx" });
    await getPrebuilts({}, CATALOG_FETCH);
    expect(calls.map(c => [c.cache, c.next])).toEqual([
      ["no-store", undefined], ["no-store", undefined], [undefined, CATALOG_FETCH],
    ]);
  });

  it("getPrebuilt: 404 is null, a failure throws, a delisted one has no price", async () => {
    stubFetch(404, {});
    expect(await getPrebuilt(2)).toBeNull();
    stubFetch(500, {});
    await expect(getPrebuilt(3)).rejects.toThrow("500");
    stubFetch(200, { price_pkr: 9, is_active: false });
    expect((await getPrebuilt(4))?.price_pkr).toBeNull();
    stubFetch(200, { price_pkr: 9, is_active: true });
    expect((await getPrebuilt(5))?.price_pkr).toBe(9);
  });
});
