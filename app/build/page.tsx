"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Builder from "@/components/Builder";
import { parseBuildParams } from "@/lib/builder";

// Keyed by what the URL asks for: an in-app navigation from one shared build
// to another, or from a share to an edit, starts from scratch instead of
// mixing the two.
function BuildPage() {
  const { source, key, slot } = parseBuildParams(useSearchParams());
  return <Builder key={key} source={source} slot={slot} />;
}

export default function BuildPageShell() {
  return (
    <Suspense fallback={null}>
      <BuildPage />
    </Suspense>
  );
}
