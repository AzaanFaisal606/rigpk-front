import { describe, expect, it } from "vitest";
import type { LiveCheck, SavedBuildDetail, SavedBuildItemWithCurrent } from "@/lib/me-api";
import {
  buildCaption, buildTotals, cooldownUntil, diffCheck, diffSummary, formatCountdown, formatDay,
  formatDayTime, formatLakh, formatLastChecked, formatRs, formatWhen, inSlotOrder, isOos, isUnchecked,
  itemDelta, itemState, itemTotal, lastChecked, timeOf, unitPrice,
} from "@/lib/saved-build";

const SITE = "2026-11-27T06:00:00Z";
const LIVE = "2026-12-02T16:14:00.123456Z";
const NOW = new Date(2026, 11, 2, 22, 0);

function item(over: Partial<SavedBuildItemWithCurrent> = {}): SavedBuildItemWithCurrent {
  return {
    slot: "cpu", qty: 1, part_id: 1, source: "czone.com.pk", url: "https://czone.com.pk/x", name: "X",
    category: "cpu", thumbnail_url: null, price_at_save: 1000, check: null,
    current: { price_pkr: 1000, in_stock: true, as_of: SITE, from: "site" },
    site: { price_pkr: 1000, is_active: true, as_of: SITE },
    ...over,
  };
}
const cur = (price_pkr: number | null, in_stock = true, from: "check" | "site" = "check") =>
  ({ price_pkr, in_stock, as_of: from === "check" ? LIVE : SITE, from });
const check = (status: LiveCheck["status"], over: Partial<LiveCheck> = {}): LiveCheck =>
  ({ status, price_pkr: null, in_stock: null, checked_at: LIVE, detail: "", ...over });
const build = (items: SavedBuildItemWithCurrent[], last_checked_at: string | null = null): SavedBuildDetail => ({
  id: 1, name: "B", items, created_at: SITE, updated_at: SITE, last_checked_at, check_count: 0,
});

describe("item prices", () => {
  it("multiplies by quantity", () => {
    expect(itemTotal(item({ qty: 2, current: cur(1500) }))).toBe(3000);
  });
  it("falls back to the site price, then the saved price, then null", () => {
    expect(unitPrice(item({ current: cur(null) }))).toBe(1000);
    expect(unitPrice(item({ current: null, site: null }))).toBe(1000);
    expect(unitPrice(item({ current: null, site: null, price_at_save: null }))).toBeNull();
    expect(itemTotal(item({ current: null, site: null, price_at_save: null, qty: 2 }))).toBeNull();
  });
  it("treats a gone part as out of stock", () => {
    expect(isOos(item({ current: null, site: null }))).toBe(true);
    expect(isOos(item())).toBe(false);
    expect(isOos(item({ current: cur(1000, false) }))).toBe(true);
  });
});

describe("itemDelta", () => {
  it("compares the current price with the saved one, per unit", () => {
    expect(itemDelta(item({ qty: 3, current: cur(1100) }))).toBeCloseTo(10);
    expect(itemDelta(item({ current: cur(750) }))).toBeCloseTo(-25);
    expect(itemDelta(item())).toBe(0);
  });
  it("is null out of stock or without both prices", () => {
    expect(itemDelta(item({ current: cur(1100, false) }))).toBeNull();
    expect(itemDelta(item({ current: cur(null) }))).toBeNull();
    expect(itemDelta(item({ price_at_save: null }))).toBeNull();
    expect(itemDelta(item({ price_at_save: 0 }))).toBeNull();
    expect(itemDelta(item({ current: null }))).toBeNull();
  });
});

describe("itemState", () => {
  it("covers each state", () => {
    expect(itemState(item({ current: cur(1100) }))).toBe("up");
    expect(itemState(item({ current: cur(900) }))).toBe("down");
    expect(itemState(item({ current: cur(1000.2) }))).toBe("same");
    expect(itemState(item({ current: cur(1100, false) }))).toBe("oos");
    expect(itemState(item({ check: check("blocked") }))).toBe("unchecked");
    expect(itemState(item({ current: cur(null), site: null, price_at_save: null }))).toBe("unpriced");
  });
  it("drops the couldn't-check note once the site has scraped since", () => {
    const later = { price_pkr: 1000, in_stock: true, as_of: "2026-12-04T06:00:00Z", from: "site" as const };
    expect(isUnchecked(item({ check: check("error"), current: later }))).toBe(false);
    expect(isUnchecked(item({ check: check("error") }))).toBe(true);
    expect(isUnchecked(item({ check: check("ok") }))).toBe(false);
    expect(isUnchecked(item({ check: check("not_found") }))).toBe(false);
    expect(isUnchecked(item())).toBe(false);
  });
});

describe("buildTotals", () => {
  it("sums quantities, counts out of stock at the last price", () => {
    const t = buildTotals(build([
      item({ qty: 2, current: cur(1200) }),
      item({ slot: "gpu", price_at_save: 5000, current: cur(5000, false) }),
    ]));
    expect(t).toMatchObject({ count: 2, now: 7400, saved: 7000, oos: 1 });
    expect(t.delta).toBeCloseTo((400 / 7000) * 100);
  });
  it("leaves parts with a missing price out of the delta, not out of the sum", () => {
    const t = buildTotals(build([
      item({ current: cur(1100) }),
      item({ slot: "gpu", price_at_save: null, current: cur(9000) }),
    ]));
    expect(t.now).toBe(10100);
    expect(t.saved).toBe(1000);
    expect(t.delta).toBeCloseTo(10);
  });
  it("has no delta for an empty build or one with no saved prices", () => {
    expect(buildTotals(build([]))).toEqual({ count: 0, now: 0, saved: 0, oos: 0, delta: null });
    expect(buildTotals(build([item({ price_at_save: null })])).delta).toBeNull();
  });
});

describe("lastChecked", () => {
  it("takes the newest date behind any price", () => {
    expect(lastChecked(build([item(), item({ slot: "gpu", current: cur(1000) })]))).toEqual({ at: LIVE, from: "check" });
    expect(lastChecked(build([item()]))).toEqual({ at: SITE, from: "site" });
  });
  it("doesn't claim a live check when every shop failed", () => {
    expect(lastChecked(build([item({ check: check("blocked") })], LIVE))).toEqual({ at: SITE, from: "site" });
  });
  it("handles no dates", () => {
    expect(lastChecked(build([]))).toEqual({ at: null, from: "site" });
    expect(lastChecked(build([item({ current: null })])).at).toBeNull();
    expect(formatLastChecked(build([]))).toBe("Not checked yet");
  });
  it("prefers the live check on a tie", () => {
    const tie = [item(), item({ slot: "gpu", current: { ...cur(1), as_of: SITE } })];
    expect(lastChecked(build(tie)).from).toBe("check");
  });
});

describe("buildCaption", () => {
  it("says the most useful thing first", () => {
    expect(buildCaption(build([]))).toBe("khaali dabba.");
    expect(buildCaption(build([item({ current: cur(1, false) })]))).toBe("ek part khatam.");
    expect(buildCaption(build([item({ current: cur(900) })]))).toBe("sasta ho gaya!");
    expect(buildCaption(build([item({ current: cur(1200) })]))).toBe("mehnga ho gaya.");
    expect(buildCaption(build([item()]))).toBe("price check pending.");
    expect(buildCaption(build([item()], LIVE))).toBe("sab set hai.");
  });
});

describe("diffCheck", () => {
  const kind = (b: SavedBuildItemWithCurrent, a: SavedBuildItemWithCurrent) =>
    diffCheck(build([b]), build([a])).cpu?.kind;
  const ok = check("ok");

  it("compares with what was on screen, not with the saved price", () => {
    const before = item({ price_at_save: 2000, current: cur(1000) });
    expect(kind(before, item({ price_at_save: 2000, current: cur(1100), check: ok }))).toBe("up");
    expect(kind(before, item({ price_at_save: 2000, current: cur(900), check: ok }))).toBe("down");
    expect(kind(before, item({ price_at_save: 2000, current: cur(1000), check: ok }))).toBe("same");
  });
  it("applies quantity to both sides", () => {
    const d = diffCheck(build([item({ qty: 2 })]), build([item({ qty: 2, current: cur(1200), check: ok })])).cpu;
    expect(d).toEqual({ kind: "up", before: 2000, after: 2400 });
  });
  it("knows out of stock and back in stock", () => {
    expect(kind(item(), item({ current: cur(1000, false), check: ok }))).toBe("oos");
    expect(kind(item(), item({ current: cur(1000, false), check: check("not_found") }))).toBe("oos");
    expect(kind(item({ current: cur(1000, false) }), item({ current: cur(1200), check: ok }))).toBe("back");
    expect(kind(item({ current: cur(1000, false) }), item({ current: cur(1000, false), check: ok }))).toBe("oos");
  });
  it("marks a failed lookup unchecked even when an old price carries over", () => {
    for (const s of ["blocked", "error", "unsupported"] as const) {
      expect(kind(item(), item({ current: cur(900), check: check(s, { price_pkr: 900 }) }))).toBe("unchecked");
    }
    expect(kind(item(), item({ check: null }))).toBe("unchecked");
  });
  it("survives missing prices and a swapped part", () => {
    const noPrice = item({ price_at_save: null, current: null, site: null });
    expect(diffCheck(build([noPrice]), build([item({ current: cur(500), check: ok })])).cpu)
      .toEqual({ kind: "back", before: null, after: 500 });
    expect(kind(item({ part_id: 9 }), item({ current: cur(500), check: ok }))).toBe("same");
    expect(diffCheck(build([]), build([]))).toEqual({});
  });
  it("returns slots in order", () => {
    const items = [item({ slot: "cooling", check: ok }), item({ slot: "cpu", check: ok })];
    expect(Object.keys(diffCheck(build(items), build(items)))).toEqual(["cpu", "cooling"]);
    expect(inSlotOrder(items).map((i) => i.slot)).toEqual(["cpu", "cooling"]);
    expect(items[0].slot).toBe("cooling");
  });
  it("summarises", () => {
    const d = (kind: "up" | "same" | "unchecked" | "oos") => ({ kind, before: 1, after: 1 });
    expect(diffSummary({ cpu: d("up"), gpu: d("same"), ram: d("oos") })).toBe("1 went up, 1 out of stock, 1 unchanged.");
    expect(diffSummary({ cpu: d("same") })).toBe("Nothing changed. All in stock.");
    expect(diffSummary({ cpu: d("unchecked"), gpu: d("unchecked") })).toMatch(/^No shop answered/);
  });
});

describe("cooldown", () => {
  const t0 = Date.parse("2026-12-02T16:14:00Z");
  it("runs two minutes from the last check", () => {
    expect(cooldownUntil("2026-12-02T16:14:00.000000Z", t0 + 30_000)).toBe(t0 + 120_000);
    expect(cooldownUntil("2026-12-02T16:14:00Z", t0 + 120_000)).toBe(0);
    expect(cooldownUntil(null, t0)).toBe(0);
    expect(cooldownUntil("nonsense", t0)).toBe(0);
  });
  it("tolerates a little skew and ignores a lot", () => {
    expect(cooldownUntil("2026-12-02T16:14:03Z", t0)).toBe(t0 + 120_000);
    expect(cooldownUntil("2026-12-02T18:14:00Z", t0)).toBe(0);
  });
  it("formats", () => {
    expect(formatCountdown(92_000)).toBe("1:32");
    expect(formatCountdown(500)).toBe("0:01");
    expect(formatCountdown(-5)).toBe("0:00");
    expect(formatCountdown(7_500_000)).toBe("2h 05m");
  });
});

describe("formatting", () => {
  it("dates in the viewer's timezone", () => {
    const local = new Date(2026, 11, 2, 21, 14).toISOString();
    expect(formatDayTime(local, NOW)).toBe("2 Dec, 9:14 pm");
    expect(formatDayTime(new Date(2026, 11, 2, 0, 5).toISOString(), NOW)).toBe("2 Dec, 12:05 am");
    expect(formatDay(new Date(2025, 10, 27, 12).toISOString(), NOW)).toBe("27 Nov 2025");
    expect(formatDay("2026-11-27", NOW)).toBe("27 Nov");
    expect(formatDay(null)).toBe("");
    expect(formatDay("junk")).toBe("");
  });
  it("reads zoneless server stamps as UTC, microseconds included", () => {
    expect(timeOf("2026-12-02T16:14:00.123456")).toBe(Date.parse("2026-12-02T16:14:00.123Z"));
    expect(timeOf("2026-12-02 16:14:00")).toBe(Date.parse("2026-12-02T16:14:00Z"));
    expect(timeOf("2026-12-02T16:14:00+05:00")).toBe(Date.parse("2026-12-02T11:14:00Z"));
  });
  it("labels live and site dates", () => {
    const iso = new Date(2026, 11, 2, 21, 14).toISOString();
    expect(formatWhen({ as_of: iso, from: "check" }, NOW)).toEqual({ label: "Live", date: "2 Dec, 9:14 pm" });
    expect(formatWhen({ as_of: iso, from: "site" }, NOW)).toEqual({ label: "Site", date: "2 Dec" });
    expect(formatWhen({ as_of: null, from: "site" })).toBeNull();
    expect(formatWhen(null)).toBeNull();
  });
  it("money", () => {
    expect(formatRs(1234567)).toBe("Rs 1,234,567");
    expect(formatRs(null)).toBe("No price");
    expect(formatLakh(0)).toBe("Rs 0");
    expect(formatLakh(45000)).toBe("Rs 45,000");
    expect(formatLakh(664000)).toBe("Rs 6.6 lakh");
    expect(formatLakh(12_000_000)).toBe("Rs 1.2 crore");
  });
});
