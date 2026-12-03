"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/lib/auth-client";
import { bookmarkStore } from "@/lib/bookmarks";
import { deleteBuild, renameBuild, type BookmarkedPart, type SavedBuildDetail } from "@/lib/me-api";
import { currentPath, signInPath } from "@/lib/next-path";
import { buildTotals } from "@/lib/saved-build";
import AccountHero from "./AccountHero";
import AccountSkeleton, { LedgerSkeleton, StripsSkeleton } from "./AccountSkeleton";
import { InkFilter, LoadFailed } from "./bits";
import BuildModal, { type BuildLookup } from "./BuildModal";
import BuildStrips from "./BuildStrips";
import FolderTabs from "./FolderTabs";
import Ledger from "./Ledger";
import PendingBuildNote from "./PendingBuildNote";
import { useAccountData } from "./useAccountData";
import { useAccountUrl } from "./useAccountUrl";
import { useBuildChecks } from "./useBuildChecks";
import { usePendingBuild } from "./usePendingBuild";

const NO_PARTS: BookmarkedPart[] = [];

/** Which of these parts are still bookmarked, live from the bookmark store. */
function useSavedIds(parts: BookmarkedPart[]): ReadonlySet<number> {
  const key = useSyncExternalStore(
    bookmarkStore.subscribe,
    () => parts.filter((p) => bookmarkStore.isSaved(p.id)).map((p) => p.id).join(),
    () => "",
  );
  return new Set(key ? key.split(",").map(Number) : []);
}

export default function AccountPage() {
  const router = useRouter();
  const auth = useAuthSession();
  const signedIn = auth.status === "signed-in";
  const { tab, buildId, setTab, openBuild, closeBuild } = useAccountUrl();
  const data = useAccountData(signedIn);
  const { builds, parts } = data;
  const [notice, setNotice] = useState<string | null>(null);
  const [saveNote, setSaveNote] = useState<{ id: number; text: string } | null>(null);
  // Signing out on purpose goes home, not to the sign-in page.
  const leaving = useRef(false);
  const markLeaving = useCallback((on: boolean) => {
    leaving.current = on;
  }, []);

  useEffect(() => {
    if (auth.status === "signed-out" && !leaving.current) router.replace(signInPath(currentPath()));
  }, [auth.status, router]);

  const checks = useBuildChecks({ openId: buildId, onResult: data.applyCheck, onGone: data.dropBuild });

  const { upsertBuild } = data;
  const onPendingSaved = useCallback((build: SavedBuildDetail, text: string) => {
    upsertBuild(build);
    setSaveNote({ id: build.id, text });
    openBuild(build.id, "replace");
  }, [upsertBuild, openBuild]);
  const { pending, retry, discard } = usePendingBuild(signedIn, onPendingSaved);

  const partList = parts.state === "ready" ? parts.data : NO_PARTS;
  const savedIds = useSavedIds(partList);

  async function remove(build: SavedBuildDetail) {
    const list = builds.state === "ready" ? builds.data : [];
    const index = list.findIndex((b) => b.id === build.id);
    setNotice(null);
    data.dropBuild(build.id);
    closeBuild();
    const res = await deleteBuild(build.id);
    // 404: it was already gone, which is what they asked for.
    if (!res.ok && res.status !== 404) {
      data.restoreBuild(build, Math.max(0, index));
      setNotice(`Couldn't delete ${build.name}. It's back in your list.`);
    }
  }

  async function rename(build: SavedBuildDetail, name: string): Promise<boolean> {
    const was = build.name;
    data.setName(build.id, name);
    const res = await renameBuild(build.id, name);
    if (res.ok) return true;
    if (res.status === 404) data.dropBuild(build.id);
    else data.setName(build.id, was);
    return false;
  }

  if (!signedIn) return <AccountSkeleton />;

  const buildList = builds.state === "ready" ? builds.data : [];
  const counts = {
    parts: parts.state === "ready" ? savedIds.size : null,
    builds: builds.state === "ready" ? buildList.length : null,
  };
  const found = buildList.find((b) => b.id === buildId) ?? null;
  const lookup: BuildLookup = found
    ? { state: "found", build: found }
    : builds.state === "ready" ? { state: "missing" } : builds;
  const busy = tab === "parts" ? parts.state === "loading" : builds.state === "loading";

  return (
    <div className="acc-page">
      <InkFilter />
      <div className="acc-wrap">
        <AccountHero
          user={auth.session.user}
          parts={counts.parts}
          builds={counts.builds}
          value={builds.state === "ready" ? buildList.reduce((sum, b) => sum + buildTotals(b).now, 0) : null}
          onLeave={markLeaving}
        />
        <FolderTabs tab={tab} counts={counts} onTab={setTab} />
      </div>
      <div
        className="acc-board"
        role="tabpanel"
        id="acc-panel"
        aria-labelledby={`acc-tab-${tab}`}
        aria-busy={busy}
      >
        <div className="acc-wrap">
          <PendingBuildNote pending={pending} onRetry={retry} onDiscard={discard} />
          {notice && <p className="acc-note acc-note--bad" role="alert">{notice}</p>}
          {busy && (
            <p className="acc-wake" role="status">
              {data.slow ? "Waking the server up… this can take a minute." : <span className="acc-sr">Loading</span>}
            </p>
          )}
          {tab === "parts" ? (
            parts.state === "loading" ? <LedgerSkeleton />
            : parts.state === "error" ? <LoadFailed what="saved parts" status={parts.status} onRetry={data.retryParts} />
            : <Ledger parts={parts.data} savedIds={savedIds} />
          ) : (
            builds.state === "loading" ? <StripsSkeleton />
            : builds.state === "error" ? <LoadFailed what="saved builds" status={builds.status} onRetry={data.retryBuilds} />
            : <BuildStrips builds={buildList} onOpen={openBuild} />
          )}
        </div>
      </div>
      <BuildModal
        openId={buildId}
        lookup={lookup}
        slow={data.slow}
        checks={checks}
        note={saveNote}
        onNoteSeen={() => setSaveNote(null)}
        onRetry={data.retryBuilds}
        onClose={closeBuild}
        onRename={rename}
        onDelete={remove}
      />
    </div>
  );
}
