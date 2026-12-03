"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Save } from "lucide-react";
import type { BuildState, SlotKey } from "@/lib/types";
import { shareBuild } from "@/lib/api";
import type { ShareSlotValue } from "@/lib/api";
import { buildTotal } from "@/lib/build-total";
import { BUILD_NAME_LIMIT, isOutOfStock, partCount, SAVE_RETRY } from "@/lib/builder";
import { useGsapLazy } from "@/lib/hooks/useGsapLazy";
import { SLOT_LABELS, SLOTS } from "@/lib/slots";

export type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  /** `note`: why it went differently than asked. */
  | { status: "done"; label: string; note: string | null }
  | { status: "error"; message: string };

interface Props {
  build: BuildState;
  /** Loading or saving: nothing here can change. */
  locked: boolean;
  name: string;
  onNameChange: (name: string) => void;
  /** Name of the saved build being edited; null for a new one. */
  savedName: string | null;
  save: SaveState;
  /** The save has outlasted a normal request. */
  slow: boolean;
  onSave: () => void;
}

export default function BuildSummary({ build, locked, name, onNameChange, savedName, save, slow, onSave }: Props) {
  const [shareStatus, setShareStatus] = useState<"idle" | "loading" | "copied" | "error">("idle");
  const nameId = useId();
  const saveRef = useRef<HTMLButtonElement>(null);
  const animate = useGsapLazy(saveRef);

  const total = buildTotal(build);
  const empty = partCount(build) === 0;

  // Saved: the button takes a stamp, pressed down into its shadow and back.
  const done = save.status === "done";
  useEffect(() => {
    if (!done) return;
    animate((gsap, el) => {
      gsap.timeline()
        .fromTo(el, { scale: 1.06 }, { scale: 0.95, x: 2, y: 2, duration: 0.11, ease: "power4.in" })
        .to(el, { scale: 1, x: 0, y: 0, duration: 0.34, ease: "back.out(2.6)" });
      gsap.fromTo(".build-save-label", { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, duration: 0.16, ease: "power3.in" });
    });
  }, [done, animate]);

  async function handleShare() {
    setShareStatus("loading");
    const payload: Partial<Record<SlotKey, ShareSlotValue>> = {};
    for (const slot of SLOTS) {
      const entry = build[slot];
      if (entry) {
        payload[slot] = { id: entry.part.id, qty: entry.qty };
      }
    }
    const result = await shareBuild(payload);
    if (!result) {
      setShareStatus("error");
      setTimeout(() => setShareStatus("idle"), 3000);
      return;
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/build?share=${result.code}`);
    } catch {
      setShareStatus("error");
      setTimeout(() => setShareStatus("idle"), 3000);
      return;
    }
    setShareStatus("copied");
    setTimeout(() => setShareStatus("idle"), 3000);
  }

  return (
    <div className="build-summary">
      {/* Header */}
      <div className="build-summary-head">
        Build Summary
      </div>

      {/* Rows */}
      <div className="build-summary-body">
        {SLOTS.map((slot) => {
          const entry = build[slot];
          const part = entry?.part;
          const qty = entry?.qty ?? 1;
          const outOfStock = part != null && isOutOfStock(part);
          return (
            <div
              key={slot}
              className="build-summary-row"
            >
              <span className="mono build-summary-slot">
                {SLOT_LABELS[slot]}{entry && qty > 1 ? ` x${qty}` : ""}
              </span>
              <span className="build-summary-values">
                {outOfStock && (
                  <span className="mono build-summary-unavailable">
                    Out of stock
                  </span>
                )}
                <span className={`mono build-summary-price${part?.price_pkr != null && !outOfStock ? "" : " build-summary-price--none"}`}>
                  {part?.price_pkr != null
                    ? "Rs " + (part.price_pkr * qty).toLocaleString("en-PK")
                    : "—"}
                </span>
              </span>
            </div>
          );
        })}

        {/* Total */}
        <div className="build-summary-total">
          <span className="mono build-summary-total-label">
            Total
          </span>
          <span className="mono build-summary-total-value">
            Rs&nbsp;{total.toLocaleString("en-PK")}
          </span>
        </div>

        <form
          className="build-save"
          onSubmit={(e) => { e.preventDefault(); onSave(); }}
        >
          <label htmlFor={nameId} className="build-save-label-text">Build name</label>
          <input
            id={nameId}
            className="comic-input build-save-input"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            maxLength={BUILD_NAME_LIMIT}
            placeholder={savedName ?? undefined}
            disabled={locked}
            autoComplete="off"
            enterKeyHint="done"
          />
          <button
            ref={saveRef}
            type="submit"
            disabled={locked || empty}
            className={`build-summary-btn build-save-btn build-save-btn--${save.status}`}
          >
            <span className="skew-label-6">
              <span className="build-save-label">
                {save.status !== "error" && <Save size={16} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />}
                {save.status === "idle" && "Save build"}
                {save.status === "saving" && "Saving…"}
                {save.status === "done" && save.label}
                {save.status === "error" && "Couldn\u2019t save. Retry"}
              </span>
            </span>
          </button>
        </form>

        {/* Share button */}
        <button
          onClick={handleShare}
          disabled={locked || empty || shareStatus === "loading"}
          className={`build-summary-btn build-summary-share build-summary-share--${shareStatus}`}
        >
          <span className="skew-label-6">
            {shareStatus === "idle" && "Share build"}
            {shareStatus === "loading" && "Sharing…"}
            {shareStatus === "copied" && "Link copied!"}
            {shareStatus === "error" && "Couldn't share. Retry"}
          </span>
        </button>
        <p className="build-save-note" role="status">
          {save.status === "saving" && slow && "Waking the server up…"}
          {save.status === "done" && (save.note ?? <span className="sr-only">{save.label}</span>)}
          {save.status === "error" && save.message !== SAVE_RETRY && save.message}
          {save.status === "idle" && empty && !locked && "Add a part to save this build."}
        </p>
      </div>
    </div>
  );
}
