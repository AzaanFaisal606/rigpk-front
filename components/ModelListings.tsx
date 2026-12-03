"use client";

import { useState } from "react";
import PartRow from "@/components/PartRow";
import { ComicDropdown } from "@/components/ui/ComicDropdown";
import type { Part } from "@/lib/api";
import { searchListings } from "@/lib/models";

const SORTS = [
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

interface Props {
  /** partsForModel output: priced, cheapest first. */
  parts: Part[];
  /** "RTX 4060", for the list header. */
  label: string;
  /** "RTX 40 Series", pointed at when nothing is in stock. */
  seriesLabel: string;
}

/**
 * The model's listings with a local search and price sort. Plain state, no URL:
 * the page is static, and a query string would only duplicate it.
 */
export default function ModelListings({ parts, label, seriesLabel }: Props) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("price_asc");
  const found = searchListings(parts, q);
  const shown = sort === "price_desc" ? [...found].reverse() : found;

  return (
    <>
      {parts.length > 0 && (
        <div className="model-tools">
          <div className="filter-search-field model-search">
            <input
              type="search"
              aria-label={`Search ${label} listings`}
              className="filter-search-input"
              placeholder="Search..."
              value={q}
              onChange={e => setQ(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="search"
            />
            {q && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQ("")}
                className="filter-search-clear"
              >
                ✕
              </button>
            )}
          </div>
          <ComicDropdown label="Sort by price" active={sort} options={SORTS} onSelect={setSort} />
        </div>
      )}

      {/* Same list card as the market pages. */}
      <div className="model-list">
        <div className="model-list-bar">
          <span className="model-list-title">
            {label} — Listings
          </span>
          <span aria-live="polite" className="model-list-count">
            {shown.length} LISTING{shown.length === 1 ? "" : "S"}
          </span>
        </div>

        {parts.length === 0 ? (
          <div className="model-list-empty">
            <p className="model-list-empty-title">{"// OUT OF STOCK"}</p>
            <p className="model-list-empty-text">
              None of the stores we track list it right now. Try another {seriesLabel} model from Shop by model above.
            </p>
          </div>
        ) : shown.length === 0 ? (
          <div className="model-list-empty">
            <p className="model-list-empty-title">{"// NO LISTINGS FOUND"}</p>
            <p className="model-list-empty-text">
              Try a different search
            </p>
          </div>
        ) : (
          shown.map(part => <PartRow key={part.id} part={part} />)
        )}
      </div>
    </>
  );
}
