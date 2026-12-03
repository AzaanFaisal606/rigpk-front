"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { checkBuild, type SavedBuildDetail } from "@/lib/me-api";
import { COOLDOWN_MS, cooldownUntil, diffCheck, type SlotDiff } from "@/lib/saved-build";
import type { SlotKey } from "@/lib/types";

export type CheckRun =
  | { phase: "rolling"; before: SavedBuildDetail; startedAt: number }
  | {
      phase: "done";
      before: SavedBuildDetail;
      diff: Partial<Record<SlotKey, SlotDiff>>;
      startedAt: number;
    };

/** The clap always gets to finish, however fast the reply. */
const MIN_ROLL_MS = 950;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function messageFor(status: number, retryAfter: number | undefined): string {
  if (status === 429) {
    return (retryAfter ?? 0) > 600
      ? "That's all 30 checks for today."
      : "This build was checked a moment ago.";
  }
  if (status === 401) return "Your sign-in couldn't be confirmed. Try again.";
  if (status === 0) return "Couldn't reach the server. These are the prices from before.";
  return "The check didn't go through. Try again in a moment.";
}

/**
 * Live checks, keyed by build and kept above the modal: closing it doesn't
 * lose a running check, and a result that lands while it's closed is simply
 * the new price.
 */
export function useBuildChecks(opts: {
  openId: number | null;
  onResult: (build: SavedBuildDetail) => void;
  onGone: (id: number) => void;
}) {
  const [runs, setRuns] = useState<Record<number, CheckRun>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [cool, setCool] = useState<Record<number, number>>({});
  const inflight = useRef(new Set<number>());
  const latest = useRef(opts);
  useEffect(() => {
    latest.current = opts;
  });

  const clear = useCallback((id: number) => {
    setRuns((r) => {
      if (!(id in r)) return r;
      const next = { ...r };
      delete next[id];
      return next;
    });
  }, []);

  const start = useCallback(async (build: SavedBuildDetail) => {
    const { id } = build;
    if (inflight.current.has(id) || build.items.length === 0) return;
    inflight.current.add(id);
    const startedAt = Date.now();
    setErrors((e) => ({ ...e, [id]: "" }));
    setRuns((r) => ({ ...r, [id]: { phase: "rolling", before: build, startedAt } }));

    const [res] = await Promise.all([checkBuild(id), wait(MIN_ROLL_MS)]);
    inflight.current.delete(id);
    const { openId, onResult, onGone } = latest.current;

    if (res.ok && Array.isArray(res.data?.items)) {
      const after = res.data;
      setCool((c) => ({ ...c, [id]: Date.now() + COOLDOWN_MS }));
      onResult(after);
      if (openId === id) {
        setRuns((r) => ({ ...r, [id]: { phase: "done", before: build, diff: diffCheck(build, after), startedAt } }));
      } else {
        clear(id);
      }
      return;
    }

    clear(id);
    const status = res.ok ? 0 : res.status;
    const retryAfter = res.ok ? undefined : res.retryAfter;
    if (status === 404) {
      onGone(id);
      return;
    }
    if (status === 429) {
      setCool((c) => ({ ...c, [id]: Date.now() + (retryAfter ? retryAfter * 1000 : COOLDOWN_MS) }));
    }
    setErrors((e) => ({ ...e, [id]: messageFor(status, retryAfter) }));
  }, [clear]);

  /** The modal closed or reopened: stamps are over, prices are just prices. */
  const settle = useCallback((id: number) => {
    setRuns((r) => {
      if (r[id]?.phase !== "done") return r;
      const next = { ...r };
      delete next[id];
      return next;
    });
    setErrors((e) => (e[id] ? { ...e, [id]: "" } : e));
  }, []);

  return { runs, errors, cool, start, settle };
}

/** Milliseconds until this build may be checked again, ticking once a second. 0 = now. */
export function useCooldown(known: number | undefined, lastCheckedAt: string | null): number {
  const [now, setNow] = useState(() => Date.now());
  const until = known ?? cooldownUntil(lastCheckedAt, now);
  const left = Math.max(0, until - now);
  const running = left > 0;

  // A fresh cooldown starts from the current second, not the last tick.
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    return () => clearTimeout(first);
  }, [known, lastCheckedAt]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  return left;
}
