"use client";

import { Cpu, HardDrive, MemoryStick, MonitorPlay, Zap, Box, CircuitBoard, Wind, Database, Monitor } from "lucide-react";
import type { Part } from "@/lib/api";
import { SOURCE_SHORT } from "@/lib/constants";
import { partPath } from "@/lib/part-slug";
import { isSafeHref } from "@/lib/safe-url";
import { usePartPopup } from "@/lib/hooks/usePartPopup";
import PartDetailModal from "./PartDetailModal";
import SaveMark from "./SaveMark";
import StaleChip from "./ui/StaleChip";

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  gpu:         MonitorPlay,
  cpu:         Cpu,
  ram:         MemoryStick,
  ssd:         Database,
  hdd:         HardDrive,
  psu:         Zap,
  case:        Box,
  motherboard: CircuitBoard,
  cooling:     Wind,
  monitor:     Monitor,
};

function formatPrice(p: number | null): string {
  if (p === null) return "Out of stock";
  return "Rs\u00a0" + p.toLocaleString("en-PK");
}

export default function PartRow({ part }: { part: Part }) {
  const Icon = CATEGORY_ICONS[part.category] ?? Cpu;
  // In the HTML the row links to our own part page (/part/<id>-<slug>), so
  // crawlers follow it into an indexable page. A plain <a>, never next/link:
  // a list of 50 Links would prefetch every visible row, each one a server
  // render + backend call.
  //
  // People, though, open rows in new tabs to collect the listings they mean
  // to order, so every "new tab" gesture goes to the retailer: ctrl/cmd/
  // shift-click, middle-click, and right-click (or long-press) → "Open link
  // in new tab". The href is swapped to the retailer just before the browser
  // reads it, and swapped back when the pointer leaves. Scraped urls are
  // third-party content, so they pass isSafeHref first.
  const path = partPath(part);
  const retailer = isSafeHref(part.url) ? part.url : undefined;
  const { open, close, openPopup } = usePartPopup(part);

  // A plain click opens the popup and puts the part URL in the address bar
  // without a navigation: the list underneath is untouched.
  function handleClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.altKey) return;
    e.preventDefault();
    if (e.metaKey || e.ctrlKey || e.shiftKey) {
      if (retailer) window.open(retailer, "_blank", "noopener,noreferrer");
      return;
    }
    openPopup();
  }

  function pointRetailer(e: React.SyntheticEvent<HTMLAnchorElement>) {
    if (!retailer) return;
    e.currentTarget.href = retailer;
    e.currentTarget.rel = "noopener noreferrer";
  }
  function pointOurs(e: React.SyntheticEvent<HTMLAnchorElement>) {
    e.currentTarget.setAttribute("href", path);
    e.currentTarget.removeAttribute("rel");
  }

  return (
    <>
    <a
      onClick={handleClick}
      // Right-click / long-press: the context menu reads the href after this fires.
      onContextMenu={pointRetailer}
      // Middle-click: browsers open the href on release, after mousedown.
      onMouseDown={e => { if (e.button === 1) pointRetailer(e); }}
      onMouseLeave={pointOurs}
      onBlur={pointOurs}
      aria-haspopup="dialog"
      href={path}
      className="px-4 py-3 no-underline part-row"
    >
      {/* Thumbnail */}
      <div className="flex-shrink-0 flex items-center justify-center overflow-hidden part-row-thumb">
        {part.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={part.thumbnail_url}
            alt={part.name}
            className="object-contain"
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <Icon className="part-row-icon" />
        )}
      </div>

      {/* Name */}
      <p className="font-medium part-row-name">
        {part.name}
      </p>

      {/* Badges */}
      <div className="flex items-center gap-2 min-w-0 part-row-meta">
        <span className="mono px-1.5 py-px part-row-badge part-row-badge--cat">
          {part.category.toUpperCase()}
        </span>
        {part.condition && (
          <span className="mono px-1.5 py-px part-row-badge part-row-badge--cond">
            {part.condition.toUpperCase()}
          </span>
        )}
        <StaleChip stale={part.stale} />
        <span className="mono truncate part-row-source">
          {SOURCE_SHORT[part.source] ?? part.source}
        </span>
      </div>

      {/* Price */}
      <div className="flex-shrink-0 text-right part-row-price-wrap">
        <span className={`mono part-row-price${part.price_pkr ? "" : " part-row-price--oos"}`}>
          {formatPrice(part.price_pkr)}
        </span>
      </div>
    </a>
    {/* After the link, never inside it; CSS pulls it up over the row. */}
    <SaveMark part={part} className="mark-btn--row" />
    {/* Sibling, not child: React events from the portal would otherwise
        bubble to the row's onClick and swallow clicks on the Buy link. */}
    {open && <PartDetailModal part={part} onClose={close} />}
    </>
  );
}
