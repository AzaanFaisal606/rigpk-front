"use client";

import { useRef } from "react";
import type { Tab } from "./useAccountUrl";

const TABS: readonly Tab[] = ["parts", "builds"];

/** Folder tabs over the board. Arrow keys move and select, as a tablist should. */
export default function FolderTabs({ tab, counts, onTab }: {
  tab: Tab;
  counts: Record<Tab, number | null>;
  onTab: (tab: Tab) => void;
}) {
  const refs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  function onKeyDown(e: React.KeyboardEvent) {
    const i = TABS.indexOf(tab);
    const to =
      e.key === "ArrowRight" ? (i + 1) % TABS.length
      : e.key === "ArrowLeft" ? (i + TABS.length - 1) % TABS.length
      : e.key === "Home" ? 0
      : e.key === "End" ? TABS.length - 1
      : -1;
    if (to < 0) return;
    e.preventDefault();
    onTab(TABS[to]);
    refs.current[TABS[to]]?.focus();
  }

  return (
    <div className="acc-tabs" role="tablist" aria-label="Saved" onKeyDown={onKeyDown}>
      {TABS.map((t) => (
        <button
          key={t}
          ref={(el) => { refs.current[t] = el; }}
          type="button"
          role="tab"
          id={`acc-tab-${t}`}
          aria-controls="acc-panel"
          aria-selected={t === tab}
          tabIndex={t === tab ? 0 : -1}
          className="acc-tab"
          onClick={() => { if (t !== tab) onTab(t); }}
        >
          Saved {t}
          {counts[t] !== null && <b>{counts[t]}</b>}
        </button>
      ))}
    </div>
  );
}
