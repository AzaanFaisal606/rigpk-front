"use client";

import { useRef } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { SavedBuildDetail } from "@/lib/me-api";
import { buildCaption, buildTotals, formatDay, formatRs, inSlotOrder, lastChecked } from "@/lib/saved-build";
import { SLOTS } from "@/lib/slots";
import { ChassisArt } from "./ChassisArt";
import { Delta, Panel, Thumb } from "./bits";

gsap.registerPlugin(useGSAP);

/** The modal's 3D stage, fetched as the pointer arrives so it opens with the PC in it. */
function warmStage() {
  void Promise.all([import("./PcStage"), import("./pc-rig")]).catch(() => {});
}

function Strip({ build, onOpen }: { build: SavedBuildDetail; onOpen: (id: number) => void }) {
  const t = buildTotals(build);
  const items = inSlotOrder(build.items);
  const off = SLOTS.filter((s) => !items.some((i) => i.slot === s));
  const { at } = lastChecked(build);

  return (
    <li className="acc-strip">
      <Panel className="acc-strip-a" tone="deep">
        <div className="acc-strip-art">
          <div className="acc-lab">
            <h3 className="acc-lab-t"><span>{build.name}</span></h3>
            <p className="acc-lab-c"><span>{buildCaption(build)}</span></p>
          </div>
          <ChassisArt off={off} className="acc-strip-pc" />
        </div>
      </Panel>
      <Panel className="acc-strip-b" tone="paper">
        <div className="acc-half" />
        {items.length ? (
          <div className="acc-strip-thumbs">
            {items.map((i) => <Thumb key={i.slot} src={i.thumbnail_url} category={i.category} />)}
          </div>
        ) : (
          <p className="acc-strip-none">No parts in this one yet.</p>
        )}
      </Panel>
      <Panel className="acc-strip-c" tone="bar">
        <div className="acc-strip-sum">
          <span className="acc-strip-total">{formatRs(t.now)}</span>
          <span className="acc-strip-flags">
            <Delta value={t.delta} />
            {t.oos > 0 && <span className="acc-flag">{t.oos} out of stock</span>}
          </span>
          <small>
            {t.count} of 8 parts
            <br />
            {at ? `Latest price ${formatDay(at)}` : "Not checked yet"}
          </small>
          <span className="acc-btn acc-strip-go" aria-hidden="true"><span>Open build</span></span>
        </div>
      </Panel>
      {/* One link over the whole strip: nothing inside it is interactive. */}
      <a
        className="acc-strip-hit"
        href={`/account?tab=builds&build=${build.id}`}
        aria-label={`Open ${build.name}`}
        aria-haspopup="dialog"
        data-build={build.id}
        onPointerEnter={warmStage}
        onFocus={warmStage}
        onClick={(e) => {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          onOpen(build.id);
        }}
      />
    </li>
  );
}

export default function BuildStrips({ builds, onOpen }: { builds: SavedBuildDetail[]; onOpen: (id: number) => void }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      const strips = gsap.utils.toArray<HTMLElement>(".acc-strip").slice(0, 4);
      if (!strips.length) return;
      gsap.from(strips, {
        opacity: 0, x: (i: number) => (i % 2 ? 28 : -28), duration: 0.34, stagger: 0.06,
        ease: "power3.out", clearProps: "all",
      });
    });
  }, { scope: root });

  return (
    <div ref={root}>
      {builds.length > 0 ? (
        <ul className="acc-strips">
          {builds.map((b) => <Strip key={b.id} build={b} onOpen={onOpen} />)}
        </ul>
      ) : (
        <div className="acc-empty">
          <p className="acc-empty-h">Abhi koi build nahi.</p>
          <p>Put a PC together in the builder, save it, and watch what it costs from here.</p>
        </div>
      )}
      <Link href="/build" prefetch={false} className="acc-newb">
        <Plus size={20} strokeWidth={2.8} strokeLinecap="square" aria-hidden="true" />
        New build
      </Link>
    </div>
  );
}
