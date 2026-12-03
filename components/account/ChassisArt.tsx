import { Fragment, type ReactNode } from "react";
import type { SlotKey } from "@/lib/types";

// Flat line drawing of a mid-tower, one group per builder slot. Same 960×540
// coordinates as components/PCChassis.tsx, cropped to the chassis. Strokes are
// currentColor and fills --ch-fill, so the parent picks the colours; empty
// slots are dashed and faded by the .chassis rules in globals.css.
const ORDER: SlotKey[] = ["case", "motherboard", "psu", "ssd", "cpu", "ram", "cooling", "gpu"];

const ART: Record<SlotKey, ReactNode> = {
  case: (
    <>
      <rect className="chassis-n" x="320" y="30" width="300" height="480" strokeWidth="2.6" />
      <rect className="chassis-n chassis-h" x="328" y="38" width="284" height="464" />
      <path className="chassis-n" d="M360 38h90" strokeWidth="3" />
      <circle className="chassis-n" cx="350" cy="44" r="3" />
      <rect className="chassis-n" x="460" y="40" width="34" height="5" />
      <rect className="chassis-n" x="500" y="40" width="34" height="5" />
      <rect className="chassis-x" x="335" y="510" width="40" height="10" />
      <rect className="chassis-x" x="565" y="510" width="40" height="10" />
    </>
  ),
  motherboard: (
    <>
      <rect className="chassis-n chassis-h" x="335" y="70" width="270" height="340" />
      <rect className="chassis-n" x="475" y="345" width="70" height="50" />
      <circle className="chassis-x" cx="510" cy="370" r="6" />
      <path className="chassis-n" d="M350 345h96M350 360h96M350 375h70" />
    </>
  ),
  cpu: (
    <>
      <rect className="chassis-o" x="355" y="85" width="90" height="90" />
      <circle className="chassis-n" cx="400" cy="130" r="30" />
      <circle className="chassis-n" cx="400" cy="130" r="18" />
    </>
  ),
  ram: (
    <>
      <rect className="chassis-n chassis-h" x="465" y="85" width="115" height="90" />
      <rect className="chassis-o" x="475" y="95" width="15" height="72" />
      <rect className="chassis-o" x="500" y="95" width="15" height="72" />
      <rect className="chassis-n chassis-h" x="525" y="95" width="15" height="72" />
      <rect className="chassis-n chassis-h" x="550" y="95" width="15" height="72" />
    </>
  ),
  cooling: (
    <>
      {[210, 290].map((y) => (
        <Fragment key={y}>
          <circle className="chassis-o" cx="580" cy={y} r="22" />
          {/* Spokes at 0, 60 and 120 degrees, rounded so server and client agree. */}
          <path className="chassis-n" d={`M562 ${y}h36M571 ${y - 15.6}l18 31.2M589 ${y - 15.6}l-18 31.2`} />
          <circle className="chassis-x" cx="580" cy={y} r="5" />
        </Fragment>
      ))}
    </>
  ),
  gpu: (
    <>
      <rect className="chassis-o" x="340" y="235" width="215" height="55" />
      {[378, 448, 518].map((x) => (
        <Fragment key={x}>
          <circle className="chassis-n" cx={x} cy="262" r="20" />
          <circle className="chassis-x" cx={x} cy="262" r="7" />
        </Fragment>
      ))}
    </>
  ),
  ssd: (
    <>
      <rect className="chassis-o" x="345" y="308" width="190" height="22" />
      <rect className="chassis-x" x="353" y="314" width="8" height="10" />
      <path className="chassis-n" d="M368 319h160" />
    </>
  ),
  psu: (
    <>
      <rect className="chassis-o" x="325" y="420" width="290" height="70" />
      <circle className="chassis-n" cx="375" cy="455" r="26" />
      <path className="chassis-n" d="M360 435v40M368 435v40M376 435v40M384 435v40M392 435v40M470 446h110M470 462h80" />
    </>
  ),
};

export function ChassisArt({ off, className }: { off: SlotKey[]; className?: string }) {
  return (
    <svg
      className={className ? `chassis ${className}` : "chassis"}
      viewBox="314 24 312 500"
      aria-hidden="true"
    >
      {ORDER.map((slot) => (
        <g key={slot} data-off={off.includes(slot) || undefined}>
          {ART[slot]}
        </g>
      ))}
    </svg>
  );
}

export default ChassisArt;
