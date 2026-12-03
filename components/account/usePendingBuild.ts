"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createBuild, updateBuild, type MeResult, type SavedBuildDetail } from "@/lib/me-api";
import { clearPending, peekPending, type Pending } from "@/lib/pending";

type PendingBuild = Extract<Pending, { kind: "build" }>;
type Saved = { res: MeResult<SavedBuildDetail>; note: string };

export type PendingState =
  | { state: "none" }
  | { state: "saving"; name: string }
  | { state: "failed"; name: string; why: string };

/** One save per stash, even if the page remounts while it's out. */
let inflight: Promise<Saved> | null = null;

async function save(p: PendingBuild): Promise<Saved> {
  if (p.buildId !== null) {
    const res = await updateBuild(p.buildId, p.name, p.slots);
    // Deleted on another device while they signed in: keep the work as a new build.
    if (res.ok || res.status !== 404) return { res, note: "Build overwritten" };
  }
  return { res: await createBuild(p.name, p.slots), note: "New entry created" };
}

function reason(status: number): string {
  if (status === 409) return "You already have 50 saved builds. Delete one, then retry.";
  if (status === 400) return "A part in it is no longer on RigPK.";
  if (status === 401) return "Your sign-in couldn't be confirmed.";
  if (status === 0 || status >= 500) return "The server couldn't be reached.";
  return "The server didn't accept it.";
}

/** Finishes the build save that sign-in interrupted. */
export function usePendingBuild(
  signedIn: boolean,
  onSaved: (build: SavedBuildDetail, note: string) => void,
) {
  const [state, setState] = useState<PendingState>({ state: "none" });
  const done = useRef(onSaved);
  useEffect(() => {
    done.current = onSaved;
  });
  const alive = useRef(true);

  const run = useCallback(async () => {
    const p = peekPending();
    if (p?.kind !== "build") {
      setState({ state: "none" });
      return;
    }
    setState({ state: "saving", name: p.name });
    inflight ??= save(p).finally(() => {
      inflight = null;
    });
    const { res, note } = await inflight;
    if (!alive.current) return;
    if (res.ok && res.data) {
      clearPending();
      setState({ state: "none" });
      done.current(res.data, note);
    } else {
      setState({ state: "failed", name: p.name, why: reason(res.ok ? 0 : res.status) });
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    if (signedIn) queueMicrotask(run);
    return () => {
      alive.current = false;
    };
  }, [signedIn, run]);

  const discard = useCallback(() => {
    clearPending();
    setState({ state: "none" });
  }, []);

  return { pending: state, retry: run, discard };
}
