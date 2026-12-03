"use client";

import { useCallback, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export type Tab = "parts" | "builds";

interface AccountEntry {
  /** Set on the entry that opening a build pushed, so closing can step back over it. */
  accBuild?: number;
}

function urlFor(tab: Tab, build: number | null): string {
  const q = new URLSearchParams({ tab });
  if (build !== null) q.set("build", String(build));
  return `/account?${q}`;
}

/**
 * The tab and the open build live in the URL. A part popup puts /part/… in the
 * address bar without leaving this page, so anything that isn't /account keeps
 * the last known state: the modal must stay open under the popup.
 */
export function useAccountUrl() {
  const pathname = usePathname();
  const live = useSearchParams().toString();
  const [query, setQuery] = useState(live);
  if (pathname === "/account" && live !== query) setQuery(live);

  const params = new URLSearchParams(query);
  const rawBuild = params.get("build");
  const buildId = rawBuild === null ? null : /^\d{1,15}$/.test(rawBuild) ? Number(rawBuild) : -1;
  const rawTab = params.get("tab");
  const tab: Tab = rawTab === "builds" || (rawTab !== "parts" && buildId !== null) ? "builds" : "parts";

  const setTab = useCallback((next: Tab) => {
    window.history.replaceState(null, "", urlFor(next, null));
  }, []);

  const openBuild = useCallback((id: number, how: "push" | "replace" = "push") => {
    const url = urlFor("builds", id);
    if (how === "push") window.history.pushState({ accBuild: id } satisfies AccountEntry, "", url);
    else window.history.replaceState(null, "", url);
  }, []);

  const closeBuild = useCallback(() => {
    if (window.location.pathname !== "/account" || !window.location.search.includes("build=")) return;
    const entry = window.history.state as AccountEntry | null;
    if (entry?.accBuild !== undefined) window.history.back();
    else window.history.replaceState(null, "", urlFor("builds", null));
  }, []);

  return { query, tab, buildId, setTab, openBuild, closeBuild };
}
