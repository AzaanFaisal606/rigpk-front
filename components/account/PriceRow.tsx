import { Check, CircleSlash } from "lucide-react";
import StaleChip from "@/components/ui/StaleChip";
import { SOURCE_SHORT } from "@/lib/constants";
import type { CurrentPrice, SavedBuildItemWithCurrent } from "@/lib/me-api";
import { isSafeHref } from "@/lib/safe-url";
import {
  formatRs, formatWhen, isOos, isUnchecked, itemDelta, itemTotal, type SlotDiff,
} from "@/lib/saved-build";
import { SLOT_LABELS } from "@/lib/slots";
import { Delta, Stamp } from "./bits";

function When({ current }: { current: CurrentPrice | null }) {
  const when = formatWhen(current);
  if (!when) return <span className="bm-when-none">No date</span>;
  return <><b className={`bm-when-src bm-when-src--${when.label.toLowerCase()}`}>{when.label}</b> {when.date}</>;
}

/** The price cell while stamps are up: what it was, struck, under what it is. */
export function StampedPrice({ diff }: { diff: SlotDiff }) {
  const { kind, before, after } = diff;
  const struck = kind === "up" || kind === "down" || kind === "oos" || (kind === "back" && before !== after);
  return (
    <span className="bm-ov">
      <span className={`bm-old bm-dim bm-hit${struck ? " bm-old--struck" : ""}`}>
        {formatRs(before)}
        {struck && <i className="bm-strike" aria-hidden="true" />}
      </span>
      {(kind === "up" || kind === "down") && <Stamp tone={kind}>{formatRs(after)}</Stamp>}
      {kind === "oos" && <Stamp tone="oos">Out of stock</Stamp>}
      {kind === "back" && <Stamp tone="back" sub="back in stock">{formatRs(after)}</Stamp>}
    </span>
  );
}

function Note({ kind }: { kind: "same" | "unchecked" }) {
  return kind === "same" ? (
    <span className="bm-note">
      <Check size={14} strokeWidth={3} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />No change
    </span>
  ) : (
    <span className="bm-note">
      <CircleSlash size={13} strokeWidth={2.4} aria-hidden="true" />Couldn&apos;t check
    </span>
  );
}

/**
 * One part. With a `diff` it shows the check's outcome (old price, stamp);
 * without one it is the plain current price.
 */
export default function PriceRow({ item, diff, before }: {
  item: SavedBuildItemWithCurrent;
  diff: SlotDiff | null;
  /** The same row before the check, for the date that flips. */
  before: SavedBuildItemWithCurrent | null;
}) {
  const oos = isOos(item);
  // A row the check didn't move keeps the chip it already had on screen.
  const kept = diff?.kind === "same" || diff?.kind === "unchecked";
  const source = SOURCE_SHORT[item.source] ?? item.source;
  return (
    <li className={`bm-row${oos && !diff ? " bm-row--oos" : ""}`} data-kind={diff?.kind}>
      <i className="bm-row-flash" aria-hidden="true" />
      <span className="bm-k">{SLOT_LABELS[item.slot]}</span>
      <span className="bm-tx">
        <span className="bm-nm" title={item.name}>
          {item.name}
          {item.qty > 1 && <span className="mono bm-qty"> ×{item.qty}</span>}
        </span>
        {isSafeHref(item.url) ? (
          <a className="bm-src" href={item.url} target="_blank" rel="noopener noreferrer">{source}</a>
        ) : (
          <span className="bm-src">{source}</span>
        )}
        {/* A live check is newer than the scrape the chip is about. */}
        <StaleChip stale={!oos && item.current?.from !== "check" && item.site?.stale} />
      </span>
      <span className="bm-when">
        {diff && before ? (
          <span className="bm-swap">
            <span className="bm-swap-old" aria-hidden="true"><When current={before.current} /></span>
            <span className="bm-swap-new"><When current={item.current} /></span>
          </span>
        ) : (
          <When current={item.current} />
        )}
      </span>
      <span className="bm-pr">
        {diff ? (
          <StampedPrice diff={diff} />
        ) : (
          <span className="bm-ov"><span className="bm-old bm-dim">{formatRs(itemTotal(item))}</span></span>
        )}
        <span className="bm-end">
          <span className={kept ? "bm-kept" : "bm-pop"}><Delta value={itemDelta(item)} /></span>
          {diff ? (
            (diff.kind === "same" || diff.kind === "unchecked") && <span className="bm-tick"><Note kind={diff.kind} /></span>
          ) : (
            <>
              {oos && <span className="acc-flag">Out of stock</span>}
              {isUnchecked(item) && <Note kind="unchecked" />}
            </>
          )}
        </span>
      </span>
    </li>
  );
}
