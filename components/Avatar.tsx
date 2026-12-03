import { isAvatarId, type AvatarId } from "@/lib/profile";

/** The logo's mouse, as an outline. The only avatar until there is a picker. */
function Mouse() {
  return (
    <>
      <rect x="-9" y="-15" width="18" height="30" rx="9" />
      <path d="M-9-2H9M0-15v13" />
      <path d="M0-15C0-22-8-20-10-24" />
      <circle cx="0" cy="-8.5" r="1.2" fill="currentColor" />
    </>
  );
}

const GLYPHS: Record<AvatarId, () => React.ReactElement> = { mouse: Mouse };

interface Props {
  /** The account's avatar; unknown or missing shows the default. */
  id?: string | null;
  /** Width and height in px. Left out, the avatar fills its box. */
  size?: number;
  className?: string;
}

/** Round maroon avatar. Decorative: whoever wraps it names it. */
export default function Avatar({ id, size, className }: Props) {
  const Glyph = GLYPHS[isAvatarId(id) ? id : "mouse"];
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
      <g className="avatar-glyph" transform="translate(0 4) rotate(-14) scale(0.92)">
        <Glyph />
      </g>
    </svg>
  );
}
