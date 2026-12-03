"use client";

import { useEffect } from "react";
import PartDetailModal from "@/components/PartDetailModal";
import { usePartPopup } from "@/lib/hooks/usePartPopup";
import type { SavedBuildItemWithCurrent } from "@/lib/me-api";

/** The popup for one part of the open build. Always mounted, so Back and Forward can drive it. */
export default function BuildPartPopup({ item, register }: {
  item: SavedBuildItemWithCurrent;
  register: (slot: string, open: (() => void) | null) => void;
}) {
  const { open, close, openPopup } = usePartPopup({ id: item.part_id, name: item.name });
  useEffect(() => {
    register(item.slot, openPopup);
    return () => register(item.slot, null);
  }, [item.slot, openPopup, register]);

  if (!open) return null;
  // Website price and stock here, as everywhere outside the build itself.
  const part = {
    id: item.part_id,
    source: item.source,
    name: item.name,
    category: item.category,
    url: item.url,
    thumbnail_url: item.thumbnail_url,
    price_pkr: item.site?.is_active ? item.site.price_pkr : null,
    specs: null,
    stale: item.site?.stale,
  };
  return <PartDetailModal part={part} onClose={close} />;
}
