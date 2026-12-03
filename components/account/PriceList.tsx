"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { SavedBuildDetail } from "@/lib/me-api";
import {
  buildTotals, diffSummary, formatLastChecked, formatRs, inSlotOrder, type SlotDiff,
} from "@/lib/saved-build";
import { clapShut, reveal, rollingLoop } from "./check-timeline";
import Clapper from "./Clapper";
import PriceRow, { StampedPrice } from "./PriceRow";
import { Delta } from "./bits";
import { useCooldown, type CheckRun } from "./useBuildChecks";

gsap.registerPlugin(useGSAP);

/** What the wait looks like from here, kept honest as it drags on. */
function useRollingLine(run: CheckRun | undefined, shops: number): string {
  const startedAt = run?.phase === "rolling" ? run.startedAt : null;
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const spent = Date.now() - startedAt;
    const at = [0, 6_000, 14_000, 45_000].map((ms, i) => setTimeout(() => setStage(i), Math.max(0, ms - spent)));
    return () => at.forEach(clearTimeout);
  }, [startedAt]);
  return [
    `Asking ${shops} ${shops === 1 ? "shop" : "shops"}…`,
    "Still waiting on a slow shop…",
    "The server is waking up. This can take a minute…",
    "Almost a minute now. Still waiting…",
  ][stage];
}

interface Props {
  build: SavedBuildDetail;
  run: CheckRun | undefined;
  error: string;
  cooldownEnd: number | undefined;
  onCheck: () => void;
}

export default function PriceList({ build, run, error, cooldownEnd, onCheck }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const items = inSlotOrder(build.items);
  const wait = useCooldown(cooldownEnd, build.last_checked_at);
  const rolling = run?.phase === "rolling";
  const done = run?.phase === "done" ? run : null;
  const line = useRollingLine(run, new Set(items.map((i) => i.source)).size);
  // How far the reveal of one run (by its start time) has got.
  const [shown, setShown] = useState<{ run: number; rows: number; end: boolean } | null>(null);
  const pressed = useRef(false);

  useGSAP((_, contextSafe) => {
    const el = root.current;
    if (!el || !run) return;
    const safe = contextSafe ?? (<T,>(fn: T) => fn);
    const at = run.startedAt;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (run.phase === "done") queueMicrotask(() => setShown({ run: at, rows: 0, end: true }));
      return;
    }

    if (run.phase === "done") {
      reveal(el, {
        onRow: safe((rows: number) => setShown({ run: at, rows, end: false })),
        onEnd: safe(() => setShown({ run: at, rows: 0, end: true })),
      });
      return;
    }

    // Reopened while it's still rolling: no second clap, straight to the loop.
    const tl = gsap.timeline();
    if (pressed.current) tl.add(clapShut(el));
    pressed.current = false;
    tl.add(rollingLoop(el), ">-0.05");

    // Nothing to see, nothing to run.
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => tl.paused(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, { scope: root, dependencies: [run?.phase, run?.startedAt], revertOnUpdate: true });

  const t = buildTotals(build);
  const totalDiff: SlotDiff | null = done ? totalChange(done, t.now) : null;
  const mine = done && shown?.run === done.startedAt ? shown : null;
  const revealing = done !== null && !mine?.end;
  const summary = done ? diffSummary(done.diff) : "";
  const status = rolling ? line
    : revealing ? `Checked ${mine?.rows ?? 0} of ${items.length}`
    : done ? summary
    : formatLastChecked(build);

  return (
    <div ref={root} className={`bm-list${rolling ? " bm-list--rolling" : ""}`}>
      <div className="bm-head">
        <div className="bm-status">
          <p className="bm-status-main">{status}</p>
          {done && !revealing && <p className="bm-status-sub">{formatLastChecked(build)}</p>}
          {error && <p className="bm-status-bad" role="alert">{error}</p>}
          <p className="acc-sr" role="status">{rolling ? line : done && !revealing ? `Check finished. ${summary}` : ""}</p>
        </div>
        <Clapper
          // The scene runs until the cut, not until the reply.
          rolling={rolling || revealing}
          wait={wait}
          disabled={items.length === 0}
          onPress={() => {
            pressed.current = true;
            onCheck();
          }}
        />
      </div>

      {items.length > 0 ? (
        <div className="bm-rows">
          <ul aria-busy={rolling}>
            {items.map((item) => (
              <PriceRow
                key={item.slot}
                item={item}
                diff={done?.diff[item.slot] ?? null}
                before={done?.before.items.find((b) => b.slot === item.slot) ?? null}
              />
            ))}
          </ul>
          <span className="bm-sweep-clip" aria-hidden="true"><i className="bm-sweep" /></span>
        </div>
      ) : (
        <p className="bm-none">Add parts in the builder and their prices show up here.</p>
      )}

      <div className="bm-tot">
        <span className="bm-tot-lbl">
          Total
          {t.oos > 0 && <small>{t.oos} out of stock, counted at its last price</small>}
        </span>
        <span className="bm-pr">
          {totalDiff ? (
            <StampedPrice diff={totalDiff} />
          ) : (
            <span className="bm-ov"><span className="bm-old bm-dim">{formatRs(t.now)}</span></span>
          )}
          <span className="bm-end"><span className={totalDiff ? "bm-pop" : "bm-kept"}><Delta value={t.delta} /></span></span>
        </span>
      </div>
    </div>
  );
}

/** The total's own before and after. Null when the check didn't move it. */
function totalChange(run: Extract<CheckRun, { phase: "done" }>, now: number): SlotDiff | null {
  const before = buildTotals(run.before).now;
  if (before === now) return null;
  return { kind: now > before ? "up" : "down", before, after: now };
}
