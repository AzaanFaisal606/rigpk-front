"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { shareBuild, type ShareSlotValue } from "@/lib/api";
import type { SavedBuildDetail } from "@/lib/me-api";
import type { SlotKey } from "@/lib/types";

type Share =
  | { state: "idle" | "busy" | "copied" | "failed" }
  | { state: "link"; url: string };

/** Open in builder, Share, Delete. */
export default function BuildFooter({ build, onDelete }: { build: SavedBuildDetail; onDelete: () => void }) {
  const [share, setShare] = useState<Share>({ state: "idle" });
  const [sure, setSure] = useState(false);
  // One code per set of parts: pressing Share again doesn't mint another.
  const made = useRef<{ key: string; url: string } | null>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const empty = build.items.length === 0;

  useEffect(() => {
    if (share.state !== "copied" && share.state !== "failed") return;
    const t = setTimeout(() => setShare({ state: "idle" }), 2600);
    return () => clearTimeout(t);
  }, [share]);

  useEffect(() => {
    if (sure) keep.current?.focus({ preventScroll: true });
  }, [sure]);

  async function onShare() {
    if (empty || share.state === "busy") return;
    const slots: Partial<Record<SlotKey, ShareSlotValue>> = {};
    build.items.forEach((i) => { slots[i.slot] = { id: i.part_id, qty: i.qty }; });
    const key = JSON.stringify(slots);
    let url = made.current?.key === key ? made.current.url : null;
    if (!url) {
      setShare({ state: "busy" });
      const res = await shareBuild(slots);
      if (!res?.code) {
        setShare({ state: "failed" });
        return;
      }
      url = `${window.location.origin}/build?share=${encodeURIComponent(res.code)}`;
      made.current = { key, url };
    }
    try {
      await navigator.clipboard.writeText(url);
      setShare({ state: "copied" });
      return;
    } catch {
      // No clipboard here, or the wait used up the press. Try the share sheet.
    }
    try {
      if (navigator.share) {
        await navigator.share({ title: build.name, url });
        setShare({ state: "idle" });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setShare({ state: "idle" });
        return;
      }
    }
    setShare({ state: "link", url });
  }

  const label = { idle: "Share", busy: "Making a link…", copied: "Link copied", failed: "Share failed, retry", link: "Share" }[share.state];

  return (
    <div className="bm-foot">
      <Link href={`/build?edit=${build.id}`} prefetch={false} className="acc-btn acc-btn--p"><span>Open in builder</span></Link>
      <button type="button" className={`acc-btn${share.state === "copied" ? " acc-btn--ok" : ""}`} onClick={onShare} disabled={empty} aria-live="polite">
        <span>{label}</span>
      </button>
      <span className="bm-foot-del">
        {sure ? (
          <>
            <button type="button" className="acc-link acc-link--bad" onClick={onDelete}>Sure? Delete it</button>
            <button ref={keep} type="button" className="acc-link" onClick={() => setSure(false)}>Keep it</button>
          </>
        ) : (
          <button type="button" className="acc-link" onClick={() => setSure(true)}>Delete build</button>
        )}
      </span>
      {share.state === "link" && (
        <input
          className="bm-foot-link mono"
          readOnly
          value={share.url}
          aria-label="Share link"
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </div>
  );
}
