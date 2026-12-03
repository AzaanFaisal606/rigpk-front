import type { Part } from "@/lib/api";

/**
 * The part picker's paging. Most lists are one stream of /api/parts pages; a
 * K/KF model is two, since the API takes one model value per request.
 */
export interface PickerStream {
  /** specs.model value this stream asks for; undefined asks for none. */
  model?: string;
  items: Part[];
  /** Rows fetched so far, which is the next page's offset. */
  offset: number;
  total: number;
  done: boolean;
}

export const PICKER_PAGE = 50;

export function emptyStream(model?: string): PickerStream {
  return { model, items: [], offset: 0, total: 0, done: false };
}

/** The stream with one more page on the end. A part already in it isn't repeated. */
export function addPage(stream: PickerStream, page: Part[], total: number): PickerStream {
  const seen = new Set(stream.items.map(p => p.id));
  const offset = stream.offset + page.length;
  return {
    ...stream,
    items: [...stream.items, ...page.filter(p => !seen.has(p.id))],
    offset,
    total,
    done: page.length < PICKER_PAGE || offset >= total,
  };
}

/**
 * The streams as one list in the API's order (price, then id). Parts past the
 * last loaded row of a stream with pages left are held back: that stream may
 * still hold something that sorts before them, and the list only ever grows
 * at the end.
 */
export function mergeStreams(streams: PickerStream[], sort: "price_asc" | "price_desc"): Part[] {
  const dir = sort === "price_desc" ? -1 : 1;
  const cmp = (a: Part, b: Part) => dir * ((a.price_pkr ?? 0) - (b.price_pkr ?? 0)) || a.id - b.id;
  const ends = streams.filter(s => !s.done).map(s => s.items[s.items.length - 1]);
  return streams
    .flatMap(s => s.items)
    .filter(p => ends.every(end => end !== undefined && cmp(p, end) <= 0))
    .sort(cmp);
}
