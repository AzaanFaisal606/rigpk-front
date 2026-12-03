/**
 * What a visitor can change about their profile. Dependency-free: the auth
 * server (lib/auth.ts) cleans with the same functions the client reads with.
 */
export const NAME_LIMIT = 28;
/** A name is laid out by its owner, on up to this many lines. */
export const NAME_LINES = 3;
export const STATUS_LIMIT = 40;
export const DEFAULT_STATUS = "salary aanay do.";

/** The avatars that exist, with their names. Anything else is refused on write and ignored on read. */
export const AVATARS = {
  mouse: "Mouse",
  gpu: "Toasty GPU",
  crt: "Cool CRT",
  cpu: "All-seeing CPU",
  tower: "Overclocked tower",
  paste: "Thermal paste",
  phone: "Brick phone",
  ghost: "Ghost gamer",
  cat: "Headset cat",
  owl: "Night owl",
  markhor: "Markhor",
  ufo: "PC abduction",
  astronaut: "Astronaut",
  chai: "Power chai",
  rickshaw: "Rickshaw",
  "jingle-truck": "Jingle truck",
  patang: "LAN patang",
  cricket: "Fireball",
  "load-shedding": "Load-shedding",
  samosa: "Samosa",
} as const;
export type AvatarId = keyof typeof AVATARS;
export const AVATAR_IDS = Object.keys(AVATARS) as AvatarId[];
export const DEFAULT_AVATAR: AvatarId = "mouse";

export interface ProfileUser {
  name?: string | null;
  displayName?: string | null;
  statusLine?: string | null;
  avatar?: string | null;
}

// Control characters, plus the invisible ones that reorder or break a line.
const UNSAFE = new RegExp("[\\p{Cc}\\u200b\\u200e\\u200f\\u2028-\\u202e\\u2060-\\u2069\\ufeff]", "gu");

/** One line of plain text, at most `limit` characters (code points, so no split emoji). */
export function cleanLine(value: string, limit: number): string {
  const line = value.normalize("NFC").replace(/\s+/g, " ").replace(UNSAFE, "").trim();
  return Array.from(line).slice(0, limit).join("").trim();
}

/** Plain text on up to `lines` lines. Blank lines go; lines past the last join it. */
export function cleanLines(value: string, limit: number, lines: number): string {
  const rows = value.split(/\r\n?|\n/).map((row) => cleanLine(row, limit)).filter(Boolean);
  const kept = [...rows.slice(0, lines - 1), rows.slice(lines - 1).join(" ")].filter(Boolean).join("\n");
  return Array.from(kept).slice(0, limit).join("").trim();
}

export function isAvatarId(value: unknown): value is AvatarId {
  return (AVATAR_IDS as readonly unknown[]).includes(value);
}

/** Their chosen name, else the first word of the account's name. */
export function displayNameOf(user: ProfileUser): string {
  const chosen = cleanLines(user.displayName ?? "", NAME_LIMIT, NAME_LINES);
  if (chosen) return chosen;
  return cleanLine((user.name ?? "").trim().split(/\s+/)[0] ?? "", NAME_LIMIT) || "Builder";
}

export function statusLineOf(user: ProfileUser): string {
  return cleanLine(user.statusLine ?? "", STATUS_LIMIT) || DEFAULT_STATUS;
}

/** The name's line height, as in the CSS, and how far a descender hangs below the last line. */
const LINE = 0.88;
const DROP = 0.1;
/** Lines stay as typed down to this share of the largest size, then they wrap. */
const FLOOR = 0.5;
/** Two widths this close (in ems) could wrap either way. */
const CLOSE = 0.03;

/** The room a name has, in px. */
export interface NameBox {
  width: number;
  height: number;
  /** From `top` down the speech bubble and the avatar share the row: lines get only `width`. */
  side: { top: number; width: number };
  max: number;
}

export interface NameFit {
  lines: string[];
  /** Type size, px. */
  size: number;
  /** The width at which the name wraps into exactly these lines, px. */
  width: number;
}

/**
 * Sets a name as big as its box allows, on the lines it was typed on. Only a
 * name that would come out small wraps further, and only where a plain text
 * field this wide would wrap it too, so the field the name is typed in matches
 * the name as drawn. `em` measures text in ems; the last line with text
 * carries the dot.
 */
export function fitName(name: string, em: (text: string) => number, box: NameBox): NameFit {
  const typed = name.split("\n").map((row) => row.trim().split(/\s+/));
  let end = typed.length - 1;
  while (end > 0 && typed[end][0] === "") end--;
  const text = (p: number, from: number, to: number) => typed[p].slice(from, to + 1).join(" ");
  const span = (p: number, from: number, to: number) =>
    em(text(p, from, to) + (p === end && to === typed[p].length - 1 ? "." : ""));

  const widths = new Set<number>();
  typed.forEach((words, p) => {
    for (let i = 0; i < words.length; i++) for (let j = i; j < words.length; j++) widths.add(span(p, i, j));
  });

  let best: NameFit | null = null;
  const floor = box.max * FLOOR;
  // Widest first: of two equal fits, the one with fewer lines wins.
  for (const limit of [...widths].sort((x, y) => y - x)) {
    const rows: { p: number; from: number; to: number }[] = [];
    typed.forEach((words, p) => words.forEach((_, i) => {
      const row = rows[rows.length - 1];
      if (row?.p === p && span(p, row.from, i) <= limit) row.to = i;
      else rows.push({ p, from: i, to: i });
    }));
    // As typed is always allowed, so there is always a fit.
    const wraps = rows.length > typed.length;
    if (wraps && rows.length > NAME_LINES) continue;
    const ems = rows.map(({ p, from, to }) => span(p, from, to));
    const widest = Math.max(...ems);
    const ambiguous = rows.some(({ p, from, to }, i) =>
      rows[i + 1]?.p === p && em(text(p, from, to + 1)) <= widest + CLOSE);
    if (ambiguous) continue;
    let size = Math.min(box.max, box.height / (rows.length * LINE + DROP));
    ems.forEach((w, i) => {
      const above = box.side.top / ((i + 1) * LINE + DROP);
      size = Math.min(size, box.width / w, Math.max(above, box.side.width / w));
    });
    if (best && (size <= best.size || (best.size >= floor && rows.length > best.lines.length))) continue;
    best = {
      lines: rows.map(({ p, from, to }) => text(p, from, to)),
      size: Math.max(1, Math.floor(size * 10) / 10),
      width: 0,
    };
    best.width = (widest + CLOSE / 2) * best.size;
  }
  return best as NameFit;
}

/** The line that ends with the dot: the last one with text. */
export function dotLine(lines: string[]): number {
  let i = lines.length - 1;
  while (i > 0 && !lines[i].trim()) i--;
  return i;
}
