"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import localFont from "next/font/local";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Pencil } from "lucide-react";
import Avatar from "@/components/Avatar";
import DiagLines from "@/components/DiagLines";
import { updateProfile, type SessionUser } from "@/lib/auth-client";
import {
  DEFAULT_STATUS, NAME_LIMIT, NAME_LINES, STATUS_LIMIT, displayNameOf, dotLine, fitName, statusLineOf, type NameBox,
} from "@/lib/profile";
import { formatLakh } from "@/lib/saved-build";
import AccountActions from "./AccountActions";
import InlineEdit from "./InlineEdit";
import { Panel } from "./bits";
import { offsetIn } from "./offset";

gsap.registerPlugin(useGSAP);

const AvatarPicker = dynamic(() => import("./AvatarPicker"), { ssr: false });

// The caret and the selection are as tall as the face says it is, and Heros
// says 1.43em. Same file, trimmed to its letters. The two overrides differ by
// what the originals do (1.125 and 0.307), so the baseline stays put.
const nameFace = localFont({
  src: [{ path: "../../app/fonts/heros-bold.woff2", weight: "700", style: "normal" }],
  variable: "--font-heros-name",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "ascent-override", value: "84%" },
    { prop: "descent-override", value: "2.2%" },
    { prop: "line-gap-override", value: "0%" },
  ],
});

let pen: CanvasRenderingContext2D | null = null;

/** Measures the name's face in ems, as the CSS sets it: bold, lowercase, -0.06em tracking. */
function emMeter(font: string): (text: string) => number {
  const seen = new Map<string, number>();
  return (text) => {
    let w = seen.get(text);
    if (w === undefined) {
      pen ??= document.createElement("canvas").getContext("2d");
      const n = Array.from(text).length;
      if (pen) {
        pen.font = `700 200px ${font}`;
        pen.textRendering = "geometricPrecision";
        w = pen.measureText(text.toLowerCase()).width / 200 - 0.06 * n;
      } else w = 0.6 * n;
      seen.set(text, w);
    }
    return w;
  };
}

/** Where the name may go, measured. `em` is new whenever the font might be. */
interface Room { box: NameBox; em: (text: string) => number }

/** Status lines too tall for their place are set smaller, in these steps. */
const BUBBLE_STEPS = ["1", "0.9", "0.8", "0.7", "0.6", "0.5"];

interface Props {
  user: SessionUser;
  /** Null while loading or after a failure: the number isn't known, so it isn't shown as 0. */
  parts: number | null;
  builds: number | null;
  value: number | null;
  onLeave: (leaving: boolean) => void;
}

function Stat({ value, label }: { value: string | null; label: string }) {
  return (
    <div className="acc-stat">
      {value === null ? <b className="acc-stat-wait" aria-label="Not loaded" /> : <b>{value}</b>}
      <span>{label}</span>
    </div>
  );
}

export default function AccountHero({ user, parts, builds, value, onLeave }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const ava = useRef<HTMLDivElement>(null);
  const font = useRef<{ face: string; em: (text: string) => number } | null>(null);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [typedStatus, setTypedStatus] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
  const name = displayNameOf(user);
  const status = statusLineOf(user);
  const fallbackName = displayNameOf({ name: user.name });

  // The bubble and the avatar share the name's panel. Their places are
  // measured, and the name gets what's left.
  const measure = useCallback(() => {
    const hero = root.current;
    const h1 = heading.current;
    const bub = bubble.current;
    const face = ava.current;
    const panel = h1?.offsetParent;
    if (!hero || !h1 || !bub || !face || !(panel instanceof HTMLElement)) return;
    const css = getComputedStyle(hero);
    const tallest = parseFloat(css.getPropertyValue("--bubble-max"));
    for (const k of BUBBLE_STEPS) {
      bub.style.setProperty("--k", k);
      if (bub.offsetHeight <= tallest) break;
    }
    const at = offsetIn(h1, hero);
    const b = offsetIn(bub, hero);
    const left = Math.min(b.x, offsetIn(face, hero).x);
    const { fontFamily } = getComputedStyle(h1);
    if (font.current?.face !== fontFamily) font.current = { face: fontFamily, em: emMeter(fontFamily) };
    setRoom({
      em: font.current.em,
      box: {
        width: h1.offsetWidth,
        height: panel.offsetHeight - h1.offsetTop - parseFloat(css.getPropertyValue("--name-foot")),
        side: { top: Math.max(0, b.y - at.y - 12), width: Math.max(0, left - at.x - 20) },
        max: parseFloat(css.getPropertyValue("--name-max")),
      },
    });
  }, []);

  useLayoutEffect(measure, [measure, status, typedStatus]);

  useEffect(() => {
    const hero = root.current;
    if (!hero) return;
    const ro = new ResizeObserver(measure);
    ro.observe(hero);
    let live = true;
    document.fonts?.ready.then(() => {
      if (!live) return;
      font.current = null;
      measure();
    });
    return () => {
      live = false;
      ro.disconnect();
    };
  }, [measure]);

  const shownName = typedName === null ? name : typedName.trim() ? typedName : fallbackName;
  const fit = useMemo(() => (room ? fitName(shownName, room.em, room.box) : null), [room, shownName]);
  const drawName = (text: string) => {
    const lines = fit?.lines ?? text.split("\n");
    const dot = dotLine(lines);
    return lines.map((line, i) => (
      <span key={i} className="acc-name-line">
        {line || "\u200b"}
        {i === dot && <em>.</em>}
      </span>
    ));
  };
  const size = fit && ({ "--name-size": `${fit.size}px`, "--name-w": `${fit.width}px` } as React.CSSProperties);

  // Plays once. Everything starts from its resting place, so with no
  // JavaScript motion the hero is simply there.
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(".acc-hero-a", { xPercent: -7, opacity: 0, duration: 0.5 }, 0)
        .from(".acc-hero-b", { xPercent: 12, opacity: 0, duration: 0.5 }, 0.08)
        .from(".acc-name--front .acc-name-line", { y: 46, opacity: 0, duration: 0.46, stagger: 0.07 }, 0.2)
        .from(".acc-ava", { scale: 0.4, rotation: -22, opacity: 0, duration: 0.6, ease: "back.out(1.9)" }, 0.34)
        .from(".acc-bubble", { scale: 0.2, opacity: 0, duration: 0.44, ease: "back.out(2.2)" }, 0.6)
        .from(".acc-stat", { y: 18, opacity: 0, duration: 0.34, stagger: 0.07 }, 0.36);
    });
  }, { scope: root });

  return (
    <div ref={root} className={`acc-hero ${nameFace.variable}`} style={size ?? undefined}>
      <div className="acc-hero-row">
        <Panel className="acc-hero-a" tone="paper">
          <div className="acc-half" />
          <DiagLines />
          <div className="acc-name acc-name--aura" aria-hidden="true">
            {drawName(shownName)}
          </div>
          <h1 ref={heading} className="acc-name acc-name--front">
            <InlineEdit
              value={name}
              limit={NAME_LIMIT}
              lines={NAME_LINES}
              label="name"
              whenEmpty={fallbackName}
              render={drawName}
              onText={setTypedName}
              onSave={async (v) => (await updateProfile({ displayName: v })).ok}
            />
          </h1>
          <AccountActions onLeave={onLeave} />
        </Panel>
        <Panel className="acc-hero-b" tone="maroon">
          <div className="acc-maroon" />
          <div className="acc-stats">
            <Stat value={parts === null ? null : String(parts)} label={parts === 1 ? "part saved" : "parts saved"} />
            <Stat value={builds === null ? null : String(builds)} label={builds === 1 ? "build saved" : "builds saved"} />
            <Stat value={value === null ? null : formatLakh(value)} label="waiting on salary" />
          </div>
        </Panel>
      </div>
      <div ref={bubble} className="acc-bubble">
        <span className="acc-bubble-in">
          <InlineEdit
            value={status}
            limit={STATUS_LIMIT}
            label="status line"
            whenEmpty={DEFAULT_STATUS}
            className="acc-edit--status"
            onText={setTypedStatus}
            onSave={async (v) => (await updateProfile({ statusLine: v })).ok}
          />
        </span>
      </div>
      <div ref={ava} className="acc-ava">
        <span className="acc-ava-shade" />
        <button
          type="button"
          className="acc-ava-btn"
          onClick={() => setPicking(true)}
          aria-label="Change avatar"
          aria-haspopup="dialog"
        >
          <Avatar id={user.avatar} className="acc-ava-disc" />
          <Pencil className="acc-edit-pen" strokeWidth={2.4} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />
        </button>
      </div>
      {picking && <AvatarPicker current={user.avatar} onClose={closePicker} />}
    </div>
  );
}
