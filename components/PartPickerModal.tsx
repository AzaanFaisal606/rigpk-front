"use client";

import { useState, useEffect, useCallback, useMemo, useRef, useId, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion, useIsPresent } from "framer-motion";
import { getParts, getFilterOptions } from "@/lib/api";
import type { Part, FilterOptions, PartsParams } from "@/lib/api";
import type { SlotKey } from "@/lib/types";
import { SLOT_LABELS, SLOT_CATEGORY } from "@/lib/slots";
import { DEFAULT_SORT, SOURCES } from "@/lib/constants";
import StaleChip from "@/components/ui/StaleChip";
import { ComicDropdown } from "@/components/ui/ComicDropdown";
import ModalBackdrop from "@/components/ui/ModalBackdrop";
import { PriceRangeFilter } from "@/components/ui/PriceRangeFilter";
import { specDropdowns } from "@/lib/filter-options";
import { modelBySlug, modelDropdownOptions } from "@/lib/models";
import { addPage, emptyStream, mergeStreams, PICKER_PAGE, type PickerStream } from "@/lib/picker-pages";
import { initialFilters, splitFilters, type PickerState } from "@/lib/picker-state";

const SORT_OPTIONS = [
  { value: "price_asc", label: "Price: Low → High" },
  { value: "price_desc", label: "Price: High → Low" },
];

const SOURCE_OPTIONS = SOURCES.map(s => ({ value: s.key, label: s.label }));

/** "150,000" -> 150000; empty or no digits -> no bound. */
function toPrice(v: string): number | undefined {
  const digits = v.replace(/\D/g, "");
  return digits ? Number(digits) : undefined;
}

const MotionBackdrop = motion.create(ModalBackdrop);

interface Props {
  slot: SlotKey;
  currentPart: Part | null;
  /** Spec filters from the rest of the build (socket, DDR). Pre-set and clearable. */
  platformFilters: Record<string, string>;
  /** What this slot's picker had set when it last closed. */
  saved?: PickerState;
  /** Called on every filter change, so the page can hand it back on the next open. */
  onStateChange: (slot: SlotKey, state: PickerState) => void;
  onSelect: (part: Part) => void;
  onClose: () => void;
}

export default function PartPickerModal({ slot, currentPart, platformFilters, saved, onStateChange, onSelect, onClose }: Props) {
  const category = SLOT_CATEGORY[slot];
  const hasModels = category === "gpu" || category === "cpu";
  function offersModel(slug: string, socket?: string): boolean {
    return hasModels && modelDropdownOptions(category, socket).some(o => o.value === slug);
  }
  const isPresent = useIsPresent();
  const [streams, setStreams] = useState<PickerStream[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  // The next page, loaded as the list nears its end.
  const [more, setMore] = useState<"idle" | "loading" | "failed">("idle");
  // The modal mounts fresh for every slot it opens on and picks up where this slot's
  // picker left off (lib/picker-state.ts). The build's platform is applied
  // on top unless the user cleared that exact value last time.
  const [search, setSearch] = useState(saved?.search ?? "");
  const [sort, setSort] = useState<"price_asc" | "price_desc">(saved?.sort ?? DEFAULT_SORT);
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({});
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>(
    () => initialFilters(saved, platformFilters)
  );
  const [modelSlug, setModelSlug] = useState(() => {
    // The build's socket may have changed since: a model it no longer offers
    // would match nothing and couldn't be seen in its own dropdown.
    const slug = saved?.modelSlug ?? "";
    return offersModel(slug, initialFilters(saved, platformFilters).socket) ? slug : "";
  });
  const [minPrice, setMinPrice] = useState(saved?.minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(saved?.maxPrice ?? "");
  const [source, setSource] = useState(saved?.source ?? "");

  const dialogRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  // Capture the element that opened the modal *during the initial render*,
  // before the search input's `autoFocus` steals focus in the commit phase —
  // an effect would run after that and capture the search input instead.
  const previousFocusRef = useRef<HTMLElement | null>(
    typeof document !== "undefined" ? (document.activeElement as HTMLElement) : null
  );

  // Restore focus to whatever opened the modal — a keyboard user should not
  // be dropped back at the top of the page.
  useEffect(() => {
    return () => {
      // Another slot's picker may already be open over this one's exit.
      if (document.activeElement?.closest('[role="dialog"]')) return;
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, []);

  function getFocusable(): HTMLElement[] {
    if (!dialogRef.current) return [];
    return Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(el => el.offsetParent !== null);
  }

  // Focus trap: Tab/Shift+Tab wrap within the dialog instead of escaping to
  // the page behind the backdrop.
  function handleDialogKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab") return;
    const focusable = getFocusable();
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const activeInDialog = dialogRef.current?.contains(document.activeElement);
    if (e.shiftKey) {
      if (document.activeElement === first || !activeInDialog) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last || !activeInDialog) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  // Load filter options once on open
  useEffect(() => {
    getFilterOptions(category).then(setFilterOptions);
  }, [category]);

  // Debounced search value sent to API
  // Starts at the restored query so reopening doesn't fetch twice.
  const [debouncedSearch, setDebouncedSearch] = useState(saved?.search ?? "");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Hand every change back to the page, so closing the picker keeps it.
  // The platform is read from a ref: it can't change while the picker is
  // open, and it mustn't re-run this on each parent render.
  const platformRef = useRef(platformFilters);
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => { onStateChangeRef.current = onStateChange; }, [onStateChange]);
  useEffect(() => {
    onStateChangeRef.current(slot, {
      search, sort, modelSlug, minPrice, maxPrice, source,
      ...splitFilters(activeFilters, platformRef.current),
    });
  }, [slot, search, sort, modelSlug, minPrice, maxPrice, source, activeFilters]);

  // Load parts whenever filters/sort/search change. Guarded against the fetch
  // race (H9): typing fast can fire several requests whose responses land out
  // of order, so an earlier-fired-but-later-resolving request must never
  // overwrite the list with stale results. Aborting the in-flight request
  // when a new one starts — and re-checking `aborted` after the await, since
  // abort() doesn't synchronously stop the code below it — closes the window
  // a debounce alone only narrows.
  const abortRef = useRef<AbortController | null>(null);

  /** The next page of every stream that has one, or null if any request failed. */
  const fetchPages = useCallback(async (from: PickerStream[], signal: AbortSignal) => {
    const vram = modelBySlug(category, modelSlug)?.vram;
    const base: PartsParams = {
      category,
      sort,
      limit: PICKER_PAGE,
      q: debouncedSearch || undefined,
      include_specs: true,
      source: source || undefined,
      min_price: toPrice(minPrice),
      max_price: toPrice(maxPrice),
      // The cooler slot wants CPU coolers; case fans share the category.
      exclude_type: category === "cooling" && !activeFilters.type ? "Fan/Accessory" : undefined,
      signal,
      ...activeFilters,
      // A VRAM-variant model ("RTX 4060 Ti 16GB") is its model plus a VRAM.
      ...(vram && { vram }),
    };
    const next = await Promise.all(from.map(async (s) => {
      if (s.done) return s;
      const res = await getParts({ ...base, model: s.model, offset: s.offset || undefined });
      return res.ok ? addPage(s, res.items, res.total) : null;
    }));
    return next.every(s => s !== null) ? next : null;
  }, [category, sort, activeFilters, debouncedSearch, modelSlug, source, minPrice, maxPrice]);

  const loadParts = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setMore("idle");
    // /api/parts takes one model value, and a K/KF pair is two, so a model's
    // listings are one stream per value, merged for display.
    const models: (string | undefined)[] = modelBySlug(category, modelSlug)?.models ?? [undefined];
    const next = await fetchPages(models.map(emptyStream), controller.signal);
    if (controller.signal.aborted) return; // superseded by a newer request
    setStreams(next ?? []);
    setStatus(next ? "ready" : "failed");
  }, [category, modelSlug, fetchPages]);

  const parts = useMemo(() => mergeStreams(streams, sort), [streams, sort]);
  const total = streams.reduce((n, s) => n + s.total, 0);
  const hasMore = status === "ready" && streams.some(s => !s.done);

  const loadMore = useCallback(async () => {
    const controller = abortRef.current;
    if (!controller || controller.signal.aborted) return;
    setMore("loading");
    const next = await fetchPages(streams, controller.signal);
    if (controller.signal.aborted) return; // the filters changed: not this list's page
    if (next) setStreams(next);
    setMore(next ? "idle" : "failed");
  }, [streams, fetchPages]);

  // Load the next page a little before the list runs out. Re-observed after
  // every page: an observer reports once on observe(), so a page too short to
  // push the sentinel away still leads to the next one. A failed page waits
  // for its Retry button.
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!hasMore || more !== "idle" || !sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        void loadMore();
      },
      { root: listRef.current, rootMargin: "0px 0px 500px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, more, loadMore]);

  useEffect(() => {
    // `loadParts` sets its loading state before its first `await`, which
    // would otherwise run synchronously inside this effect's body
    // (react-hooks/set-state-in-effect). Deferring the call to a microtask
    // keeps it out of the effect's own call stack without any visible delay.
    queueMicrotask(loadParts);
    return () => abortRef.current?.abort();
  }, [loadParts]);

  // Close on Escape
  useEffect(() => {
    // A dropdown open inside the picker handles its own Escape first.
    function onKey(e: KeyboardEvent) { if (e.key === "Escape" && !e.defaultPrevented) onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function setFilter(key: string, value: string) {
    // A model on another socket, or sold as another VRAM size, would leave
    // the list empty (or ignore the new choice).
    if (key === "socket" && !offersModel(modelSlug, value)) setModelSlug("");
    if (key === "vram" && value && modelBySlug(category, modelSlug)?.vram) setModelSlug("");
    setActiveFilters((prev) => {
      const next = { ...prev };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  }

  function pickModel(slug: string) {
    if (modelBySlug(category, slug)?.vram) setFilter("vram", "");
    setModelSlug(slug);
  }

  function clearPlatform() {
    setActiveFilters((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(platformFilters)) delete next[key];
      return next;
    });
  }

  // The raw `model` spec is replaced by the curated model list (the same one
  // as the "Shop by model" pulldown), so it isn't offered twice.
  const dropdowns = specDropdowns(filterOptions, hasModels ? ["model"] : []);
  const modelOptions = hasModels ? modelDropdownOptions(category, activeFilters.socket) : [];
  // Platform filters still in force, for the note under the filter row.
  const matched = Object.entries(platformFilters)
    .filter(([key, value]) => activeFilters[key] === value)
    .map(([, value]) => value);

  return (
    <MotionBackdrop
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClose={onClose}
      // Closing: the fading sheet must not swallow a click on the next slot.
      className={isPresent ? "picker-backdrop" : "picker-backdrop picker-backdrop--leaving"}
    >
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        onKeyDown={handleDialogKeyDown}
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97 }}
        transition={{ duration: 0.15 }}
        // Max height and shadow size change on phones (.picker-dialog in
        // globals.css) so they can take more of the screen.
        className="picker-dialog"
      >
        {/* Header */}
        <div className="picker-pad picker-header">
          <span
            id={headingId}
            className="mono picker-title"
          >
            Select — {SLOT_LABELS[slot]}
          </span>
          <button
            onClick={onClose}
            aria-label="Close"
            className="comic-btn picker-close"
          >
            ✕
          </button>
        </div>

        {/* Search */}
        <div className="picker-pad picker-search">
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${SLOT_LABELS[slot]}s...`}
            aria-label={`Search ${SLOT_LABELS[slot]}s`}
            className="comic-input picker-search-input"
          />
        </div>

        {/* Filters: the market bar's set as dropdowns. They wrap onto more
            rows on desktop and become one sideways-scrolling row on phones
            (.picker-filter-* in globals.css). The panels portal out, so the
            scroller can't clip them. */}
        <div className="picker-pad picker-filters">
          <div className="picker-filter-scroll">
          <div className="picker-filter-row">
            {hasModels && (
              <ComicDropdown
                label="Model"
                active={modelSlug}
                options={modelOptions}
                onSelect={pickModel}
                onClear={() => setModelSlug("")}
              />
            )}
            {dropdowns.map(({ key, label, options }) => (
              <ComicDropdown
                key={key}
                label={label}
                active={activeFilters[key] ?? ""}
                options={options}
                onSelect={(v) => setFilter(key, v)}
                onClear={() => setFilter(key, "")}
              />
            ))}
            <PriceRangeFilter
              minPrice={minPrice}
              maxPrice={maxPrice}
              onMin={setMinPrice}
              onMax={setMaxPrice}
              onClear={() => { setMinPrice(""); setMaxPrice(""); }}
            />
            <ComicDropdown
              label="Retailer"
              active={source}
              options={SOURCE_OPTIONS}
              onSelect={setSource}
              onClear={() => setSource("")}
            />
          </div>
          </div>
          {matched.length > 0 && (
            <div className="picker-matched">
              <span className="mono picker-matched-note">
                {`// Matched to your build: ${matched.join(" · ")}`}
              </span>
              <button
                type="button"
                onClick={clearPlatform}
                className="picker-show-all"
              >
                Show all
              </button>
            </div>
          )}
        </div>

        {/* Part list */}
        <div ref={listRef} className="picker-list">
          {status === "loading" ? (
            <div className="mono picker-list-msg">
              Loading…
            </div>
          ) : status === "failed" ? (
            <div className="picker-list-msg" role="alert">
              <p className="mono">{"// SEARCH FAILED"}</p>
              <p className="picker-fail-text">The server couldn&rsquo;t be reached. This doesn&rsquo;t mean there are no parts.</p>
              <button type="button" className="status-btn status-btn--primary" onClick={loadParts}>
                <span className="skew-label">Retry</span>
              </button>
            </div>
          ) : parts.length === 0 && !hasMore ? (
            <div className="mono picker-list-msg">
              No parts found
            </div>
          ) : (
            parts.map((part) => {
              const isCurrent = currentPart?.id === part.id;
              return (
                <div
                  key={part.id}
                  className={`picker-row${isCurrent ? " picker-row--current" : ""}`}
                  // The whole row picks; its button is the keyboard's way in
                  // and reaches this by bubbling.
                  onClick={() => onSelect(part)}
                >
                  {/* Thumbnail */}
                  <div className="picker-thumb">
                    {part.thumbnail_url ? (
                      <img
                        src={part.thumbnail_url}
                        alt={part.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="picker-thumb-img"
                      />
                    ) : (
                      <span className="picker-thumb-none">IMG</span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="picker-info">
                    {/* One line on desktop, two on phones (globals.css). */}
                    <p className="picker-name">
                      {part.name}
                    </p>
                    <p className="picker-specs">
                      <StaleChip stale={part.stale} />
                      {Object.values(part.specs ?? {}).filter(Boolean).slice(0, 3).join(" · ")}
                    </p>
                  </div>

                  {/* Price and Select: side by side on desktop, stacked on phones. */}
                  <div className="picker-row-end">
                  <div className="picker-price-wrap">
                    <p className="picker-price">
                      {part.price_pkr != null ? "Rs\u00a0" + part.price_pkr.toLocaleString("en-PK") : "—"}
                    </p>
                    <p className="picker-source">{part.source}</p>
                  </div>

                  {/* Select button */}
                  <button
                    type="button"
                    className={`picker-select${isCurrent ? " picker-select--current" : ""}`}
                  >
                    {isCurrent ? "Selected ✓" : "Select"}
                  </button>
                  </div>
                </div>
              );
            })
          )}
          {hasMore && (
            <div ref={sentinelRef} className="picker-more" role="status">
              {more === "failed" ? (
                <button type="button" className="status-btn status-btn--secondary" onClick={loadMore}>
                  <span className="skew-label">Couldn&rsquo;t load more. Retry</span>
                </button>
              ) : <span className="mono">Loading more…</span>}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="picker-pad picker-footer">
          <span className="mono picker-count">
            {status === "ready" && `${total} ${SLOT_LABELS[slot]}s found`}
          </span>
          <ComicDropdown
            label="Sort"
            active={sort === DEFAULT_SORT ? "" : sort}
            options={SORT_OPTIONS}
            onSelect={(v) => setSort(v as "price_asc" | "price_desc")}
            onClear={() => setSort(DEFAULT_SORT)}
          />
        </div>
      </motion.div>
    </MotionBackdrop>
  );
}
