import dynamic from "next/dynamic";
import { DEFAULT_AVATAR, isAvatarId } from "@/lib/profile";

// The navbar is on every page, so it ships only the mouse.
const AvatarArt = dynamic(() => import("./AvatarArt"), { ssr: false });

/** The logo's mouse: the default. */
function Mouse() {
  return (
    <g transform="scale(0.860) translate(3.77 4.23) rotate(-14) scale(1.22)">
      <path d="M0-15C0-22-8-20-10-24" />
      <rect x="-9" y="-15" width="18" height="30" rx="9" />
      <path d="M-9-2H9M0-15v13" />
      <circle cx="0" cy="-8.5" r="1.2" className="av-w" />
    </g>
  );
}

interface Props {
  /** The account's avatar; unknown or missing shows the default. */
  id?: string | null;
  /** Width and height in px. Left out, the avatar fills its box. */
  size?: number;
  className?: string;
}

/** Round maroon avatar. Decorative: whoever wraps it names it. */
export default function Avatar({ id, size, className }: Props) {
  const known = isAvatarId(id) ? id : DEFAULT_AVATAR;
  return (
    <svg
      className={className ? `avatar-disc ${className}` : "avatar-disc"}
      width={size}
      height={size}
      viewBox="-32 -32 64 64"
      aria-hidden="true"
      focusable="false"
    >
      <circle r="32" className="avatar-fill" />
      <g className="avatar-glyph">{known === "mouse" ? <Mouse /> : <AvatarArt id={known} />}</g>
    </svg>
  );
}
