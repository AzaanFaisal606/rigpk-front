import type { SlotKey } from "@/lib/types";
import type { SearchIndexPayload } from "@/lib/search-index";
import { CATALOG_FETCH, LIVE_FETCH } from "@/lib/catalog-cache";
export type { SlotKey };

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export interface SourceHealth {
  /** Latest scrape of this retailer failed — its listings are from an earlier run. */
  stale: boolean;
  last_run_at: string;
  last_success_at: string | null;
  last_products: number;
  last_error: string | null;
}

export interface Stats {
  total_parts: number;
  total_price_rows: number;
  by_source: Record<string, number>;
  by_category: Record<string, number>;
  /** Keyed by source domain, e.g. "amdhouse.pk". Absent for never-scraped sources. */
  sources?: Record<string, SourceHealth>;
}

export type StatsResult =
  | { ok: true; data: Stats }
  | { ok: false; error: "network" | "http"; status?: number };

export async function getStats(): Promise<StatsResult> {
  try {
    // Stats change only when a scrape runs, which refreshes this tag; a timed
    // window would rebuild the homepage (an ISR write) for nothing.
    const res = await fetch(`${API_BASE}/api/stats`, { next: CATALOG_FETCH });
    if (!res.ok) return { ok: false, error: "http", status: res.status };
    const data = await res.json();
    return { ok: true, data };
  } catch {
    return { ok: false, error: "network" };
  }
}

export interface PartSpecs {
  brand?: string;
  /** Canonical GPU/CPU model ("RTX 4060 Ti", "i5-14600KF"), from the backend allowlist. */
  model?: string;
  socket?: string;
  vram?: string;
  ddr_type?: string;
  speed?: string;
  chipset?: string;
  wattage?: string;
  rating?: string;
  form_factor?: string;
  type?: string;
  aio_size?: string;
  fan_size?: string;
  interface?: string;
  capacity?: string;
  condition?: string;
  screen_size?: string;
  resolution?: string;
  refresh_rate?: string;
  panel?: string;
}

export interface FilterOptions {
  brand?: string[];
  socket?: string[];
  model?: string[];
  vram?: string[];
  ddr_type?: string[];
  speed?: string[];
  chipset?: string[];
  wattage?: string[];
  rating?: string[];
  form_factor?: string[];
  type?: string[];
  aio_size?: string[];
  fan_size?: string[];
  interface?: string[];
  capacity?: string[];
  screen_size?: string[];
  resolution?: string[];
  refresh_rate?: string[];
  panel?: string[];
}

export interface Part {
  id: number;
  source: string;
  name: string;
  category: string;
  url: string;
  thumbnail_url: string | null;
  price_pkr: number | null;
  specs: PartSpecs | null;
  /** "Used" / "Open Box" / "Refurbished"; null or absent means new. */
  condition?: string | null;
  /** The last scrape of its store couldn't re-check it, so it was kept as it was. */
  stale?: boolean;
}

export type PartsResult =
  | { ok: true; items: Part[]; total: number }
  | { ok: false; error: "network" | "http"; status?: number };

export interface PartsParams {
  category?: string;
  source?: string;
  min_price?: number;
  max_price?: number;
  sort?: "price_asc" | "price_desc";
  limit?: number;
  offset?: number;
  q?: string;
  brand?: string;
  socket?: string;
  /** Exact specs.model value ("RTX 4060 Ti", "i5-14600KF"). */
  model?: string;
  vram?: string;
  ddr_type?: string;
  speed?: string;
  chipset?: string;
  wattage?: string;
  rating?: string;
  form_factor?: string;
  type?: string;
  aio_size?: string;
  fan_size?: string;
  interface?: string;
  capacity?: string;
  screen_size?: string;
  resolution?: string;
  refresh_rate?: string;
  panel?: string;
  include_specs?: boolean;
  /** Drop rows with this specs.type (untyped rows stay). */
  exclude_type?: string;
  /** Aborts the underlying fetch — lets a caller cancel a stale in-flight request. */
  signal?: AbortSignal;
}

export async function getParts(params: PartsParams = {}): Promise<PartsResult> {
  const query = new URLSearchParams();
  const keys: (keyof PartsParams)[] = [
    "category", "source", "min_price", "max_price", "sort", "limit", "offset", "q",
    "brand", "socket", "model", "vram", "ddr_type", "speed", "chipset", "wattage",
    "rating", "form_factor", "type", "aio_size", "fan_size", "interface", "capacity",
    "screen_size", "resolution", "refresh_rate", "panel",
    "include_specs", "exclude_type",
  ];
  for (const key of keys) {
    const val = params[key];
    if (val !== undefined && val !== null && val !== "") {
      query.set(key, String(val));
    }
  }
  try {
    // A search result must never be cached. One backend hiccup used to pin an
    // empty result to a query string, so retyping the same query kept
    // returning nothing — the "sometimes works, sometimes doesn't" report.
    const res = await fetch(
      `${API_BASE}/api/parts?${query}`,
      params.q
        ? { cache: "no-store", signal: params.signal }
        : { next: LIVE_FETCH, signal: params.signal },
    );
    if (!res.ok) return { ok: false, error: "http", status: res.status };
    const data = await res.json();
    return { ok: true, items: data.items, total: data.total };
  } catch {
    return { ok: false, error: "network" };
  }
}

export async function getSearchIndex(
  category: string,
): Promise<SearchIndexPayload | null> {
  try {
    const res = await fetch(`${API_BASE}/api/search-index?category=${category}`);
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function getPartsByIds(ids: number[]): Promise<PartsResult> {
  if (ids.length === 0) return { ok: true, items: [], total: 0 };
  try {
    const res = await fetch(`${API_BASE}/api/parts?ids=${ids.join(",")}`, {
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: "http", status: res.status };
    const data = await res.json();
    return { ok: true, items: data.items, total: data.total };
  } catch {
    return { ok: false, error: "network" };
  }
}

/** One listing by id, in or out of stock. Null when it's unknown or unreachable. */
export async function getPartById(id: number): Promise<(Part & { is_active: boolean }) | null> {
  try {
    const res = await fetch(`${API_BASE}/api/parts/${id}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getFilterOptions(category: string): Promise<FilterOptions> {
  try {
    const res = await fetch(
      `${API_BASE}/api/parts/filters?category=${category}`,
      { next: LIVE_FETCH },
    );
    if (!res.ok) return {};
    return res.json();
  } catch {
    return {};
  }
}

export interface ShareSlotValue {
  id: number;
  qty: number;
}

export async function shareBuild(
  build: Partial<Record<SlotKey, ShareSlotValue>>
): Promise<{ code: string } | null> {
  try {
    const res = await fetch(`${API_BASE}/api/builds/share`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(build),
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

/** A part as returned inside a resolved shared build: the usual Part fields
 * plus quantity and stock, at today's website price. */
export interface SharedPart extends Part {
  qty: number;
  is_active: boolean;
  delisted_at: string | null;
}

export type SharedBuildResult =
  | { ok: true; data: Partial<Record<SlotKey, SharedPart>> }
  | { ok: false; error: "network" | "http"; status?: number };

export async function getSharedBuild(
  code: string
): Promise<SharedBuildResult> {
  try {
    const res = await fetch(`${API_BASE}/api/builds/share/${code}`);
    if (!res.ok) return { ok: false, error: "http", status: res.status };
    const data = await res.json();
    return { ok: true, data };
  } catch {
    return { ok: false, error: "network" };
  }
}

/** Retailer description for the part popup. Every list is empty when the store gave none. */
export interface PartDetails {
  overview: string | null;
  highlights: string[];
  /** [group | null, label, value], labels as the retailer wrote them. */
  specs: [string | null, string, string][];
  /** Stock and price as of this request; null or absent when not known. */
  is_active?: boolean | null;
  price_pkr?: number | null;
  stale?: boolean;
}

/** Today's price, null when out of stock. `part` is whatever list or page it was opened from, maybe an old copy. */
export function currentPrice(part: Pick<Part, "price_pkr">, details: PartDetails | null): number | null {
  if (typeof details?.is_active !== "boolean") return part.price_pkr;
  return details.is_active ? details.price_pkr ?? null : null;
}

/**
 * Resolves null on a network/HTTP failure (the popup shows a retry-later note).
 * The browser's HTTP cache makes a reopened popup instant for 5 minutes (the
 * endpoint's max-age); nothing here may keep it longer, or stock goes stale.
 */
export async function getPartDetails(id: number, signal?: AbortSignal): Promise<PartDetails | null> {
  try {
    const res = await fetch(`${API_BASE}/api/parts/${id}/details`, { signal });
    if (!res.ok) return null;
    return (await res.json()) as PartDetails;
  } catch {
    return null;
  }
}
