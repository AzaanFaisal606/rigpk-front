import type { ReactNode } from "react";
import type { AvatarId } from "@/lib/profile";

/**
 * The avatars other than the mouse, as line art in a 64x64 box centred on 0,0.
 * The first scale and translate centre each one and fit it to the same circle (radius 23.5),
 * a little bigger where only thin tips reach it.
 * Painted in order: an `av-m` shape hides what it covers. Classes: `.av-*` in
 * globals.css.
 */
const ART: Record<Exclude<AvatarId, "mouse">, ReactNode> = {
  gpu: (
    <g transform="scale(0.916) translate(1.27 -4.06) translate(1.6 4.4) rotate(-9) scale(.9)">
      <path d="M-24-15v31" className="av-b" />
      <path d="M-24-15h-3M-24 16h-3" />
      <path d="M-24-10H20L24-6V10H-24Z" className="av-m" />
      <path d="M-21-7h1M-21 7h1M-14 10v5h18v-5" />
      <path d="M-10.5 12.2v2M-7 12.2v2M-3.5 12.2v2M0 12.2v2" className="av-t" />
      <circle cx="-11.5" cy="0" r="8.2" className="av-m" />
      <path d="M-9.30 0.00Q-6.44 0.51 -7.40 5.17M-10.13 1.72Q-8.74 4.27 -12.98 6.43M-11.99 2.14Q-13.12 4.82 -17.45 2.85M-13.48 0.95Q-16.28 1.74 -17.44 -2.88M-13.48 -0.95Q-15.84 -2.65 -12.95 -6.44M-11.99 -2.14Q-12.13 -5.04 -7.37 -5.15M-10.13 -1.72Q-7.95 -3.64 -4.90 0.02" className="av-t" />
      <circle cx="-11.5" cy="0" r="2.2" className="av-w" />
      <circle cx="9.5" cy="0" r="8.2" className="av-m" />
      <path d="M11.70 0.00Q14.56 0.51 13.60 5.17M10.87 1.72Q12.26 4.27 8.02 6.43M9.01 2.14Q7.88 4.82 3.55 2.85M7.52 0.95Q4.72 1.74 3.56 -2.88M7.52 -0.95Q5.16 -2.65 8.05 -6.44M9.01 -2.14Q8.87 -5.04 13.63 -5.15M10.87 -1.72Q13.05 -3.64 16.10 0.02" className="av-t" />
      <circle cx="9.5" cy="0" r="2.2" className="av-w" />
      <path d="M-15-15q-3-3 0-6t0-6M-3-15q-3-3 0-6t0-6M9-15q-3-3 0-6t0-6" />
    </g>
  ),
  crt: (
    <g transform="scale(0.864) translate(0.05 0.10) translate(0 1)">
      <rect x="-21" y="-20" width="42" height="34" rx="5" className="av-m" />
      <rect x="-16.5" y="-15.5" width="33" height="23.5" rx="4" />
      <path d="M-14-9H14v3H12.5v2H11v2H4v-2H2.5v-2H-.5v2H-2v2H-9v-2H-10.5v-2H-12v-1H-14Z" className="av-w" />
      <path d="M-9.2-5.9l2 2M5-5.9l2 2" className="av-x" />
      <path d="M-5 3.2Q1.5 5.5 7 1.2" />
      <circle cx="16" cy="11" r="1.1" className="av-w" />
      <circle cx="12" cy="11" r="1.1" className="av-w" />
      <path d="M-16 11h8" />
      <path d="M-8 14l-3 6H11l-3-6" className="av-m" />
      <path d="M-15 20H15" />
    </g>
  ),
  cpu: (
    <g transform="scale(0.878) translate(0.03 -0.16) scale(.97)">
      <g transform="rotate(0)">
        <path d="M-11-18v-6M-5.5-18v-6M0-18v-6M5.5-18v-6M11-18v-6" />
      </g>
      <g transform="rotate(90)">
        <path d="M-11-18v-6M-5.5-18v-6M0-18v-6M5.5-18v-6M11-18v-6" />
      </g>
      <g transform="rotate(180)">
        <path d="M-11-18v-6M-5.5-18v-6M0-18v-6M5.5-18v-6M11-18v-6" />
      </g>
      <g transform="rotate(270)">
        <path d="M-11-18v-6M-5.5-18v-6M0-18v-6M5.5-18v-6M11-18v-6" />
      </g>
      <path d="M-14-18H18V18H-18V-14Z" className="av-m" />
      <circle cx="-13" cy="-12.2" r="1" className="av-w" />
      <path d="M-13 1Q0-12 13 1Q0 14-13 1Z" />
      <circle cx="0" cy="1" r="5.6" />
      <circle cx="0" cy="1" r="2.6" className="av-w" />
      <path d="M-6-9.2L-7.1-12.8M0-9.2L0.0-12.8M6-9.2L7.1-12.8M-8 13h16" className="av-t" />
    </g>
  ),
  tower: (
    <g transform="scale(0.866) translate(0.61 -2.72) translate(0 1.5) scale(.95)">
      <path d="M-14-7C-19-13-12-17-13-23C-8-20-7-17-6-14C-4-19-5-24 1-28C1-22 6-20 6-14C8-16 8-18 8-20C13-16 16-12 14-7Z" className="av-m" />
      <path d="M-5-8C-8-13-2-15-2-19C3-16 6-12 3-8" className="av-t" />
      <rect x="-15" y="-8" width="30" height="32" rx="2.5" className="av-m" />
      <rect x="-11.5" y="-4.5" width="15.5" height="25" rx="1.5" />
      <circle cx="-3.7" cy="1.8" r="5" className="av-m" />
      <path d="M-2.30 1.80Q-0.62 2.11 -1.59 4.46M-3.00 3.01Q-2.43 4.63 -4.95 4.96M-4.40 3.01Q-5.51 4.32 -7.06 2.30M-5.10 1.80Q-6.78 1.49 -5.81 -0.86M-4.40 0.59Q-4.97 -1.03 -2.45 -1.36M-3.00 0.59Q-1.89 -0.72 -0.34 1.30" className="av-t" />
      <circle cx="-3.7" cy="1.8" r="1.4" className="av-w" />
      <circle cx="-3.7" cy="13.6" r="5" className="av-m" />
      <path d="M-2.30 13.60Q-0.62 13.91 -1.59 16.26M-3.00 14.81Q-2.43 16.43 -4.95 16.76M-4.40 14.81Q-5.51 16.12 -7.06 14.10M-5.10 13.60Q-6.78 13.29 -5.81 10.94M-4.40 12.39Q-4.97 10.77 -2.45 10.44M-3.00 12.39Q-1.89 11.08 -0.34 13.10" className="av-t" />
      <circle cx="-3.7" cy="13.6" r="1.4" className="av-w" />
      <circle cx="9.5" cy="-2.5" r="1.6" />
      <path d="M7.5 3h4M7.5 6.5h4M7.5 10h4M7.5 13.5h4M7.5 17h4" className="av-t" />
      <path d="M-12 24v2.5M12 24v2.5" />
    </g>
  ),
  paste: (
    <g transform="scale(0.879) translate(-1.22 -2.14) translate(0 1.2) scale(.92)">
      <g transform="translate(7.2 -5.6) rotate(38) scale(1.02)">
        <rect x="-5.5" y="-12" width="11" height="20" rx="1.5" className="av-m" />
        <path d="M-10-12H10M0-12V-21M-6-21H6M-5.5-5H5.5" />
        <path d="M-5.5-.5h4M-5.5 3.8h4" className="av-t" />
        <path d="M-2.4 8v3.4h4.8V8M0 11.4v4.2" />
      </g>
      <path d="M-18 9.5C-23.5 8.5-26 14.5-22 17.5C-24 22.5-15.5 25.5-11.5 22C-6 25.5.5 21.5-1 17C3 13.5-1.5 7.5-6 9C-9 5-16.5 5.5-18 9.5Z" className="av-m" />
      <circle cx="-15.2" cy="13.4" r="1.5" className="av-w" />
      <circle cx="-7.2" cy="12.9" r="1.5" className="av-w" />
      <path d="M-15 17.2Q-11.3 20.4-7.2 16.8" />
    </g>
  ),
  phone: (
    <g transform="scale(0.851) translate(-0.29 1.97) rotate(12) scale(.98)">
      <path d="M-13-20.5Q-13.5-25-9-25H9Q13.5-25 13-20.5L12 19.5Q11.5 25 0 25Q-11.5 25-12 19.5Z" className="av-m" />
      <rect x="-9.5" y="-20.5" width="19" height="17.5" rx="1.5" />
      <path d="M-6.5-6.5h5v-4.6h-4.6v-5.4h8.4v5.4h4" className="av-k" />
      <rect x="4.6" y="-8.6" width="2.4" height="2.4" rx="0" className="av-w" />
      <path d="M-3.5 2.2h7" className="av-b" />
      <ellipse cx="-6.4" cy="8.4" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="0" cy="8.4" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="6.4" cy="8.4" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="-6.4" cy="13.6" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="0" cy="13.6" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="6.4" cy="13.6" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="-6.4" cy="18.8" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="0" cy="18.8" rx="2" ry="1.5" className="av-w" />
      <ellipse cx="6.4" cy="18.8" rx="2" ry="1.5" className="av-w" />
    </g>
  ),
  ghost: (
    <g transform="scale(0.892) translate(0.01 -2.30) translate(0 .5) scale(.97)">
      <path d="M-18 20V-5C-18-16-10-24 0-24S18-16 18-5V20Q16 24.5 13.5 21.5Q11 18.5 9 21.5Q6.7 25 4.5 21.5Q2.2 18 0 21.5Q-2.2 25-4.5 21.5Q-6.7 18-9 21.5Q-11 24.5-13.5 21.5Q-16 24-18 20Z" className="av-m" />
      <ellipse cx="-6.5" cy="-10.5" rx="3.6" ry="4.8" />
      <ellipse cx="6.5" cy="-10.5" rx="3.6" ry="4.8" />
      <circle cx="-5.8" cy="-8.4" r="2" className="av-w" />
      <circle cx="7.2" cy="-8.4" r="2" className="av-w" />
      <g transform="translate(0 1.5)">
        <path d="M-10 1H10C14 1 16.5 10.5 13.5 12.5C11 14 8.5 9.8 6 9.2H-6C-8.5 9.8-11 14-13.5 12.5C-16.5 10.5-14 1-10 1Z" className="av-m" />
        <path d="M-8 2.9v4.4M-10.2 5.1h4.4" className="av-t" />
        <circle cx="6.8" cy="3.9" r="1" className="av-w" />
        <circle cx="9.6" cy="6.2" r="1" className="av-w" />
        <path d="M-1.4 5.1h2.8" className="av-t" />
        <ellipse cx="-14.6" cy="5.2" rx="3" ry="3.6" className="av-m" />
        <ellipse cx="14.6" cy="5.2" rx="3" ry="3.6" className="av-m" />
      </g>
    </g>
  ),
  cat: (
    <g transform="scale(0.940) translate(0.51 -1.22) translate(0 2) scale(.96)">
      <path d="M-16-2L-17-18.5Q-16.5-20-14.5-19L-7-13Q0-15 7-13L14.5-19Q16.5-20 17-18.5L16-2C19 10 10 18 0 18S-19 10-16-2Z" className="av-m" />
      <path d="M-13.5-13.5l.3 5M13.5-13.5l-.3 5" className="av-t" />
      <path d="M-19.5-1C-21-30 21-30 19.5-1" />
      <rect x="-23" y="-3" width="6.5" height="12" rx="3" className="av-m" />
      <g transform="scale(-1 1)">
        <rect x="-23" y="-3" width="6.5" height="12" rx="3" className="av-m" />
      </g>
      <path d="M-19.5 9C-19 18-14 21-5 21.5" />
      <rect x="-5.5" y="19.6" width="6.5" height="3.8" rx="1.9" className="av-w" />
      <path d="M-10.5 0Q-7-4-3.8 0" />
      <path d="M-6 7.5L-13 6M-6 9.5L-12.5 11" className="av-t" />
      <g transform="scale(-1 1)">
        <path d="M-10.5 0Q-7-4-3.8 0" />
        <path d="M-6 7.5L-13 6M-6 9.5L-12.5 11" className="av-t" />
      </g>
      <path d="M-2 4.5H2L0 6.8Z" className="av-w" />
      <path d="M0 7Q0 10.5-3.4 10.4M0 7Q0 10.5 3.4 10.4" className="av-t" />
    </g>
  ),
  owl: (
    <g transform="scale(0.863) translate(0.05 -3.57) translate(0 -.3) scale(.91)">
      <path d="M-14-21L-8.5-17.5Q0-20 8.5-17.5L14-21C15.5-15 16-8 14.5 1C13 9 7 13 0 13S-13 9-14.5 1C-16-8-15.5-15-14-21Z" className="av-m" />
      <circle cx="-6.4" cy="-9" r="6.1" />
      <circle cx="6.4" cy="-9" r="6.1" />
      <circle cx="-5.4" cy="-9" r="2.5" className="av-w" />
      <circle cx="5.4" cy="-9" r="2.5" className="av-w" />
      <path d="M0-6.5L-2-3.4L0-.6L2-3.4Z" className="av-w" />
      <path d="M-5.5 3q1.8 2.6 3.6 0q1.9 2.6 3.8 0q1.8 2.6 3.6 0M-3.6 7.4q1.8 2.6 3.6 0q1.8 2.6 3.6 0" className="av-t" />
      <path d="M-14.5-2Q-9 3-9.5 10.5M14.5-2Q9 3 9.5 10.5" />
      <rect x="-23" y="13" width="46" height="9.5" rx="1" className="av-m" />
      <rect x="-19" y="16.6" width="5.4" height="3.2" rx="0.5" className="av-w" />
      <rect x="-11.6" y="16.6" width="5.4" height="3.2" rx="0.5" className="av-w" />
      <rect x="-2.7" y="16.6" width="5.4" height="3.2" rx="0.5" className="av-w" />
      <rect x="6.2" y="16.6" width="5.4" height="3.2" rx="0.5" className="av-w" />
      <rect x="13.6" y="16.6" width="5.4" height="3.2" rx="0.5" className="av-w" />
      <path d="M-19 22.5v3M-13.5 22.5v3M-8 22.5v3M8 22.5v3M13.5 22.5v3M19 22.5v3" />
      <circle cx="-7.6" cy="14" r="1.9" className="av-w" />
      <circle cx="-4.2" cy="14" r="1.9" className="av-w" />
      <circle cx="4.2" cy="14" r="1.9" className="av-w" />
      <circle cx="7.6" cy="14" r="1.9" className="av-w" />
    </g>
  ),
  markhor: (
    <g transform="scale(0.904) translate(0.05 1.50) translate(0 2.2) scale(.92)">
      <path d="M-2.32 -9.97L-2.28 -10.47L-2.33 -10.88L-2.49 -11.19L-2.74 -11.41L-3.10 -11.53L-3.56 -11.57L-4.09 -11.54L-4.70 -11.44L-5.36 -11.30L-6.06 -11.12L-6.77 -10.93L-7.48 -10.75L-8.18 -10.58L-8.83 -10.46L-9.43 -10.38L-9.97 -10.36L-10.42 -10.42L-10.79 -10.55L-11.06 -10.76L-11.24 -11.05L-11.34 -11.41L-11.35 -11.84L-11.28 -12.33L-11.15 -12.86L-10.97 -13.43L-10.76 -14.01L-10.53 -14.61L-10.30 -15.19L-10.09 -15.76L-9.91 -16.29L-9.77 -16.78L-9.69 -17.22L-9.67 -17.61L-9.73 -17.94L-9.86 -18.20L-10.07 -18.42L-10.36 -18.57L-10.71 -18.69L-11.12 -18.76L-11.57 -18.80L-12.06 -18.82L-12.58 -18.83L-13.10 -18.85L-13.62 -18.87L-14.11 -18.91L-14.57 -18.97L-14.99 -19.07L-15.35 -19.20L-15.65 -19.37L-15.89 -19.58L-16.06 -19.83L-16.17 -20.11L-16.22 -20.43L-16.21 -20.78L-16.16 -21.14L-16.07 -21.52L-15.95 -21.91L-15.83 -22.31L-15.69 -22.69L-15.57 -23.07L-15.47 -23.44L-15.40 -23.79L-15.36 -24.12L-15.36 -24.42L-15.40 -24.71L-15.49 -24.97L-15.62 -25.21L-15.79 -25.43L-15.99 -25.64L-16.22 -25.83L-16.46 -26.02L-16.72 -26.20L-16.98 -26.39L-17.23 -26.58L-17.46 -26.77L-17.67 -26.98L-17.86 -27.19L-18.01 -27.43L-18.12 -27.68L-18.17 -27.95M-6.68 -6.03L-7.18 -6.03L-7.58 -6.12L-7.87 -6.31L-8.07 -6.59L-8.16 -6.97L-8.16 -7.43L-8.07 -7.96L-7.92 -8.56L-7.70 -9.20L-7.45 -9.88L-7.18 -10.57L-6.91 -11.25L-6.66 -11.92L-6.44 -12.54L-6.28 -13.12L-6.18 -13.64L-6.15 -14.08L-6.22 -14.45L-6.37 -14.74L-6.60 -14.95L-6.93 -15.09L-7.34 -15.16L-7.81 -15.17L-8.35 -15.14L-8.94 -15.07L-9.55 -14.99L-10.18 -14.89L-10.80 -14.81L-11.40 -14.74L-11.97 -14.71L-12.49 -14.72L-12.95 -14.78L-13.34 -14.89L-13.65 -15.06L-13.88 -15.30L-14.03 -15.58L-14.10 -15.93L-14.10 -16.31L-14.04 -16.74L-13.93 -17.20L-13.77 -17.68L-13.59 -18.17L-13.40 -18.65L-13.21 -19.13L-13.03 -19.59L-12.89 -20.03L-12.78 -20.43L-12.73 -20.80L-12.73 -21.13L-12.79 -21.42L-12.91 -21.67L-13.09 -21.89L-13.33 -22.07L-13.62 -22.22L-13.95 -22.36L-14.31 -22.48L-14.69 -22.59L-15.09 -22.69L-15.48 -22.81L-15.86 -22.93L-16.22 -23.06L-16.55 -23.21L-16.84 -23.38L-17.08 -23.58L-17.28 -23.79L-17.44 -24.03L-17.55 -24.29L-17.62 -24.57L-17.65 -24.86L-17.66 -25.17L-17.64 -25.48L-17.61 -25.80L-17.58 -26.11L-17.56 -26.42L-17.55 -26.73L-17.56 -27.02L-17.60 -27.31L-17.67 -27.57L-17.78 -27.82L-17.95 -28.05" />
      <g transform="scale(-1 1)">
        <path d="M-2.32 -9.97L-2.28 -10.47L-2.33 -10.88L-2.49 -11.19L-2.74 -11.41L-3.10 -11.53L-3.56 -11.57L-4.09 -11.54L-4.70 -11.44L-5.36 -11.30L-6.06 -11.12L-6.77 -10.93L-7.48 -10.75L-8.18 -10.58L-8.83 -10.46L-9.43 -10.38L-9.97 -10.36L-10.42 -10.42L-10.79 -10.55L-11.06 -10.76L-11.24 -11.05L-11.34 -11.41L-11.35 -11.84L-11.28 -12.33L-11.15 -12.86L-10.97 -13.43L-10.76 -14.01L-10.53 -14.61L-10.30 -15.19L-10.09 -15.76L-9.91 -16.29L-9.77 -16.78L-9.69 -17.22L-9.67 -17.61L-9.73 -17.94L-9.86 -18.20L-10.07 -18.42L-10.36 -18.57L-10.71 -18.69L-11.12 -18.76L-11.57 -18.80L-12.06 -18.82L-12.58 -18.83L-13.10 -18.85L-13.62 -18.87L-14.11 -18.91L-14.57 -18.97L-14.99 -19.07L-15.35 -19.20L-15.65 -19.37L-15.89 -19.58L-16.06 -19.83L-16.17 -20.11L-16.22 -20.43L-16.21 -20.78L-16.16 -21.14L-16.07 -21.52L-15.95 -21.91L-15.83 -22.31L-15.69 -22.69L-15.57 -23.07L-15.47 -23.44L-15.40 -23.79L-15.36 -24.12L-15.36 -24.42L-15.40 -24.71L-15.49 -24.97L-15.62 -25.21L-15.79 -25.43L-15.99 -25.64L-16.22 -25.83L-16.46 -26.02L-16.72 -26.20L-16.98 -26.39L-17.23 -26.58L-17.46 -26.77L-17.67 -26.98L-17.86 -27.19L-18.01 -27.43L-18.12 -27.68L-18.17 -27.95M-6.68 -6.03L-7.18 -6.03L-7.58 -6.12L-7.87 -6.31L-8.07 -6.59L-8.16 -6.97L-8.16 -7.43L-8.07 -7.96L-7.92 -8.56L-7.70 -9.20L-7.45 -9.88L-7.18 -10.57L-6.91 -11.25L-6.66 -11.92L-6.44 -12.54L-6.28 -13.12L-6.18 -13.64L-6.15 -14.08L-6.22 -14.45L-6.37 -14.74L-6.60 -14.95L-6.93 -15.09L-7.34 -15.16L-7.81 -15.17L-8.35 -15.14L-8.94 -15.07L-9.55 -14.99L-10.18 -14.89L-10.80 -14.81L-11.40 -14.74L-11.97 -14.71L-12.49 -14.72L-12.95 -14.78L-13.34 -14.89L-13.65 -15.06L-13.88 -15.30L-14.03 -15.58L-14.10 -15.93L-14.10 -16.31L-14.04 -16.74L-13.93 -17.20L-13.77 -17.68L-13.59 -18.17L-13.40 -18.65L-13.21 -19.13L-13.03 -19.59L-12.89 -20.03L-12.78 -20.43L-12.73 -20.80L-12.73 -21.13L-12.79 -21.42L-12.91 -21.67L-13.09 -21.89L-13.33 -22.07L-13.62 -22.22L-13.95 -22.36L-14.31 -22.48L-14.69 -22.59L-15.09 -22.69L-15.48 -22.81L-15.86 -22.93L-16.22 -23.06L-16.55 -23.21L-16.84 -23.38L-17.08 -23.58L-17.28 -23.79L-17.44 -24.03L-17.55 -24.29L-17.62 -24.57L-17.65 -24.86L-17.66 -25.17L-17.64 -25.48L-17.61 -25.80L-17.58 -26.11L-17.56 -26.42L-17.55 -26.73L-17.56 -27.02L-17.60 -27.31L-17.67 -27.57L-17.78 -27.82L-17.95 -28.05" />
      </g>
      <path d="M-8-4C-14-7-20-5-23-1C-18 2-12 2-8 1" className="av-m" />
      <path d="M-11-2.5L-17-1.8" className="av-t" />
      <g transform="scale(-1 1)">
        <path d="M-8-4C-14-7-20-5-23-1C-18 2-12 2-8 1" className="av-m" />
        <path d="M-11-2.5L-17-1.8" className="av-t" />
      </g>
      <path d="M-8.5-6Q0-10.5 8.5-6C9.5 0 8 5 5.5 10.5C5 15 3.5 17 0 17S-5 15-5.5 10.5C-8 5-9.5 0-8.5-6Z" className="av-m" />
      <path d="M-6.6-1.2L-2.8.4" />
      <circle cx="-2" cy="13" r="0.9" className="av-w" />
      <g transform="scale(-1 1)">
        <path d="M-6.6-1.2L-2.8.4" />
        <circle cx="-2" cy="13" r="0.9" className="av-w" />
      </g>
      <path d="M0-8.6v5M-2.4-7.6v2.6M2.4-7.6v2.6M-2.2 10.4h4.4" className="av-t" />
      <path d="M-4.5 16.2L-3.5 22L-1.8 19L0 26L1.8 19L3.5 22L4.5 16.2" />
    </g>
  ),
  ufo: (
    <g transform="scale(0.855) translate(-0.05 -2.01) translate(0 .5)">
      <path d="M-9-8C-9-18-5-22 0-22S9-18 9-8" className="av-m" />
      <path d="M-4.5-9C-5.5-16-2.5-17.5 0-17.5S5.5-16 4.5-9" className="av-m" />
      <ellipse cx="-1.9" cy="-13.2" rx="1.1" ry="1.7" className="av-w" />
      <ellipse cx="1.9" cy="-13.2" rx="1.1" ry="1.7" className="av-w" />
      <path d="M-9-9C-18-8-24-5-24-3C-24 1-12 3 0 3S24 1 24-3C24-5 18-8 9-9C5-7-5-7-9-9Z" className="av-m" />
      <circle cx="-15" cy="-3" r="1.4" className="av-w" />
      <circle cx="-5.3" cy="-1.4" r="1.4" className="av-w" />
      <circle cx="5.3" cy="-1.4" r="1.4" className="av-w" />
      <circle cx="15" cy="-3" r="1.4" className="av-w" />
      <path d="M-9 4.5L-16 25M9 4.5L16 25" className="av-d" />
      <g transform="translate(0 14.8) rotate(16)">
        <rect x="-5.5" y="-7.5" width="11" height="15" rx="1.3" className="av-m" />
        <circle cx="0" cy="-2.8" r="2.7" className="av-t" />
        <circle cx="0" cy="3.4" r="2.7" className="av-t" />
        <circle cx="0" cy="-2.8" r="0.8" className="av-w" />
        <circle cx="0" cy="3.4" r="0.8" className="av-w" />
      </g>
      <path d="M-20-17v5M-22.5-14.5h5M19-19v4M17-17h4" className="av-t" />
    </g>
  ),
  astronaut: (
    <g transform="scale(0.858) translate(-0.72 -3.01) translate(0 1)">
      <path d="M-19 25C-18 18-13 15-8 14H8C13 15 18 18 19 25Z" className="av-m" />
      <circle cx="0" cy="-2" r="18.5" className="av-m" />
      <rect x="-22.5" y="-7" width="5" height="10" rx="2" className="av-m" />
      <g transform="scale(-1 1)">
        <rect x="-22.5" y="-7" width="5" height="10" rx="2" className="av-m" />
      </g>
      <path d="M-13-3C-13-11-8-13.5 0-13.5S13-11 13-3C13 6 8 9.5 0 9.5S-13 6-13-3Z" />
      <path d="M-9-5Q-8-9.5-3.5-10" className="av-t" />
      <path d="M3.5-6.2l1.1 2.4 2.6.3-1.9 1.8.5 2.6-2.3-1.3-2.3 1.3.5-2.6-1.9-1.8 2.6-.3Z" className="av-w" />
      <circle cx="-6" cy="3" r="1" className="av-w" />
      <circle cx="-1" cy="5.6" r="0.7" className="av-w" />
      <circle cx="8" cy="4" r="0.7" className="av-w" />
      <path d="M20-7v-11" />
      <circle cx="20" cy="-19.5" r="1.5" className="av-w" />
      <path d="M-9 19.5h7v4h-7M4 19.5h6M4 22.5h4" className="av-t" />
    </g>
  ),
  chai: (
    <g transform="scale(0.890) translate(-0.11 -4.38) translate(1.2 .5)">
      <path d="M-15-1H12L9.5 14Q8.8 18 5 18H-8Q-11.8 18-12.5 14Z" className="av-m" />
      <path d="M11.3 3C20 1 21 12 10 11.5" />
      <ellipse cx="-1.5" cy="-1" rx="13.5" ry="2.8" className="av-m" />
      <path d="M-20 19.5C-15 24.5 12 24.5 17 19.5Z" className="av-m" />
      <path d="M-8.5 6.5q1.7-2 3.5 0t3.5 0t3.5 0t3.5 0M-7.5 11q1.5-2 3 0t3 0t3 0t3 0" className="av-t" />
      <path d="M-4.8-17A6.2 6.2 0 1 0 1.8-17M-1.5-21.5v8.5M-13-6q-2.6-3 0-6t0-6M10-6q-2.6-3 0-6t0-6" />
    </g>
  ),
  rickshaw: (
    <g transform="scale(0.866) translate(0.03 -1.52) translate(0 -.4) scale(.96)">
      <rect x="-20" y="13" width="5.5" height="9" rx="2.3" className="av-m" />
      <g transform="scale(-1 1)">
        <rect x="-20" y="13" width="5.5" height="9" rx="2.3" className="av-m" />
      </g>
      <path d="M-19 17V4L-15-10H15L19 4V17Z" className="av-m" />
      <path d="M-19 17H19" />
      <path d="M-19 5.5L-13 4M-16.5 12h5" className="av-t" />
      <g transform="scale(-1 1)">
        <path d="M-19 5.5L-13 4M-16.5 12h5" className="av-t" />
      </g>
      <path d="M-18-9C-18-19-11-24 0-24S18-19 18-9Q15.8-5.4 13.5-9Q11.2-5.4 9-9Q6.7-5.4 4.5-9Q2.2-5.4 0-9Q-2.2-5.4-4.5-9Q-6.7-5.4-9-9Q-11.2-5.4-13.5-9Q-15.8-5.4-18-9Z" className="av-m" />
      <path d="M-15.5-14.5Q0-19 15.5-14.5" className="av-t" />
      <path d="M0-22.5l.7 1.4 1.5.2-1.1 1.1.3 1.5L0-19l-1.4.7.3-1.5-1.1-1.1 1.5-.2Z" className="av-w" />
      <path d="M-12.5-6.6V3.5H12.5V-6.6" />
      <path d="M-3.5 3L3.5-4M1 3L5.5-1.4" className="av-t" />
      <path d="M-12.5 3.5H12.5L8 17H-8Z" className="av-m" />
      <circle cx="0" cy="9" r="3.9" />
      <circle cx="0" cy="9" r="1.5" className="av-w" />
      <path d="M-12.5 1L-21.5-1.5" className="av-t" />
      <ellipse cx="-23" cy="-3.5" rx="1.7" ry="2.6" className="av-m" />
      <g transform="scale(-1 1)">
        <path d="M-12.5 1L-21.5-1.5" className="av-t" />
        <ellipse cx="-23" cy="-3.5" rx="1.7" ry="2.6" className="av-m" />
      </g>
      <path d="M-6 19C-6 13.6 6 13.6 6 19" className="av-m" />
      <rect x="-3" y="16.4" width="6" height="9" rx="2.8" className="av-m" />
    </g>
  ),
  "jingle-truck": (
    <g transform="scale(0.853) translate(0.05 -1.27) translate(0 1) scale(.93)">
      <path d="M-17-10C-20-16-19-22-15-24C-10-21-6-25 0-27C6-25 10-21 15-24C19-22 20-16 17-10Z" className="av-m" />
      <path d="M-7.7-11.5L-14-19M-3.9-11.5L-7-20M3.9-11.5L7-20M7.7-11.5L14-19" className="av-t" />
      <circle cx="0" cy="-17.5" r="3.4" />
      <circle cx="0" cy="-17.5" r="1.1" className="av-w" />
      <rect x="-18" y="-10" width="36" height="29" rx="2" className="av-m" />
      <rect x="-14.5" y="-7" width="13" height="9" rx="1" />
      <rect x="1.5" y="-7" width="13" height="9" rx="1" />
      <path d="M-14.5-4.5q1.6 2.2 3.2 0t3.2 0t3.2 0t3.2 0" className="av-t" />
      <g transform="scale(-1 1)">
        <path d="M-14.5-4.5q1.6 2.2 3.2 0t3.2 0t3.2 0t3.2 0" className="av-t" />
      </g>
      <circle cx="-13" cy="9" r="3" />
      <circle cx="-13" cy="9" r="1" className="av-w" />
      <g transform="scale(-1 1)">
        <circle cx="-13" cy="9" r="3" />
        <circle cx="-13" cy="9" r="1" className="av-w" />
      </g>
      <path d="M-7.5 5.5H7.5V13H-7.5Z" />
      <path d="M0 6.5l1 1.9 2.1.3-1.5 1.5.4 2.1L0 11.3l-2 1 .4-2.1-1.5-1.5 2.1-.3Z" className="av-w" />
      <rect x="-20" y="15.5" width="40" height="4" rx="1.5" className="av-m" />
      <path d="M-16 19.5v2.6" className="av-t" />
      <circle cx="-16" cy="23.1" r="0.95" className="av-w" />
      <path d="M-11 19.5v4.2" className="av-t" />
      <circle cx="-11" cy="24.7" r="0.95" className="av-w" />
      <path d="M-5.5 19.5v5" className="av-t" />
      <circle cx="-5.5" cy="25.5" r="0.95" className="av-w" />
      <path d="M0 19.5v5.4" className="av-t" />
      <circle cx="0" cy="25.9" r="0.95" className="av-w" />
      <path d="M5.5 19.5v5" className="av-t" />
      <circle cx="5.5" cy="25.5" r="0.95" className="av-w" />
      <path d="M11 19.5v4.2" className="av-t" />
      <circle cx="11" cy="24.7" r="0.95" className="av-w" />
      <path d="M16 19.5v2.6" className="av-t" />
      <circle cx="16" cy="23.1" r="0.95" className="av-w" />
    </g>
  ),
  patang: (
    <g transform="scale(0.880) translate(1.66 1.86)">
      <g transform="translate(4.6 -5.6) rotate(14) scale(1.12)">
        <path d="M0-18L17 0L0 18L-17 0Z" className="av-m" />
        <path d="M0-18V18M-17 0Q0-16 17 0" />
        <circle cx="0" cy="0" r="5.4" className="av-m" />
        <path d="M-1.4-3.6A3.7 3.7 0 1 0 3.5 1.9A3.2 3.2 0 1 1-1.4-3.6Z" className="av-w" />
        <path d="M-9.5 1L0 10.5L9.5 1" className="av-t" />
        <path d="M-4.5 18L0 14L4.5 18Z" className="av-w" />
      </g>
      <path d="M.2 14.2C-2 22-9 14-12.5 18.5C-14.5 21-17.5 21.5-18.8 18.8" />
      <g transform="translate(-21 12.6) rotate(152)">
        <rect x="-3.8" y="-3.4" width="7.6" height="8" rx="0.8" className="av-m" />
        <path d="M-1.9 4.6v-2.8M0 4.6v-2.8M1.9 4.6v-2.8" className="av-t" />
        <path d="M-1.5-3.4v-1.8h3v1.8" />
      </g>
    </g>
  ),
  cricket: (
    <g transform="scale(0.880) translate(2.06 3.48) translate(.2 .4) scale(1.02)">
      <path d="M-16.5 1.2C-21-4-19-9-24-14C-20-13.5-18.5-12-17.5-10.5C-18-15-19-18-21.5-21C-16-20-13-17.5-11.5-14.5C-11.5-18-12-20-13.5-23.5C-8-20-7-15.5-2.2-11" className="av-m" />
      <circle cx="-8.8" cy="-4.2" r="8.4" className="av-m" />
      <path d="M-13.6-11C-10.4-6.8-5.6-3.2-.6-2.4M-17-6.4C-13.4-2.4-8.4 1-3.8 2.4M-11.8-6.2l-.9 1.5M-8.6-3.4l-.9 1.5M-5.2-1.3l-.8 1.6" className="av-t" />
      <g transform="translate(6.6 2.4) rotate(38)">
        <path d="M-5.4-8H5.4L6.4 18Q6.4 22.4 0 23Q-6.4 22.4-6.4 18Z" className="av-m" />
        <path d="M0-3.5V17.5" className="av-t" />
        <path d="M-5.4-8L-2.2-12V-23.5H2.2V-12L5.4-8" className="av-m" />
        <path d="M-2-15.5l4-1.8M-2-19l4-1.8M-2-22.3l4-1.6" className="av-t" />
      </g>
    </g>
  ),
  "load-shedding": (
    <g transform="scale(0.922) translate(0.05 -0.70) translate(0 .8) scale(.98)">
      <path d="M-7.5 12C-8 6-17 3-17-8C-17-18-9-25 0-25S17-18 17-8C17 3 8 6 7.5 12Z" className="av-m" />
      <path d="M-7.5 12V18.5Q-7 21-4 21.5Q-3.5 25 0 25Q3.5 25 4 21.5Q7 21 7.5 18.5V12" className="av-m" />
      <path d="M-7.5 15.2H7.5M-7.5 18.4H7.5M-4 21.5H4" className="av-t" />
      <path d="M-4-3H4V12H-4Z" className="av-m" />
      <path d="M-7.5 12H7.5" />
      <path d="M-4 1Q-2.8 5-1.4 1Q.2 7 1.6 1.5Q2.8 4 4 .5M0-3v-2.6" className="av-t" />
      <path d="M0-6C-5-7-4-12 0-17C4-12 5-7 0-6Z" className="av-m" />
      <path d="M0-7.2C-1.6-8-1.2-10 0-12C1.2-10 1.6-8 0-7.2Z" className="av-w" />
      <path d="M-8.5-9l-3-.8M8.5-9l3-.8M-7-15l-2.4-2M7-15l2.4-2" className="av-t" />
    </g>
  ),
  samosa: (
    <g transform="scale(0.899) translate(0.03 -4.06) translate(0 1.5) scale(.97)">
      <path d="M0-22Q2.5-22 4-19.5L22 12Q24 17 19 18.5Q0 23.5-19 18.5Q-24 17-22 12L-4-19.5Q-2.5-22 0-22Z" className="av-m" />
      <path d="M-19.5 13.5q2.4 3 4.9.8q2.4 3 4.9.7q2.4 2.8 4.8.6q2.4 2.6 4.9.1q2.4 2.6 4.9 0q2.4 2.2 4.8-.6q2.4 2.2 4.9-.8q2.2 1.4 4.6-1" className="av-t" />
      <path d="M-8.5 1.5Q-6-2-3.5 1.5" />
      <path d="M-11.5 5.4l2-.0M-10.6 7.4l2 0" className="av-t" />
      <g transform="scale(-1 1)">
        <path d="M-8.5 1.5Q-6-2-3.5 1.5" />
        <path d="M-11.5 5.4l2-.0M-10.6 7.4l2 0" className="av-t" />
      </g>
      <path d="M-4 5H4Q3.6 10 0 10Q-3.6 10-4 5Z" className="av-w" />
      <path d="M-14.5-9q-2.4-2.7 0-5.4t0-5.4M14.5-9q-2.4-2.7 0-5.4t0-5.4" />
      <path d="M1-16.5L4.5-10" className="av-t" />
    </g>
  ),
};

export default function AvatarArt({ id }: { id: Exclude<AvatarId, "mouse"> }) {
  return ART[id];
}
