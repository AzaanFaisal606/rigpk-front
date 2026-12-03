import type { CurrentPrice, SavedBuildDetail, SavedBuildItemWithCurrent } from "@/lib/me-api";
import { SLOTS } from "@/lib/slots";
import type { SlotKey } from "@/lib/types";

/**
 * Pure price logic for saved builds: what the account page and the build modal
 * show. No fetching and no DOM. Prices per unit come from the server's
 * `current` (the newer of the live check and the site's scrape); quantities
 * are applied here.
 */

type Item = SavedBuildItemWithCurrent;
type Build = SavedBuildDetail;

/** A change smaller than this rounds to 0.0% and isn't shown. */
export const DELTA_MIN = 0.05;

/** Server cooldown between two checks of one build (backend/live_check.py). */
export const COOLDOWN_MS = 120_000;

// ── one item ────────────────────────────────────────────────────────────────

/** Items in slot order, whatever order the server stored them in. */
export function inSlotOrder<I extends { slot: SlotKey }>(items: readonly I[]): I[] {
  return [...items].sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
}

/** The last price known for one unit. An out-of-stock part keeps its last price. */
export function unitPrice(item: Item): number | null {
  return item.current?.price_pkr ?? item.site?.price_pkr ?? item.price_at_save ?? null;
}

/** Last known price × quantity, null when no price was ever known. */
export function itemTotal(item: Item): number | null {
  const unit = unitPrice(item);
  return unit === null ? null : unit * item.qty;
}

/** Out of stock, or gone from the site with no live answer to say otherwise. */
export function isOos(item: Item): boolean {
  return !item.current?.in_stock;
}

/**
 * Percent change since the part was saved. Null when there is nothing honest
 * to compare: out of stock, or either price missing. 0 when unchanged.
 */
export function itemDelta(item: Item): number | null {
  const now = item.current?.price_pkr ?? null;
  const saved = item.price_at_save;
  if (isOos(item) || now === null || saved === null || saved <= 0) return null;
  return ((now - saved) / saved) * 100;
}

/** True when the latest live check got no answer; the price shown is an older one. */
export function isUnchecked(item: Item): boolean {
  const s = item.check?.status;
  if (s === undefined || s === "ok" || s === "not_found") return false;
  // A site scrape newer than the failed attempt is a real answer.
  const tried = timeOf(item.check?.checked_at);
  const shown = timeOf(item.current?.as_of);
  return tried === null || shown === null || shown <= tried;
}

export type ItemState = "oos" | "unpriced" | "unchecked" | "up" | "down" | "same";

/** The one thing to say about a row when no check is running. */
export function itemState(item: Item): ItemState {
  if (isOos(item)) return "oos";
  if (unitPrice(item) === null) return "unpriced";
  if (isUnchecked(item)) return "unchecked";
  const d = itemDelta(item);
  if (d === null || Math.abs(d) < DELTA_MIN) return "same";
  return d > 0 ? "up" : "down";
}

// ── the whole build ─────────────────────────────────────────────────────────

export interface BuildTotals {
  /** Parts in the build (slots filled, not units). */
  count: number;
  /** Sum of last known prices, out-of-stock parts included. */
  now: number;
  /** Sum of the prices at save time. */
  saved: number;
  /** Parts out of stock. */
  oos: number;
  /** Percent change over the parts that have both prices; null when none do. */
  delta: number | null;
}

export function buildTotals(build: Pick<Build, "items">): BuildTotals {
  let now = 0;
  let saved = 0;
  let oos = 0;
  let nowBoth = 0;
  let savedBoth = 0;
  for (const item of build.items) {
    const unit = unitPrice(item);
    const was = item.price_at_save;
    now += (unit ?? 0) * item.qty;
    saved += (was ?? 0) * item.qty;
    if (isOos(item)) oos += 1;
    if (unit !== null && was !== null && was > 0) {
      nowBoth += unit * item.qty;
      savedBoth += was * item.qty;
    }
  }
  return {
    count: build.items.length,
    now,
    saved,
    oos,
    delta: savedBoth > 0 ? ((nowBoth - savedBoth) / savedBoth) * 100 : null,
  };
}

/** The newest date behind any price shown: a live answer or the site's scrape. */
export function lastChecked(build: Pick<Build, "items">): { at: string | null; from: CurrentPrice["from"] } {
  let best: { at: string; from: CurrentPrice["from"]; t: number } | null = null;
  for (const { current } of build.items) {
    const t = timeOf(current?.as_of);
    if (!current?.as_of || t === null) continue;
    if (best === null || t > best.t || (t === best.t && current.from === "check")) {
      best = { at: current.as_of, from: current.from, t };
    }
  }
  return best ? { at: best.at, from: best.from } : { at: null, from: "site" };
}

const COUNT_WORDS = ["", "ek", "do", "teen", "chaar", "paanch", "chhe", "saat", "aath"];

/** The caption on a build's strip. */
export function buildCaption(build: Pick<Build, "items" | "last_checked_at">): string {
  const t = buildTotals(build);
  if (t.count === 0) return "khaali dabba.";
  if (t.oos > 0) return `${COUNT_WORDS[t.oos] ?? t.oos} part khatam.`;
  if (t.delta !== null && t.delta < -DELTA_MIN) return "sasta ho gaya!";
  if (t.delta !== null && t.delta > DELTA_MIN) return "mehnga ho gaya.";
  if (!build.last_checked_at) return "price check pending.";
  return "sab set hai.";
}

// ── the live check ──────────────────────────────────────────────────────────

export type DiffKind = "up" | "down" | "same" | "oos" | "back" | "unchecked";

export interface SlotDiff {
  kind: DiffKind;
  /** The row total on screen before the check, null when there was none. */
  before: number | null;
  /** The row total now. */
  after: number | null;
}

/**
 * What the check changed, row by row, against what was on screen before it
 * (not against price_at_save: that is the delta chip's job).
 */
export function diffCheck(
  before: Pick<Build, "items">,
  after: Pick<Build, "items">,
): Partial<Record<SlotKey, SlotDiff>> {
  const out: Partial<Record<SlotKey, SlotDiff>> = {};
  for (const item of inSlotOrder(after.items)) {
    const prev = before.items.find((p) => p.slot === item.slot && p.part_id === item.part_id);
    const was = prev ? unitPrice(prev) : null;
    const is = unitPrice(item);
    const diff = { before: was === null ? null : was * item.qty, after: is === null ? null : is * item.qty };
    out[item.slot] = { ...diff, kind: diffKind(prev, item, was, is) };
  }
  return out;
}

function diffKind(prev: Item | undefined, item: Item, was: number | null, is: number | null): DiffKind {
  const status = item.check?.status;
  if (status !== "ok" && status !== "not_found") return "unchecked";
  if (isOos(item)) return "oos";
  if (prev && isOos(prev)) return "back";
  if (was === null || is === null || was === is) return "same";
  return is > was ? "up" : "down";
}

/** "2 prices went up, 1 went down, 1 out of stock." for the status line and screen readers. */
export function diffSummary(diff: Partial<Record<SlotKey, SlotDiff>>): string {
  const n: Record<DiffKind, number> = { up: 0, down: 0, same: 0, oos: 0, back: 0, unchecked: 0 };
  const all = Object.values(diff);
  all.forEach((d) => (n[d.kind] += 1));
  if (all.length > 0 && n.unchecked === all.length) {
    return "No shop answered. These are the last prices we have.";
  }
  const bits: string[] = [];
  if (n.up) bits.push(`${n.up} went up`);
  if (n.down) bits.push(`${n.down} went down`);
  if (n.oos) bits.push(`${n.oos} out of stock`);
  if (n.back) bits.push(`${n.back} back in stock`);
  if (n.unchecked) bits.push(`${n.unchecked} couldn't be checked`);
  if (bits.length === 0) return "Nothing changed. All in stock.";
  if (n.same) bits.push(`${n.same} unchanged`);
  const s = bits.join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}

/**
 * When the next check is allowed, on this device's clock, from the server's
 * last_checked_at. 0 when there is nothing to wait for. A stamp from the
 * future means the two clocks disagree, so it can't be trusted: allow the
 * press and let the server's 429 (which carries its own countdown) decide.
 */
export function cooldownUntil(lastCheckedAt: string | null, nowMs: number): number {
  const t = timeOf(lastCheckedAt);
  if (t === null) return 0;
  const elapsed = nowMs - t;
  if (elapsed < -5_000 || elapsed >= COOLDOWN_MS) return 0;
  return Math.min(t, nowMs) + COOLDOWN_MS;
}

/** "1:32", or "2h 05m" once a daily limit makes it long. */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${pad(Math.floor((s % 3600) / 60))}m`;
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

const pad = (n: number) => String(n).padStart(2, "0");

// ── formatting ──────────────────────────────────────────────────────────────

export function formatRs(n: number | null): string {
  return n === null ? "No price" : "Rs " + Math.round(n).toLocaleString("en-US");
}

/** "Rs 6.6 lakh", "Rs 1.2 crore"; small sums in full. */
export function formatLakh(n: number): string {
  if (n >= 9_995_000) return `Rs ${(n / 1e7).toFixed(1)} crore`;
  if (n >= 100_000) return `Rs ${(n / 1e5).toFixed(1)} lakh`;
  return formatRs(n);
}

export function formatPct(d: number): string {
  return `${Math.abs(d).toFixed(1)}%`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Epoch ms. Server stamps without a zone are UTC; a bare date is that calendar day. */
export function timeOf(iso: string | null | undefined): number | null {
  const d = parseStamp(iso);
  return d ? d.getTime() : null;
}

function parseStamp(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  let s = iso.trim().replace(" ", "T");
  // A bare date has no time to shift: keep it on that day in every timezone.
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += "T00:00:00";
  else if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) s += "Z";
  // Python writes microseconds; Date.parse is only required to take three digits.
  const d = new Date(s.replace(/(\.\d{3})\d+/, "$1"));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "2 Dec", with the year once it isn't this one. Viewer's timezone. */
export function formatDay(iso: string | null | undefined, now: Date = new Date()): string {
  const d = parseStamp(iso);
  if (!d) return "";
  const day = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? day : `${day} ${d.getFullYear()}`;
}

/** "2 Dec, 9:14 pm" */
export function formatDayTime(iso: string | null | undefined, now: Date = new Date()): string {
  const d = parseStamp(iso);
  if (!d) return "";
  const h = d.getHours();
  return `${formatDay(iso, now)}, ${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? "am" : "pm"}`;
}

/** A price's date: where it came from, and when. Live checks carry a time. */
export function formatWhen(
  c: Pick<CurrentPrice, "as_of" | "from"> | null,
  now: Date = new Date(),
): { label: "Live" | "Site"; date: string } | null {
  if (!c?.as_of) return null;
  const date = c.from === "check" ? formatDayTime(c.as_of, now) : formatDay(c.as_of, now);
  return date ? { label: c.from === "check" ? "Live" : "Site", date } : null;
}

/** The header line under a build: "Last checked live, 2 Dec, 9:14 pm". */
export function formatLastChecked(build: Pick<Build, "items">, now: Date = new Date()): string {
  const { at, from } = lastChecked(build);
  if (!at) return "Not checked yet";
  return from === "check"
    ? `Last checked live, ${formatDayTime(at, now)}`
    : `Last checked by the site, ${formatDay(at, now)}`;
}
