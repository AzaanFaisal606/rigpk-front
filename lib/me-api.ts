import { API_BASE, type Part } from "@/lib/api";
import { getApiToken, resetApiToken } from "@/lib/api-token";
import type { SlotKey } from "@/lib/types";

/**
 * Typed client for FastAPI's `/api/me/*` (backend/routers/me.py).
 * Browser-only in practice: every call
 * needs a Better Auth JWT, so nothing here runs during a page render.
 *
 * Results mirror lib/api.ts: a failure is never an empty list. `status` is
 * the HTTP status, 401 when there is no token (no request is made), and 0
 * for a network error or an unreadable reply. A 429 carries `retryAfter`
 * (seconds) when FastAPI sent a Retry-After header.
 */
export type MeResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; retryAfter?: number };

export type LiveStatus = "ok" | "not_found" | "blocked" | "error" | "unsupported";

/**
 * Latest live-check result stored on one item (backend/live_check.py,
 * `merge_check`). For `ok` / `not_found` it is the retailer's answer. For
 * `blocked` / `error` / `unsupported` ("couldn't check") `price_pkr` and
 * `in_stock` are carried over from the last good answer, dated
 * `last_good_at` (null, with null price/stock, if there never was one).
 */
export interface LiveCheck {
  status: LiveStatus;
  price_pkr: number | null;
  in_stock: boolean | null;
  checked_at: string;
  detail: string;
  /** Only on blocked / error / unsupported. */
  last_good_at?: string | null;
}

/** The price to show: the newer of the user's last good check and the site's last scrape. */
export interface CurrentPrice {
  price_pkr: number | null;
  in_stock: boolean;
  as_of: string | null;
  from: "check" | "site";
}

/** One part of a saved build, as stored (server-filled snapshot). */
export interface SavedBuildItem {
  slot: SlotKey;
  qty: number;
  part_id: number;
  source: string;
  url: string;
  name: string;
  category: string;
  thumbnail_url: string | null;
  price_at_save: number | null;
  check: LiveCheck | null;
  /** czone/junaid product id, filled in the background after a save. */
  webx_id?: number;
}

/** What the website itself says about the part: the last scrape, never a live check. */
export interface SitePrice {
  price_pkr: number | null;
  is_active: boolean;
  as_of: string | null;
  /** The last scrape of its store couldn't re-check it. */
  stale?: boolean;
}

/** An item as every /api/me/builds route returns it. Both are null if the part row is gone. */
export interface SavedBuildItemWithCurrent extends SavedBuildItem {
  current: CurrentPrice | null;
  site: SitePrice | null;
}

/** A saved build row. */
export interface SavedBuild<I extends SavedBuildItem = SavedBuildItem> {
  id: number;
  name: string;
  items: I[];
  created_at: string;
  updated_at: string;
  last_checked_at: string | null;
  /** How many live checks have run on this build. */
  check_count: number;
}

/** GET/POST/PUT/PATCH /api/me/builds[/id] and POST .../check. */
export type SavedBuildDetail = SavedBuild<SavedBuildItemWithCurrent>;

/** Request body for create/update: what sharing sends, part id + qty per slot. */
export type BuildSlots = Partial<Record<SlotKey, { id: number; qty: number }>>;

/** One slot of a saved build as the builder loads it: website price and stock only. */
export interface BuilderSlot {
  part: Part & { is_active: boolean };
  qty: number;
}

/** GET /api/me/builds/{id}/parts. */
export interface BuilderBuild {
  id: number;
  name: string;
  slots: Partial<Record<SlotKey, BuilderSlot>>;
}

/**
 * A bookmark row: the `Part` shape PartRow takes (specs always null here),
 * not filtered by stock: a delisted part comes back with `is_active: false`.
 */
export interface BookmarkedPart extends Part {
  last_seen_at: string | null;
  is_active: boolean;
  bookmarked_at: string;
}

export interface BookmarkToggle {
  part_id: number;
  bookmarked: boolean;
}

export interface Deleted {
  deleted: true;
}

async function request<T>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
  explicitToken?: string,
): Promise<MeResult<T>> {
  const token = explicitToken ?? (await getApiToken());
  if (!token) return { ok: false, status: 401 };
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      // Bearer only; no cookie ever goes to Render.
      credentials: "omit",
    });
    if (!res.ok) {
      if (res.status === 401 && explicitToken === undefined) resetApiToken();
      const retryAfter = Number(res.headers.get("Retry-After"));
      return retryAfter > 0
        ? { ok: false, status: res.status, retryAfter }
        : { ok: false, status: res.status };
    }
    if (res.status === 204) return { ok: true, data: null as T };
    const text = await res.text();
    return { ok: true, data: (text ? JSON.parse(text) : null) as T };
  } catch {
    return { ok: false, status: 0 };
  }
}

export const listBuilds = () =>
  request<{ builds: SavedBuildDetail[] }>("/api/me/builds", "GET");

/** 201 with the saved build. 400 unknown part id, 409 at 50 builds, 422 bad body. */
export const createBuild = (name: string, slots: BuildSlots) =>
  request<SavedBuildDetail>("/api/me/builds", "POST", { name, slots });

export const getBuild = (id: number) =>
  request<SavedBuildDetail>(`/api/me/builds/${id}`, "GET");

/** Unchanged (slot, part) keeps price_at_save, check and webx_id; swapped parts start fresh. */
export const updateBuild = (id: number, name: string, slots: BuildSlots) =>
  request<SavedBuildDetail>(`/api/me/builds/${id}`, "PUT", { name, slots });

/** Name only: parts, checks and the list order stay as they are. */
export const renameBuild = (id: number, name: string) =>
  request<SavedBuildDetail>(`/api/me/builds/${id}`, "PATCH", { name });

/** A saved build for the builder: full Part rows with specs, website prices, delisted parts kept and flagged. */
export const getBuilderBuild = (id: number) =>
  request<BuilderBuild>(`/api/me/builds/${id}/parts`, "GET");

export const deleteBuild = (id: number) =>
  request<Deleted>(`/api/me/builds/${id}`, "DELETE");

/**
 * Live availability: asks each retailer now (up to ~10 s) and returns the
 * build with the results stored. 429 with `retryAfter` (seconds) within 2 min
 * of the build's last check or past 30 checks a day.
 */
export const checkBuild = (id: number) =>
  request<SavedBuildDetail>(`/api/me/builds/${id}/check`, "POST");

export const getBookmarkIds = () =>
  request<{ ids: number[] }>("/api/me/bookmarks/ids", "GET");

/** Newest bookmark first. */
export async function listBookmarks(): Promise<MeResult<{ parts: BookmarkedPart[] }>> {
  const res = await request<{ parts: (Omit<BookmarkedPart, "specs"> & { specs?: BookmarkedPart["specs"] })[] }>(
    "/api/me/bookmarks",
    "GET",
  );
  if (!res.ok) return res;
  const parts = res.data?.parts;
  if (!Array.isArray(parts)) return { ok: false, status: 0 };
  return { ok: true, data: { parts: parts.map((p) => ({ ...p, specs: p.specs ?? null })) } };
}

/** Idempotent. 404 unknown part, 409 at 200 bookmarks. */
export const addBookmark = (partId: number) =>
  request<BookmarkToggle>(`/api/me/bookmarks/${partId}`, "PUT");

export const removeBookmark = (partId: number) =>
  request<BookmarkToggle>(`/api/me/bookmarks/${partId}`, "DELETE");

/**
 * Deletes the user's saved builds and bookmarks. The browser calls it with
 * no argument; Better Auth's delete-user hook (lib/auth.ts) passes a token it
 * signed server-side.
 */
export const deleteMyData = (token?: string) =>
  request<Deleted>("/api/me/data", "DELETE", undefined, token);
