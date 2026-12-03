import { describe, expect, it } from "vitest";
import { isSlotKey, SLOT_CATEGORY, SLOT_LABELS, SLOT_SUB, SLOTS } from "@/lib/slots";
import { MARKET_ROUTE_CATEGORIES, SOURCE_SHORT, SOURCES } from "@/lib/constants";

describe("slots", () => {
  it("has the eight slots in display order, each labelled", () => {
    expect(SLOTS).toEqual(["cpu", "gpu", "ram", "motherboard", "psu", "case", "ssd", "cooling"]);
    for (const map of [SLOT_LABELS, SLOT_SUB, SLOT_CATEGORY]) {
      expect(Object.keys(map).sort()).toEqual([...SLOTS].sort());
    }
    for (const slot of SLOTS) expect(MARKET_ROUTE_CATEGORIES).toContain(SLOT_CATEGORY[slot]);
  });

  it("isSlotKey takes only slot keys", () => {
    expect(isSlotKey("gpu")).toBe(true);
    for (const bad of ["", "hdd", "toString", null, undefined]) expect(isSlotKey(bad)).toBe(false);
  });
});

describe("SOURCE_SHORT", () => {
  it("labels every retailer by host", () => {
    expect(SOURCE_SHORT["czone.com.pk"]).toBe("CZone");
    expect(Object.keys(SOURCE_SHORT)).toHaveLength(SOURCES.length);
  });
});
