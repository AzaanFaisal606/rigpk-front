"use client";

import { useState } from "react";
import {
  Box, CircuitBoard, Cpu, Database, HardDrive, MemoryStick, Monitor, MonitorPlay,
  TrendingDown, TrendingUp, Wind, Zap,
} from "lucide-react";
import { isSafeHref } from "@/lib/safe-url";
import { DELTA_MIN, formatPct } from "@/lib/saved-build";

const ICONS: Record<string, React.ElementType> = {
  gpu: MonitorPlay, cpu: Cpu, ram: MemoryStick, ssd: Database, hdd: HardDrive, psu: Zap,
  case: Box, motherboard: CircuitBoard, cooling: Wind, monitor: Monitor,
};

/** Retailer picture in a white well; the category's icon when there isn't one or it won't load. */
export function Thumb({ src, category }: { src: string | null; category: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const Icon = ICONS[category] ?? Box;
  return (
    <span className="acc-well">
      {src && isSafeHref(src) && broken !== src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setBroken(src)}
        />
      ) : (
        <Icon className="acc-well-icon" aria-hidden="true" />
      )}
    </span>
  );
}

/** Price movement since saving. Cheaper is green. Nothing below 0.05%. */
export function Delta({ value }: { value: number | null }) {
  if (value === null || Math.abs(value) < DELTA_MIN) return null;
  const up = value > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`acc-delta acc-delta--${up ? "up" : "down"}`}>
      <span className="acc-delta-in">
        <Icon size={13} strokeWidth={2.4} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />
        <span className="acc-sr">{up ? "up" : "down"} </span>
        {formatPct(value)}
        <span className="acc-sr"> since saved</span>
      </span>
    </span>
  );
}

/** Every stamp is the same box at the same tilt; only the ink differs. */
export function Stamp({ tone, children, sub }: {
  tone: "up" | "down" | "oos" | "back";
  children: React.ReactNode;
  sub?: string;
}) {
  return (
    <span className={`acc-stamp acc-stamp--${tone}`}>
      <span className="acc-stamp-ring" aria-hidden="true" />
      <span className="acc-stamp-ink">
        {children}
        {sub && <small>{sub}</small>}
      </span>
    </span>
  );
}

/** The ink texture stamps are printed with. One per page. */
export function InkFilter() {
  return (
    <svg width="0" height="0" className="acc-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="acc-ink" x="-6%" y="-12%" width="112%" height="124%">
          <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4 3.45" result="m" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.1" result="d" />
          <feComposite in="d" in2="m" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}

/** A comic panel cut by slanted gutters. The corner offsets come from the class. */
export function Panel({ className, tone, children }: {
  className: string;
  tone: "paper" | "maroon" | "deep" | "bar";
  children: React.ReactNode;
}) {
  return (
    <div className={`acc-px ${className}`}>
      <i className="acc-px-shadow" />
      <i className="acc-px-ink" />
      <div className={`acc-px-body acc-px-body--${tone}`}>{children}</div>
    </div>
  );
}

/** One failed load, with a way out. */
export function LoadFailed({ what, status, onRetry }: { what: string; status: number; onRetry: () => void }) {
  return (
    <div className="acc-note acc-note--bad" role="alert">
      <p>
        {status === 401
          ? "Your sign-in couldn't be confirmed."
          : `Couldn't load your ${what}. ${status === 0 ? "The server didn't answer." : "The server had a problem."}`}
      </p>
      <button type="button" className="acc-btn" onClick={onRetry}>
        <span>Retry</span>
      </button>
    </div>
  );
}
