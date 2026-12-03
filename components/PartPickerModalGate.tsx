"use client";

import { useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import PartPickerModal from "@/components/PartPickerModal";
import type { SlotKey } from "@/lib/types";
import type { Part } from "@/lib/api";
import type { PickerState } from "@/lib/picker-state";

interface Props {
  activeSlot: SlotKey | null;
  currentPart: Part | null;
  /** Spec filters the picker opens with, from the rest of the build. */
  platformFilters: Record<string, string>;
  saved?: PickerState;
  onStateChange: (slot: SlotKey, state: PickerState) => void;
  onSelect: (part: Part) => void;
  onClose: () => void;
}

// Isolates every framer-motion usage the /build route needs (AnimatePresence's
// exit animation + PartPickerModal's mount/exit transitions) behind one lazy
// chunk. `app/build/page.tsx` loads this via `next/dynamic({ ssr: false })` so
// the modal's JS — and framer-motion itself — never ships in the initial
// /build bundle, only fetching once a slot is actually clicked (Perf #8).
export default function PartPickerModalGate({ activeSlot, currentPart, platformFilters, saved, onStateChange, onSelect, onClose }: Props) {
  // The page behind stays put while the picker is open. Held here, not in the
  // modal: two modals overlap for a moment when one slot follows another.
  const open = activeSlot !== null;
  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [open]);

  return (
    <AnimatePresence>
      {activeSlot && (
        // Keyed by slot: without it, a slot opened while the last picker is
        // still fading out reuses that picker, filters and all.
        <PartPickerModal
          key={activeSlot}
          slot={activeSlot}
          currentPart={currentPart}
          platformFilters={platformFilters}
          saved={saved}
          onStateChange={onStateChange}
          onSelect={onSelect}
          onClose={onClose}
        />
      )}
    </AnimatePresence>
  );
}
