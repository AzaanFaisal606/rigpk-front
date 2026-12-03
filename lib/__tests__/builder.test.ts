import { describe, expect, it, vi } from "vitest";
import type { Part, SharedPart } from "@/lib/api";
import type { SavedBuildDetail } from "@/lib/me-api";
import {
  buildNameToSave, DEFAULT_BUILD_NAME, EMPTY_BUILD, fromBuilderBuild, fromPending, fromShared, isOutOfStock,
  parseBuildParams, partCount, saveBuild, toSlots,
} from "@/lib/builder";

const part = (id: number, over: Partial<Part & { is_active: boolean }> = {}) => ({
  id, source: "czone.com.pk", name: `Part ${id}`, category: "gpu", url: "https://x", thumbnail_url: null,
  price_pkr: 1000, specs: null, ...over,
});
const shared = (id: number, over: Partial<SharedPart> = {}): SharedPart => ({
  ...part(id), qty: 1, is_active: true, delisted_at: null, ...over,
});
const params = (q: string) => parseBuildParams(new URLSearchParams(q));

describe("parseBuildParams", () => {
  it("reads each source and the slot", () => {
    expect(params("")).toEqual({ source: { mode: "new" }, key: "new", slot: null });
    expect(params("edit=7&slot=gpu")).toEqual({ source: { mode: "edit", id: 7 }, key: "edit:7", slot: "gpu" });
    expect(params("share=AbC")).toEqual({ source: { mode: "share", code: "AbC" }, key: "share:AbC", slot: null });
    expect(params("resume=1").source).toEqual({ mode: "resume" });
  });
  it("gives every source its own key, so state can't cross between them", () => {
    const keys = ["", "edit=1", "edit=2", "share=1", "share=2", "resume=1"].map((q) => params(q).key);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("lets edit win, and treats a bad id as not found rather than a new build", () => {
    expect(params("edit=7&share=A&resume=1").source).toEqual({ mode: "edit", id: 7 });
    for (const bad of ["", "abc", "0", "-1", "1.5", "1e3"]) {
      expect(params(`edit=${bad}`).source).toEqual({ mode: "edit", id: null });
    }
    expect(params("edit=7&slot=hdd").slot).toBeNull();
  });
});

describe("fromShared", () => {
  it("fills in-stock parts and names the ones left out", () => {
    const { build, dropped } = fromShared({
      gpu: shared(1, { qty: 2 }),
      cpu: shared(2, { is_active: false }),
      ram: shared(3, { price_pkr: null }),
    });
    expect(build.gpu?.qty).toBe(2);
    expect(build.cpu).toBeNull();
    expect(build.ram).toBeNull();
    expect(dropped).toEqual(["Part 2", "Part 3"]);
  });
  it("starts from an empty build every time", () => {
    fromShared({ gpu: shared(1) });
    expect(EMPTY_BUILD.gpu).toBeNull();
    expect(partCount(fromShared({}).build)).toBe(0);
  });
});

it("fromBuilderBuild keeps out-of-stock parts", () => {
  const build = fromBuilderBuild({
    id: 1, name: "A", slots: { gpu: { part: part(1, { is_active: false }) as Part & { is_active: boolean }, qty: 1 } },
  });
  expect(build.gpu && isOutOfStock(build.gpu.part)).toBe(true);
  expect(toSlots(build)).toEqual({ gpu: { id: 1, qty: 1 } });
});

describe("fromPending", () => {
  const pending = {
    kind: "build" as const, name: "N", buildId: null as number | null,
    slots: { gpu: { id: 1, qty: 1 }, ram: { id: 2, qty: 2 }, case: { id: 3, qty: 1 } },
  };
  const parts = [part(1), part(2, { is_active: false, name: "Dead RAM" })];

  it("lists what a new build lost", () => {
    const { build, missing } = fromPending(pending, parts);
    expect(toSlots(build)).toEqual({ gpu: { id: 1, qty: 1 } });
    expect(missing).toEqual(["Dead RAM", "Case (no longer listed)"]);
  });
  it("keeps out-of-stock parts when editing a saved build", () => {
    const { build, missing } = fromPending({ ...pending, buildId: 9 }, parts);
    expect(build.ram).toEqual({ part: parts[1], qty: 2 });
    expect(missing).toEqual(["Case (no longer listed)"]);
  });
});

describe("buildNameToSave", () => {
  it("names a blank new build and keeps a blank edited one", () => {
    expect(buildNameToSave("  ", null)).toBe(DEFAULT_BUILD_NAME);
    expect(buildNameToSave("  ", "Old")).toBe("Old");
    expect(buildNameToSave("  My   rig ", "Old")).toBe("My rig");
  });
});

describe("saveBuild", () => {
  const ok = (id: number) => ({ ok: true as const, data: { id } as SavedBuildDetail });
  const fail = (status: number) => ({ ok: false as const, status });
  const req = (buildId: number | null) => ({ buildId, name: "N", slots: { gpu: { id: 1, qty: 1 } } });

  it("creates without an id", async () => {
    const api = { createBuild: vi.fn().mockResolvedValue(ok(5)), updateBuild: vi.fn() };
    expect(await saveBuild(req(null), api)).toEqual({ kind: "created", id: 5, replaced: false });
    expect(api.updateBuild).not.toHaveBeenCalled();
  });
  it("overwrites with an id", async () => {
    const api = { createBuild: vi.fn(), updateBuild: vi.fn().mockResolvedValue(ok(9)) };
    expect(await saveBuild(req(9), api)).toEqual({ kind: "updated", id: 9 });
    expect(api.createBuild).not.toHaveBeenCalled();
  });
  it("saves a new entry when the build was deleted elsewhere", async () => {
    const api = { createBuild: vi.fn().mockResolvedValue(ok(10)), updateBuild: vi.fn().mockResolvedValue(fail(404)) };
    expect(await saveBuild(req(9), api)).toEqual({ kind: "created", id: 10, replaced: true });
  });
  it.each([null, 9])("a 401 asks for sign-in (buildId %s)", async (id) => {
    const r = vi.fn().mockResolvedValue(fail(401));
    expect(await saveBuild(req(id), { createBuild: r, updateBuild: r })).toEqual({ kind: "signed-out" });
  });
  it("never creates a copy when an overwrite merely failed", async () => {
    const api = { createBuild: vi.fn(), updateBuild: vi.fn().mockResolvedValue(fail(0)) };
    expect((await saveBuild(req(9), api)).kind).toBe("error");
    expect(api.createBuild).not.toHaveBeenCalled();
  });
  it.each([[409, /50/], [400, /gone/], [422, /name/], [0, /Retry/], [500, /Retry/]])(
    "explains a %i", async (status, text) => {
      const r = vi.fn().mockResolvedValue(fail(status as number));
      const out = await saveBuild(req(null), { createBuild: r, updateBuild: r });
      expect(out.kind === "error" && out.message).toMatch(text as RegExp);
    },
  );
});
