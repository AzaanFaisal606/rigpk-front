"use client";

import { useEffect, useRef, useState } from "react";
import { Cpu, MemoryStick, MonitorPlay, TrendingUp, TrendingDown, Minus, ChevronsLeft } from "lucide-react";
import type { TrendGroup, TrendCategory } from "@/lib/trends-api";
import TrendSparkline from "@/components/TrendSparkline";

const CAT_ICON: Record<TrendCategory, React.ElementType> = {
  gpu: MonitorPlay,
  cpu: Cpu,
  ram: MemoryStick,
};

function fmt(p: number): string {
  return "Rs " + p.toLocaleString("en-PK");
}

// "DDR5-6000-32GB" -> "DDR5 6000 · 32GB" for nicer display
function displayName(key: string, category: TrendCategory): string {
  if (category !== "ram") return key;
  const [ddr, speed, cap] = key.split("-");
  return `${ddr} ${speed} · ${cap}`;
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Change over the chart's window, from the line (the index), not the
 *  median: the index only moves when the same listings reprice, so a new
 *  premium SKU can't fake a rise. Same threshold as the homepage card. */
function windowChange(group: TrendGroup): { pct: number; dir: "up" | "down" | "flat"; since: string } | null {
  const s = group.series;
  if (s.length < 2 || !s[0].center_price) return null;
  const pct = ((s[s.length - 1].center_price - s[0].center_price) / s[0].center_price) * 100;
  const dir = pct > 0.05 ? "up" : pct < -0.05 ? "down" : "flat";
  return { pct, dir, since: shortDate(s[0].scrape_date) };
}

const CHANGE_ICON = { up: TrendingUp, down: TrendingDown, flat: Minus } as const;

export default function TrendRow({
  group,
  category,
}: {
  group: TrendGroup;
  category: TrendCategory;
}) {
  const Icon = CAT_ICON[category];
  const change = windowChange(group);
  const ChangeIcon = change ? CHANGE_ICON[change.dir] : Minus;

  // True while part of the row is hidden off the right edge (phones, narrow
  // tablets). Drives the swipe hint; false on the server and wherever the
  // whole row fits, so desktop never shows it.
  const scrollRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, []);

  // Sizing and hover live in CSS (.trend-*) rather than an isMobile hook or
  // hover state — the row must render identically on the server, and every
  // column stays mounted at all widths now that the row scrolls horizontally.
  return (
    <div className="trend-row">
      {/* Each row is its own scrollport, so rows scroll independently. */}
      <div ref={scrollRef} className="trend-row-scroll">
        <div className="trend-row-track">
          {/* Thumbnail — scrolls with the row. */}
          <div className="trend-row-pin">
            <div className="trend-thumb flex items-center justify-center overflow-hidden">
              {group.thumbnail_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={group.thumbnail_url}
                  alt={group.group_key}
                  className="object-contain trend-thumb-img"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Icon size={20} className="trend-thumb-icon" />
              )}
            </div>
          </div>

          {/* Name + listings */}
          <div className="trend-name">
            <p className="font-bold truncate trend-row-name">
              {displayName(group.group_key, category)}
            </p>
            <span className="mono trend-listings inline-block mt-1 px-1.5 py-px">
              {group.sample_count} LISTINGS
            </span>
          </div>

          {/* Direction over the chart's window. Down is good news for a buyer.
              The badge is the column's only in-flow child, so the row's
              center line runs through it, the price stack and the chart;
              the SINCE label hangs above it (globals.css). */}
          <div className="trend-change-col">
            <div className="trend-col-label mono">
              {change ? `SINCE ${change.since.toUpperCase()}` : "CHANGE"}
            </div>
            <span
              className={`mono trend-change trend-change--${change?.dir ?? "flat"}`}
              aria-label={change
                ? `${change.dir === "flat" ? "flat" : change.dir} ${Math.abs(change.pct).toFixed(1)}% since ${change.since}`
                : "not enough data"}
            >
              <span className="skew-label trend-change-inner">
                <ChangeIcon size={13} strokeWidth={2.5} aria-hidden />
                {change ? `${Math.abs(change.pct).toFixed(1)}%` : "—"}
              </span>
            </span>
          </div>

          {/* Median and cheapest listing of the latest scrape, stacked.
              Without a stored median (old rows) the latest index point
              stands in. The high end of the range is mostly premium
              variants and bundles, so it isn't shown. */}
          <div className="trend-prices text-right">
            <div className="trend-col-label mono">MEDIAN PRICE</div>
            <div className="mono trend-avg-value">
              {fmt(group.median_price ?? group.latest_price)}
            </div>
            <div className="trend-col-label trend-low-label mono">LOWEST</div>
            <div className="mono trend-low-value">{fmt(group.low_price ?? group.min_price)}</div>
          </div>

          {/* Chart */}
          <div className="flex-shrink-0">
            <TrendSparkline series={group.series} />
          </div>
        </div>
      </div>
      {/* Swipe hint: an edge fade with a chevron that nudges left a few
          times, shown only while the chart is still off screen. */}
      <div className={`trend-swipe-hint${more ? " is-on" : ""}`} aria-hidden>
        <ChevronsLeft size={16} strokeWidth={2.5} className="trend-swipe-chevron" />
      </div>
    </div>
  );
}
