import { describe, expect, it } from "vitest";
import {
  cleanLine, cleanLines, DEFAULT_STATUS, displayNameOf, dotLine, fitName, isAvatarId, NAME_LIMIT, NAME_LINES, statusLineOf, STATUS_LIMIT, type NameBox,
} from "@/lib/profile";

const ch = (...codes: number[]) => String.fromCharCode(...codes);

describe("cleanLine", () => {
  it("trims, collapses whitespace and drops control and bidi characters", () => {
    expect(cleanLine("  a \n\t b  ", 20)).toBe("a b");
    expect(cleanLine(`a${ch(0)}b${ch(0x7f)}c${ch(0x202e)}d${ch(0x200b)}`, 20)).toBe("abcd");
  });
  it("caps by character without splitting an emoji", () => {
    expect(cleanLine("x".repeat(90), NAME_LIMIT)).toHaveLength(NAME_LIMIT);
    expect(cleanLine("\u{1F600}\u{1F600}\u{1F600}", 2)).toBe("\u{1F600}\u{1F600}");
  });
  it("is idempotent and keeps Urdu", () => {
    const once = cleanLine("ab cd ef", 3);
    expect(once).toBe("ab");
    expect(cleanLine(once, 3)).toBe(once);
    expect(cleanLine("بلال", 10)).toBe("بلال");
  });
});

describe("cleanLines", () => {
  const name = (s: string) => cleanLines(s, NAME_LIMIT, NAME_LINES);
  it("keeps line breaks, not blank lines or stray spaces", () => {
    expect(name(" ali  bin \r\n\n  khan \n")).toBe("ali bin\nkhan");
    expect(name("\n \n")).toBe("");
  });
  it("joins what is past the last line, and one line is cleanLine", () => {
    expect(name("a\nb\nc\nd")).toBe("a\nb\nc d");
    expect(cleanLines("a\nb", 20, 1)).toBe("a b");
  });
  it("caps the whole, and is idempotent", () => {
    const once = name(`${"x".repeat(27)}\nyyy`);
    expect(once).toBe("x".repeat(27));
    expect(name(name("a \n b\tc"))).toBe("a\nb c");
  });
});

describe("displayNameOf / statusLineOf", () => {
  it("prefers the chosen name, else the first word of the account name", () => {
    expect(displayNameOf({ name: "Bilal Ahmed", displayName: "BA" })).toBe("BA");
    expect(displayNameOf({ name: "  Bilal Ahmed", displayName: "" })).toBe("Bilal");
    expect(displayNameOf({ name: "Bilal Ahmed", displayName: null })).toBe("Bilal");
    expect(displayNameOf({ displayName: "Bilal\nAhmed" })).toBe("Bilal\nAhmed");
    expect(displayNameOf({})).not.toBe("");
  });
  it("falls back to the default status", () => {
    expect(statusLineOf({ statusLine: "gpu hunting" })).toBe("gpu hunting");
    for (const statusLine of ["", "   ", null, undefined]) expect(statusLineOf({ statusLine })).toBe(DEFAULT_STATUS);
    expect(DEFAULT_STATUS.length).toBeLessThanOrEqual(STATUS_LIMIT);
  });
});

it("isAvatarId takes only known ids", () => {
  for (const id of ["mouse", "cat", "jingle-truck"]) expect(isAvatarId(id)).toBe(true);
  for (const bad of ["", "dog", "constructor", null, undefined, 3]) expect(isAvatarId(bad)).toBe(false);
});

describe("fitName", () => {
  // Every character half an em, as the dot is a quarter.
  const em = (s: string) => Array.from(s).reduce((w, c) => w + (c === "." ? 0.25 : 0.5), 0);
  const box: NameBox = { width: 700, height: 246, side: { top: 60, width: 430 }, max: 124 };
  const fit = (name: string, b = box) => fitName(name, em, b);

  it("keeps the lines as typed", () => {
    expect(fit("Azaan").lines).toEqual(["Azaan"]);
    expect(fit("Bilal Ahmed").lines).toEqual(["Bilal Ahmed"]);
    expect(fit("Bilal\nAhmed").lines).toEqual(["Bilal", "Ahmed"]);
    expect(fit("Bilal\nAhmed").size).toBeGreaterThan(fit("Bilal Ahmed").size);
    expect(fit("Muhammad Ali\nKhan").lines).toEqual(["Muhammad Ali", "Khan"]);
  });
  it("keeps the empty line being typed on, without moving the dot to it", () => {
    expect(fit("Azaan\n").lines).toEqual(["Azaan", ""]);
    expect(dotLine(["Azaan", ""])).toBe(0);
    expect(dotLine(["Azaan", "Khan"])).toBe(1);
    expect(dotLine([""])).toBe(0);
  });
  it("wraps a line that would be too small where the type can be biggest", () => {
    expect(fit("Muhammad Abdurrehman Khan").lines).toEqual(["Muhammad", "Abdurrehman", "Khan"]);
  });
  it("is capped, and shrinks as its box does", () => {
    expect(fit("Azaan").size).toBe(124);
    expect(fit("Azaan", { ...box, side: { top: 60, width: 200 } }).size).toBeLessThan(124);
  });
  it("never loses a word and never takes more than three lines", () => {
    for (const name of ["a b c d e f g h i j k l m n", "x".repeat(NAME_LIMIT), "Ali bin Abu"]) {
      expect(fit(name).lines.join(" ")).toBe(name);
      expect(fit(name).lines.length).toBeLessThanOrEqual(3);
    }
    expect(fit("").lines).toEqual([""]);
  });
  it.each([
    "x".repeat(NAME_LIMIT), "Muhammad Abdurrehman Khan", "aa bbbbbbbbbbbb cc dddddddd", "Ali bin Abu", "a b c d e f g",
  ])("keeps %s inside its box and off the bubble", (name) => {
    for (const width of [220, 430, 700]) {
      for (const side of [{ top: 60, width: 150 }, { top: 130, width: 0 }, { top: 0, width: width - 20 }]) {
        const { lines, size } = fit(name, { width, height: 246, side, max: 124 });
        lines.forEach((l, i) => {
          const w = em(l + (i === lines.length - 1 ? "." : "")) * size;
          expect(w).toBeLessThanOrEqual(width);
          const bottom = ((i + 1) * 0.88 + 0.1) * size;
          expect(bottom <= side.top || w <= side.width).toBe(true);
        });
      }
    }
  });
  it.each(["Muhammad Abdurrehman Khan", "Ali bin Abu", "aa bbbbbbbbbbbb cc dddddddd", "the quick brown fox ran"])(
    "a text field of that width wraps %s the same way", (name) => {
      const { lines, size, width } = fit(name);
      const wrapped: string[] = [];
      for (const word of name.split(" ")) {
        const line = wrapped[wrapped.length - 1];
        if (line !== undefined && em(`${line} ${word}`) * size <= width) wrapped[wrapped.length - 1] = `${line} ${word}`;
        else wrapped.push(word);
      }
      expect(wrapped).toEqual(lines);
    });
});
