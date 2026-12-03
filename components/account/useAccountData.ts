"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bookmarkStore, setBookmarkLocal } from "@/lib/bookmarks";
import {
  listBookmarks, listBuilds, type BookmarkedPart, type SavedBuildDetail,
} from "@/lib/me-api";

export type Loadable<T> =
  | { state: "loading" }
  | { state: "error"; status: number }
  | { state: "ready"; data: T };

/** How long before "loading" is honest about the backend being asleep. */
const SLOW_MS = 4_000;

/** Builds and saved parts, loaded side by side: one failing leaves the other alone. */
export function useAccountData(signedIn: boolean) {
  const [builds, setBuilds] = useState<Loadable<SavedBuildDetail[]>>({ state: "loading" });
  const [parts, setParts] = useState<Loadable<BookmarkedPart[]>>({ state: "loading" });
  const [slow, setSlow] = useState(false);
  // Builds saved while the list was still on its way: the reply may predate them.
  const early = useRef(new Map<number, SavedBuildDetail>());
  const wantsParts = useRef(0);
  const wantsBuilds = useRef(0);

  const fetchBuilds = useCallback(async () => {
    const turn = ++wantsBuilds.current;
    const res = await listBuilds();
    if (turn !== wantsBuilds.current) return;
    if (!res.ok || !Array.isArray(res.data?.builds)) {
      setBuilds({ state: "error", status: res.ok ? 0 : res.status });
      return;
    }
    const list = res.data.builds.filter((b) => !early.current.has(b.id));
    setBuilds({ state: "ready", data: [...early.current.values(), ...list] });
    early.current.clear();
  }, []);

  const fetchParts = useCallback(async () => {
    const turn = ++wantsParts.current;
    const res = await listBookmarks();
    if (turn !== wantsParts.current) return;
    if (!res.ok) {
      setParts({ state: "error", status: res.status });
      return;
    }
    // The bookmarks read lib/bookmarks' store; until its own id list is in, this
    // list is the better answer.
    if (bookmarkStore.phase() !== "ready") {
      res.data.parts.forEach((p) => setBookmarkLocal(p.id, true));
    }
    setParts({ state: "ready", data: res.data.parts });
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    // Deferred a tick: state is set from the replies, never in the effect body.
    queueMicrotask(() => {
      void fetchBuilds();
      void fetchParts();
    });
  }, [signedIn, fetchBuilds, fetchParts]);

  const loading = signedIn && (builds.state === "loading" || parts.state === "loading");
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [loading]);

  const retryBuilds = useCallback(() => {
    setBuilds({ state: "loading" });
    void fetchBuilds();
  }, [fetchBuilds]);

  const retryParts = useCallback(() => {
    setParts({ state: "loading" });
    void fetchParts();
  }, [fetchParts]);

  const edit = useCallback((fn: (list: SavedBuildDetail[]) => SavedBuildDetail[]) => {
    setBuilds((prev) => (prev.state === "ready" ? { state: "ready", data: fn(prev.data) } : prev));
  }, []);

  /** A build just created or overwritten: to the front, as the server orders it. */
  const upsertBuild = useCallback((build: SavedBuildDetail) => {
    early.current.set(build.id, build);
    setBuilds((prev) => {
      if (prev.state !== "ready") return prev;
      return { state: "ready", data: [build, ...prev.data.filter((b) => b.id !== build.id)] };
    });
  }, []);

  /** Fresh prices for a build still in the list. A rename made meanwhile wins over the reply's name. */
  const applyCheck = useCallback((build: SavedBuildDetail) => {
    edit((list) => list.map((b) => (b.id === build.id ? { ...build, name: b.name } : b)));
  }, [edit]);

  const setName = useCallback((id: number, name: string) => {
    edit((list) => list.map((b) => (b.id === id ? { ...b, name } : b)));
  }, [edit]);

  const dropBuild = useCallback((id: number) => {
    early.current.delete(id);
    edit((list) => list.filter((b) => b.id !== id));
  }, [edit]);

  const restoreBuild = useCallback((build: SavedBuildDetail, index: number) => {
    edit((list) => list.some((b) => b.id === build.id)
      ? list
      : [...list.slice(0, index), build, ...list.slice(index)]);
  }, [edit]);

  return {
    builds, parts, slow, retryBuilds, retryParts,
    upsertBuild, applyCheck, setName, dropBuild, restoreBuild,
  };
}
