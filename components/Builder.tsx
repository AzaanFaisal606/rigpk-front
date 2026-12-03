"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import Navbar from "@/components/Navbar";
import BuildWireframe from "@/components/BuildWireframe";
import BuildCards from "@/components/BuildCards";
import BuildSummary, { type SaveState } from "@/components/BuildSummary";
import BuilderBar from "@/components/BuilderBar";
import CompatibilityBanner from "@/components/CompatibilityBanner";
import { GameBenchmarksPanel } from "@/components/ui/GameBenchmarksPanel";
import { checkCompatibility, platformFilters } from "@/lib/compatibility";
import { getPartById, getPartsByIds, getSharedBuild, type Part } from "@/lib/api";
import { hasAuthHint } from "@/lib/auth-hint";
import {
  buildNameToSave, EMPTY_BUILD, fromBuilderBuild, fromPending, fromShared, partCount, saveBuild, toSlots,
  type BuildSource,
} from "@/lib/builder";
import { useSlow } from "@/lib/hooks/useSlow";
import { createBuild, getBookmarkIds, getBuilderBuild, updateBuild } from "@/lib/me-api";
import { currentPath, signInPath } from "@/lib/next-path";
import { clearPending, peekPending, stashPending } from "@/lib/pending";
import type { PickerState } from "@/lib/picker-state";
import type { BuildState, SlotKey } from "@/lib/types";

// Keeps framer-motion (AnimatePresence + PartPickerModal's transitions) out
// of /build's initial bundle — it only loads once a slot is clicked (Perf #8).
const PartPickerModalGate = dynamic(() => import("@/components/PartPickerModalGate"), {
  ssr: false,
});

/** The build being edited: saving overwrites it. Null for a new one. */
interface Editing {
  id: number;
  name: string;
}

export type LoadState =
  | { status: "loading" }
  | { status: "ready" }
  /** "missing": nothing to load, the builder starts empty. "failed": unknown, so it stays locked when editing. */
  | { status: "missing" }
  | { status: "failed" };

interface Props {
  source: BuildSource;
  /** Slot whose picker opens once the build is in. */
  slot: SlotKey | null;
}

export default function Builder({ source, slot }: Props) {
  const router = useRouter();
  const [build, setBuild] = useState<BuildState>(EMPTY_BUILD);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [load, setLoad] = useState<LoadState>(
    source.mode === "new" ? { status: "ready" }
      : source.mode === "edit" && source.id === null ? { status: "missing" }
      : { status: "loading" },
  );
  /** Parts a share or a restored build lost to stock, by name. */
  const [dropped, setDropped] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [activeSlot, setActiveSlot] = useState<SlotKey | null>(source.mode === "new" ? slot : null);
  // Each slot's picker filters, kept between opens (lib/picker-state.ts).
  const [pickerStates, setPickerStates] = useState<Partial<Record<SlotKey, PickerState>>>({});
  const [save, setSave] = useState<SaveState>({ status: "idle" });

  const [openOnLoad] = useState(slot);

  // The parent keys this component by its source, so these never change here.
  const { mode } = source;
  const editId = source.mode === "edit" ? source.id : null;
  const shareCode = source.mode === "share" ? source.code : null;

  useEffect(() => {
    if (mode === "new" || (mode === "edit" && editId === null)) return;
    let cancelled = false;

    async function loadEdit(id: number) {
      const res = await getBuilderBuild(id);
      if (cancelled) return;
      if (res.ok) {
        setBuild(fromBuilderBuild(res.data));
        setName(res.data.name);
        setEditing({ id: res.data.id, name: res.data.name });
        setLoad({ status: "ready" });
        if (openOnLoad) setActiveSlot(openOnLoad);
      } else if (res.status === 401 && !hasAuthHint()) {
        router.replace(signInPath(currentPath()));
      } else {
        // A 401 with the hint still set is a token that couldn't be fetched,
        // not a sign-out: sending them to /signin would only bounce back.
        setLoad({ status: res.status === 404 || res.status === 422 ? "missing" : "failed" });
      }
    }

    async function loadShare(code: string) {
      const res = await getSharedBuild(code);
      if (cancelled) return;
      if (res.ok) {
        const shared = fromShared(res.data);
        setBuild(shared.build);
        setDropped(shared.dropped);
        setLoad({ status: "ready" });
      } else {
        setLoad({ status: res.error === "http" && (res.status ?? 500) < 500 ? "missing" : "failed" });
      }
    }

    async function loadPending() {
      const pending = peekPending();
      if (pending?.kind !== "build") {
        if (!cancelled) setLoad({ status: "missing" });
        return;
      }
      const ids = [...new Set(Object.values(pending.slots).map((s) => s.id))];
      const res = await getPartsByIds(ids);
      if (cancelled) return;
      if (!res.ok) {
        setLoad({ status: "failed" });
        return;
      }
      // The list leaves out-of-stock parts out; asked for one by one they
      // still come back, with a name and their last price.
      const found = new Set(res.items.map((p) => p.id));
      const rest = await Promise.all(ids.filter((id) => !found.has(id)).map(getPartById));
      if (cancelled) return;
      const restored = fromPending(pending, [...res.items, ...rest.filter((p) => p !== null)]);
      setBuild(restored.build);
      setDropped(restored.missing);
      setName(pending.name);
      setEditing(pending.buildId === null ? null : { id: pending.buildId, name: pending.name });
      setLoad({ status: "ready" });
      // It's the builder's again: left stashed, a later visit to /account
      // would save this version over whatever happens here.
      clearPending();
    }

    if (mode === "edit" && editId !== null) void loadEdit(editId);
    else if (shareCode !== null) void loadShare(shareCode);
    else if (mode === "resume") void loadPending();
    return () => { cancelled = true; };
  }, [mode, editId, shareCode, openOnLoad, attempt, router]);

  // Render sleeps: a signed-in visitor will want to save, so wake it now. The
  // id list is the cheapest signed-in read (/api/stats recounts on a cold start).
  useEffect(() => {
    if (hasAuthHint()) void getBookmarkIds();
  }, []);

  const loading = load.status === "loading";
  const saving = save.status === "saving";
  // Editing without knowing the build would overwrite it with nothing.
  const locked = loading || saving || save.status === "done"
    || (load.status === "failed" && source.mode !== "share");
  const slowLoad = useSlow(loading);
  const slowSave = useSlow(saving);

  function retryLoad() {
    setLoad({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  function edited() {
    if (save.status === "error") setSave({ status: "idle" });
  }

  function selectPart(part: Part) {
    if (!activeSlot || locked) return;
    setBuild((prev) => ({
      ...prev,
      [activeSlot]: { part, qty: prev[activeSlot]?.qty ?? 1 },
    }));
    setActiveSlot(null);
    edited();
  }

  function removePart(s: SlotKey) {
    if (locked) return;
    setBuild((prev) => ({ ...prev, [s]: null }));
    edited();
  }

  function setQty(s: SlotKey, qty: number) {
    if (locked) return;
    setBuild((prev) => {
      const entry = prev[s];
      if (!entry) return prev;
      return { ...prev, [s]: { ...entry, qty } };
    });
    edited();
  }

  function openSlot(s: SlotKey) {
    if (!locked) setActiveSlot(s);
  }

  // State alone can't stop a second submit in the same tick.
  const inFlight = useRef(false);
  const alive = useRef(true);
  const leaveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(leaveTimer.current);
    };
  }, []);

  async function handleSave() {
    if (inFlight.current || locked || partCount(build) === 0) return;
    const request = {
      buildId: editing?.id ?? null,
      name: buildNameToSave(name, editing?.name ?? null),
      slots: toSlots(build),
    };
    const finishAfterSignIn = () => {
      inFlight.current = true;
      stashPending({ kind: "build", ...request });
      router.push(signInPath("/account"));
    };
    if (!hasAuthHint()) {
      finishAfterSignIn();
      return;
    }
    inFlight.current = true;
    setSave({ status: "saving" });
    const outcome = await saveBuild(request, { createBuild, updateBuild });
    if (!alive.current) return;
    if (outcome.kind === "signed-out") {
      finishAfterSignIn();
      return;
    }
    if (outcome.kind === "error") {
      inFlight.current = false;
      setSave({ status: "error", message: outcome.message });
      return;
    }
    const replaced = outcome.kind === "created" && outcome.replaced;
    setSave({
      status: "done",
      label: outcome.kind === "updated" ? "Build overwritten" : "New entry created",
      note: replaced ? "The saved build had been deleted, so this is a new one." : null,
    });
    // Long enough to read what happened.
    leaveTimer.current = setTimeout(
      () => router.push(`/account?build=${outcome.id}`),
      replaced ? 2600 : 1100,
    );
  }

  const issues = checkCompatibility(build);

  return (
    <div className="page-bg flex flex-col min-h-screen">
      {/* A layout can't read searchParams and this page is client-rendered
          below its Suspense boundary, so noindex can only be added here for
          the parameter variants: React hoists the tag into <head>. */}
      {source.mode !== "new" && <meta name="robots" content="noindex, follow" />}
      <Navbar />
      <BuilderBar
        mode={source.mode}
        load={load}
        slow={slowLoad}
        editingName={editing?.name ?? null}
        dropped={dropped}
        empty={partCount(build) === 0}
        onRetry={retryLoad}
      />
      <main className="build-main" aria-busy={loading}>
        {/* Left column — wireframe + cards + banner */}
        <div className="build-left">
          <BuildWireframe build={build} onSlotClick={openSlot} />
          <section className="build-section-list">
            <div className="build-list-inner">
              <h2 className="build-list-title font-black mb-2">
                Component List
              </h2>
              <p className="build-list-sub text-sm mb-9">
                Click any slot to browse and select parts from the marketplace.
              </p>
              <BuildCards build={build} locked={locked} onSlotClick={openSlot} onRemove={removePart} onQtyChange={setQty} />
              <CompatibilityBanner issues={issues} />
            </div>
          </section>
          <section className="build-section-bench">
            <GameBenchmarksPanel />
          </section>
        </div>

        {/* Right column — BuildSummary, sticky on desktop / inline on mobile */}
        <div className="build-summary-wrap">
          <BuildSummary
            build={build}
            locked={locked}
            name={name}
            onNameChange={(value) => { setName(value); edited(); }}
            savedName={editing?.name ?? null}
            save={save}
            slow={slowSave}
            onSave={handleSave}
          />
        </div>
      </main>

      <PartPickerModalGate
        activeSlot={activeSlot}
        currentPart={activeSlot ? build[activeSlot]?.part ?? null : null}
        platformFilters={activeSlot ? platformFilters(build, activeSlot) : {}}
        saved={activeSlot ? pickerStates[activeSlot] : undefined}
        onStateChange={(s, state) => setPickerStates((prev) => ({ ...prev, [s]: state }))}
        onSelect={selectPart}
        onClose={() => setActiveSlot(null)}
      />
    </div>
  );
}
