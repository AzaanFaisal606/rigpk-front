"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import ModalBackdrop from "@/components/ui/ModalBackdrop";
import { BUILD_NAME_LIMIT } from "@/lib/builder";
import type { SavedBuildDetail, SavedBuildItemWithCurrent } from "@/lib/me-api";
import type { SlotKey } from "@/lib/types";
import BuildFooter from "./BuildFooter";
import BuildPartPopup from "./BuildPartPopup";
import InlineEdit from "./InlineEdit";
import PriceList from "./PriceList";
import type { useBuildChecks } from "./useBuildChecks";

// three.js loads with the stage, only once a build is opened or about to be.
const PcStage = dynamic(() => import("./PcStage").then((m) => m.PcStage), {
  ssr: false,
  loading: () => <div className="bm-stage-wait" />,
});

export type BuildLookup =
  | { state: "loading" }
  | { state: "error"; status: number }
  | { state: "missing" }
  | { state: "found"; build: SavedBuildDetail };

interface Props {
  openId: number | null;
  lookup: BuildLookup;
  slow: boolean;
  checks: ReturnType<typeof useBuildChecks>;
  note: { id: number; text: string } | null;
  onNoteSeen: () => void;
  onRetry: () => void;
  onClose: () => void;
  onRename: (build: SavedBuildDetail, name: string) => Promise<boolean>;
  onDelete: (build: SavedBuildDetail) => void;
}

/** Keeps the modal mounted through its exit, and the last build on screen while it leaves. */
export default function BuildModal(props: Props) {
  const { openId, lookup } = props;
  const [shown, setShown] = useState(openId);
  const [last, setLast] = useState<SavedBuildDetail | null>(null);
  if (openId !== null && openId !== shown) {
    setShown(openId);
    setLast(null);
  }
  if (openId !== null && lookup.state === "found" && lookup.build !== last) setLast(lookup.build);

  const onGone = useCallback(() => setShown(null), []);
  if (shown === null || typeof document === "undefined") return null;
  return createPortal(
    <Overlay
      key={shown}
      {...props}
      id={shown}
      lookup={openId === null && last ? { state: "found", build: last } : lookup}
      onGone={onGone}
    />,
    document.body,
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])';

/** The part popup sits on top and handles its own keys. */
const popupOpen = () => document.querySelector(".pdm-backdrop") !== null;

function Overlay({
  id, openId, lookup, slow, checks, note, onNoteSeen, onRetry, onClose, onRename, onDelete, onGone,
}: Props & { id: number; onGone: () => void }) {
  const router = useRouter();
  const overlay = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const leaving = useRef<Animation[]>([]);
  const open = openId !== null;
  const build = lookup.state === "found" ? lookup.build : null;

  // ── enter and exit. Web Animations rather than GSAP: they run off the main
  // thread, so they stay smooth while the 3D stage loads. The frame rises along
  // the site's lean.
  useLayoutEffect(() => {
    const sheet = overlay.current;
    const frame = dialog.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!sheet || !frame || still) {
      if (!open) onGone();
      return;
    }
    if (open) {
      // Reopened on its way out: it turns back from wherever it is.
      const out = leaving.current;
      leaving.current = [];
      if (out.length > 0) {
        for (const a of out) {
          a.onfinish = () => a.cancel();
          a.reverse();
        }
        return;
      }
      // No forwards fill: a held transform would be a containing block.
      sheet.animate({ opacity: [0, 1] }, { duration: 360, easing: "cubic-bezier(0.3, 0, 0.4, 1)", fill: "backwards" });
      frame.animate(
        { transform: ["translate(-10px, 72px)", "none"] },
        { duration: 780, easing: "cubic-bezier(0.25, 0.5, 0.25, 1)", fill: "backwards" },
      );
      return;
    }
    // From wherever the entrance has got to.
    const fade = sheet.animate({ opacity: 0 }, { duration: 240, easing: "ease-in", fill: "forwards" });
    const drop = frame.animate(
      { transform: "translate(-5px, 34px)" },
      { duration: 240, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)", fill: "forwards" },
    );
    fade.onfinish = onGone;
    leaving.current = [fade, drop];
  }, [open, onGone]);

  // ── the check's stamps last as long as this opening of the modal
  const { settle } = checks;
  useEffect(() => {
    settle(id);
    return () => settle(id);
  }, [id, settle]);

  // ── note ("New entry created") is for this opening only
  const seen = useRef(onNoteSeen);
  useEffect(() => {
    seen.current = onNoteSeen;
  });
  useEffect(() => {
    if (!open) seen.current();
  }, [open]);

  // ── focus, scroll lock
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      // Opened by URL there is no opener: the build's own strip is the next best.
      const back = opener && opener !== document.body && opener.isConnected
        ? opener
        : document.querySelector<HTMLElement>(`[data-build="${id}"]`);
      back?.focus({ preventScroll: true });
    };
  }, [id]);

  // ── keys. Capture phase, so this reads the page before the part popup's own
  // handler closes it: one Esc, one layer.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (popupOpen()) return;
      const target = e.target instanceof Element ? e.target : null;
      if (e.key === "Escape") {
        if (e.isComposing || target?.closest("[data-inline-edit]")) return;
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialog.current) return;
      const stops = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
        .filter((el) => el.getClientRects().length > 0);
      if (stops.length === 0) {
        e.preventDefault();
        return;
      }
      const at = document.activeElement;
      const inside = dialog.current.contains(at);
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (!inside || at === edge || (e.shiftKey && at === dialog.current)) {
        e.preventDefault();
        (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  // ── part popups
  const openers = useRef(new Map<string, () => void>());
  const register = useCallback((slot: string, fn: (() => void) | null) => {
    if (fn) openers.current.set(slot, fn);
    else openers.current.delete(slot);
  }, []);
  // On phones the popup hides everything else on the page, and some browsers
  // forget a hidden box's scroll position: put it back when the popup is gone.
  const onPart = useCallback((item: SavedBuildItemWithCurrent) => {
    const box = overlay.current;
    const top = box?.scrollTop ?? 0;
    openers.current.get(item.slot)?.();
    const watch = new MutationObserver(() => {
      if (popupOpen()) return;
      watch.disconnect();
      setTimeout(() => { if (box && box.scrollTop !== top) box.scrollTop = top; }, 60);
    });
    // Starts after the popup is in, so its own arrival isn't read as its exit.
    setTimeout(() => {
      if (popupOpen()) watch.observe(document.body, { childList: true });
    }, 120);
  }, []);
  const onEmpty = useCallback((slot: SlotKey) => {
    router.push(`/build?edit=${id}&slot=${slot}`);
  }, [router, id]);

  return (
    <>
      <ModalBackdrop ref={overlay} className="bm-overlay" inert={!open} onClose={onClose}>
        <div className="bm-in">
          <div
            ref={dialog}
            className="bm-metal"
            role="dialog"
            aria-modal="true"
            aria-label={build ? `Saved build: ${build.name}` : "Saved build"}
            tabIndex={-1}
          >
            <div className="bm-bezel">
              <header className="bm-top">
                {build ? (
                  <h2 className="bm-title">
                    <InlineEdit
                      value={build.name}
                      limit={BUILD_NAME_LIMIT}
                      label="build name"
                      onSave={(name) => onRename(build, name)}
                    />
                  </h2>
                ) : (
                  <h2 className="bm-title">{lookup.state === "loading" ? "Opening build" : "Build"}</h2>
                )}
                {note && note.id === id && <p className="bm-saved" role="status"><span>{note.text}</span></p>}
                <button ref={closeBtn} type="button" className="bm-close" onClick={onClose} aria-label="Close build">
                  <X size={18} strokeWidth={3} strokeLinecap="square" aria-hidden="true" />
                </button>
              </header>
              {build ? (
                <>
                  <div className="bm-stage"><PcStage items={build.items} onPart={onPart} onEmpty={onEmpty} /></div>
                  <div className="bm-paper">
                    <PriceList
                      build={build}
                      run={checks.runs[id]}
                      error={checks.errors[id] ?? ""}
                      cooldownEnd={checks.cool[id]}
                      onCheck={() => void checks.start(build)}
                    />
                    <BuildFooter build={build} onDelete={() => onDelete(build)} />
                  </div>
                </>
              ) : (
                <Notice lookup={lookup} slow={slow} onRetry={onRetry} onClose={onClose} />
              )}
              <span className="bm-sheen" aria-hidden="true" />
            </div>
          </div>
        </div>
      </ModalBackdrop>
      {open && build?.items.map((item) => (
        <BuildPartPopup key={`${item.slot}-${item.part_id}`} item={item} register={register} />
      ))}
    </>
  );
}

function Notice({ lookup, slow, onRetry, onClose }: {
  lookup: BuildLookup;
  slow: boolean;
  onRetry: () => void;
  onClose: () => void;
}) {
  if (lookup.state === "loading") {
    return (
      <div className="bm-notice" role="status">
        <p className="bm-notice-h">Opening your build…</p>
        {slow && <p>Waking the server up… this can take a minute.</p>}
      </div>
    );
  }
  if (lookup.state === "error") {
    return (
      <div className="bm-notice" role="alert">
        <p className="bm-notice-h">Couldn&apos;t load this build.</p>
        <p>{lookup.status === 401 ? "Your sign-in couldn't be confirmed." : "The server didn't answer properly."}</p>
        <button type="button" className="acc-btn acc-btn--p" onClick={onRetry}><span>Retry</span></button>
      </div>
    );
  }
  return (
    <div className="bm-notice" role="alert">
      <p className="bm-notice-h">This build isn&apos;t here.</p>
      <p>It was deleted, or the link belongs to another account.</p>
      <button type="button" className="acc-btn acc-btn--p" onClick={onClose}><span>Back to your builds</span></button>
    </div>
  );
}
