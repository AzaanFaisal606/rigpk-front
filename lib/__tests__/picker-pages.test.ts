import { describe, expect, it } from "vitest";
import type { Part } from "@/lib/api";
import { addPage, emptyStream, mergeStreams, PICKER_PAGE } from "@/lib/picker-pages";

const part = (id: number, price: number) => ({ id, price_pkr: price }) as Part;
const page = (from: number, n: number, price: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => part(from + i, price(i)));

describe("picker pages", () => {
  it("pages one list to its end, without repeats", () => {
    let s = addPage(emptyStream(), page(1, PICKER_PAGE, i => 1000 - i), 72);
    expect(s.done).toBe(false);
    s = addPage(s, page(PICKER_PAGE, 22, i => 951 - i), 72); // first row repeats
    expect(s.done).toBe(true);
    expect(s.items).toHaveLength(71);
    expect(mergeStreams([s], "price_desc")).toEqual(s.items);
  });

  it("stops on a short page even when the total says otherwise", () => {
    expect(addPage(emptyStream(), [part(1, 5)], 300).done).toBe(true);
  });

  it("never inserts above what is already listed when merging a K/KF pair", () => {
    const k = addPage(emptyStream("K"), page(1, PICKER_PAGE, i => 100 + i), 60);
    const kf = addPage(emptyStream("KF"), page(500, 10, i => 120 + i * 10), 10);
    const before = mergeStreams([k, kf], "price_asc");
    const after = mergeStreams([addPage(k, page(51, 10, i => 150 + i), 60), kf], "price_asc");
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after).toHaveLength(70);
  });
});
