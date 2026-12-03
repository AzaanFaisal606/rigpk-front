"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import PartDetailModal from "@/components/PartDetailModal";
import SaveMark from "@/components/SaveMark";
import StaleChip from "@/components/ui/StaleChip";
import { CATEGORIES, SOURCE_SHORT } from "@/lib/constants";
import { usePartPopup } from "@/lib/hooks/usePartPopup";
import type { BookmarkedPart } from "@/lib/me-api";
import { partPath } from "@/lib/part-slug";
import { isSafeHref } from "@/lib/safe-url";
import { formatDay, formatRs } from "@/lib/saved-build";
import { Stamp, Thumb } from "./bits";

gsap.registerPlugin(useGSAP);

const CHIP_LABEL: Record<string, string> = {
  gpu: "GPU", cpu: "CPU", motherboard: "Mobo", ram: "RAM", ssd: "SSD", hdd: "HDD",
  case: "Case", cooling: "Cooling", psu: "PSU", monitor: "Monitor",
};
const ORDER: readonly string[] = CATEGORIES;
const chipLabel = (cat: string) => CHIP_LABEL[cat] ?? cat.toUpperCase();

/** How many rows per page take part in the entrance; the rest are just there. */
const STAGGERED = 9;

function LedgerRow({ part }: { part: BookmarkedPart }) {
  const { open, close, openPopup } = usePartPopup(part);
  const path = partPath(part);
  const retailer = isSafeHref(part.url) ? part.url : undefined;
  const gone = !part.is_active || part.price_pkr === null;
  const seen = formatDay(part.last_seen_at);

  // Same rules as PartRow: a plain click opens the popup in place, every
  // new-tab gesture goes to the retailer.
  function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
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
    <li className={`acc-line${gone ? " acc-line--gone" : ""}`}>
      <Thumb src={part.thumbnail_url} category={part.category} />
      <div className="acc-line-tx">
        <a
          className="acc-line-nm"
          href={path}
          aria-haspopup="dialog"
          onClick={onClick}
          onContextMenu={pointRetailer}
          onMouseDown={(e) => { if (e.button === 1) pointRetailer(e); }}
          onMouseLeave={pointOurs}
          onBlur={pointOurs}
        >
          <span>{part.name}</span>
        </a>
        <span className="acc-line-src">
          {SOURCE_SHORT[part.source] ?? part.source}
          <StaleChip stale={!gone && part.stale} />
          {seen && <span className="acc-date">{seen}</span>}
        </span>
      </div>
      {gone ? (
        <span className="acc-line-ov">
          {part.price_pkr !== null && <span className="acc-line-was">{formatRs(part.price_pkr)}</span>}
          <Stamp tone="oos" sub="out of stock">Khatam</Stamp>
        </span>
      ) : (
        <span className="acc-htag">{formatRs(part.price_pkr)}</span>
      )}
      <SaveMark part={part} outOfStock={gone} className="acc-mark" />
      {open && <PartDetailModal part={gone ? { ...part, price_pkr: null } : part} onClose={close} />}
    </li>
  );
}

export default function Ledger({ parts, savedIds }: { parts: BookmarkedPart[]; savedIds: ReadonlySet<number> }) {
  const root = useRef<HTMLDivElement>(null);
  const [chip, setChip] = useState("all");

  const counts = new Map<string, number>();
  for (const p of parts) counts.set(p.category, (counts.get(p.category) ?? 0) + (savedIds.has(p.id) ? 1 : 0));
  const rank = (c: string) => (ORDER.includes(c) ? ORDER.indexOf(c) : ORDER.length);
  const cats = [...counts.keys()].sort((a, b) => rank(a) - rank(b));
  const active = chip === "all" || counts.has(chip) ? chip : "all";
  const list = active === "all" ? parts : parts.filter((p) => p.category === active);
  const half = Math.ceil(list.length / 2);

  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const rows = gsap.utils.toArray<HTMLElement>(".acc-pg")
        .flatMap((pg) => [...pg.children].slice(0, STAGGERED));
      if (rows.length) {
        gsap.from(rows, { opacity: 0, x: -10, duration: 0.22, stagger: 0.018, ease: "power2.out", clearProps: "all" });
      }
    });
  }, { scope: root, dependencies: [active], revertOnUpdate: true });

  if (parts.length === 0) {
    return (
      <div ref={root} className="acc-empty">
        <p className="acc-empty-h">Khata khaali hai.</p>
        <p>Tap the bookmark on any part and it lands here with its latest price.</p>
        <Link href="/market" prefetch={false} className="acc-btn"><span>Browse parts</span></Link>
      </div>
    );
  }

  const chips: [string, string, number][] = [
    ["all", "All", parts.filter((p) => savedIds.has(p.id)).length],
    ...cats.map((c): [string, string, number] => [c, chipLabel(c), counts.get(c) ?? 0]),
  ];

  return (
    <div ref={root}>
      <div className="acc-chips" role="group" aria-label="Filter by category">
        {chips.map(([key, label, n]) => (
          <button
            key={key}
            type="button"
            className="acc-btn acc-chip"
            aria-pressed={key === active}
            onClick={() => setChip(key)}
          >
            <span>{label} <span className="mono">{n}</span></span>
          </button>
        ))}
      </div>
      <div className="acc-book">
        <ul className="acc-pg">{list.slice(0, half).map((p) => <LedgerRow key={p.id} part={p} />)}</ul>
        <ul className="acc-pg">{list.slice(half).map((p) => <LedgerRow key={p.id} part={p} />)}</ul>
      </div>
    </div>
  );
}
