"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { cleanLines } from "@/lib/profile";

interface Props {
  value: string;
  limit: number;
  /** More than one: Enter breaks the line, and Shift+Enter saves. */
  lines?: number;
  /** What this is, for the button's and the field's accessible name: "name". */
  label: string;
  /** What shows once it's cleared. Without one, clearing it changes nothing. */
  whenEmpty?: string;
  /** Resolves false to roll back. */
  onSave: (value: string) => Promise<boolean>;
  className?: string;
  /** How the text is drawn, at rest and while typing. */
  render?: (text: string) => React.ReactNode;
  /** The text on show when it isn't `value`: the draft, or the new text while it saves. Then null. */
  onText?: (text: string | null) => void;
}

/** Single spaces, none starting a line. Anything else would sit differently in the field than drawn. */
function tidy(text: string, lines: number): string {
  const rows = text.replace(/^\s+/, "").split(/\r\n?|\n/);
  return [...rows.slice(0, lines - 1), rows.slice(lines - 1).join(" ")]
    .slice(0, rows.length)
    .map((row) => row.replace(/\s+/g, " ").replace(/^ /, ""))
    .join("\n");
}

/**
 * Text that becomes its own field where it stands. Leaving it saves, and so
 * does Enter (Shift+Enter when it has lines). Esc puts it back; the new text shows at once and rolls back if the save
 * fails. While typing, the text is drawn exactly as it will end up, and the
 * field over it shows only its caret and selection: a textarea, so it wraps
 * as the drawing does.
 */
export default function InlineEdit({ value, limit, lines = 1, label, whenEmpty, onSave, className, render, onText }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const caret = useRef<number | null>(null);
  const open = useRef(false);
  const saves = useRef(0);
  const editing = draft !== null;
  const shown = pending ?? value;

  useLayoutEffect(() => {
    const el = field.current;
    if (editing && el) {
      el.focus({ preventScroll: true });
      el.setSelectionRange(el.value.length, el.value.length);
    } else if (refocus.current) {
      refocus.current = false;
      const el = button.current;
      if (!el) return;
      // Focus comes back for the next Tab; a ring now would frame the new text.
      el.dataset.quiet = "";
      el.focus({ preventScroll: true });
    }
  }, [editing]);

  // Tidying what was typed moves the caret to the end: put it back.
  useLayoutEffect(() => {
    if (caret.current === null) return;
    field.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [draft]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(false), 6000);
    return () => clearTimeout(t);
  }, [error]);

  function change(next: string) {
    setDraft(next);
    onText?.(next);
  }

  function begin() {
    setError(false);
    open.current = true;
    change(shown);
  }

  function type(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const raw = e.target.value;
    const next = tidy(raw, lines);
    // A keyboard that is still composing must not have its text changed under it.
    if (next === raw || (e.nativeEvent as InputEvent).isComposing) {
      change(raw);
      return;
    }
    caret.current = tidy(raw.slice(0, e.target.selectionStart), lines).length;
    change(next);
    // When tidying undoes the whole edit, nothing re-renders to restore it.
    if (next === draft) {
      e.target.value = next;
      e.target.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  }

  async function finish(keep: boolean) {
    // Closed already: the blur that unmounting the field can fire lands here too.
    if (draft === null || !open.current) return;
    open.current = false;
    const next = cleanLines(draft, limit, lines);
    setDraft(null);
    const result = next || whenEmpty;
    if (!keep || !result || result === shown) {
      onText?.(pending);
      return;
    }
    const mine = ++saves.current;
    setPending(result);
    onText?.(result);
    const ok = await onSave(next);
    if (mine !== saves.current) return;
    setPending(null);
    setError(!ok);
    if (!open.current) onText?.(null);
  }

  const cls = `acc-edit${className ? ` ${className}` : ""}`;
  if (draft === null) {
    return (
      <span className={cls}>
        <button
          ref={button}
          type="button"
          className="acc-edit-btn"
          onClick={begin}
          onBlur={(e) => { delete e.currentTarget.dataset.quiet; }}
          onKeyDown={(e) => { delete e.currentTarget.dataset.quiet; }}
          aria-label={`${shown}. Edit ${label}`}
        >
          <span className="acc-edit-text">{render ? render(shown) : shown}</span>
          <Pencil className="acc-edit-pen" strokeWidth={2.4} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />
        </button>
        {error && <span className="acc-edit-err" role="alert">Couldn&apos;t save that. Try again.</span>}
      </span>
    );
  }

  const empty = draft.trim() === "";
  const drawn = empty ? whenEmpty ?? "" : draft;
  return (
    <span className={`${cls} acc-edit--on`} data-inline-edit="">
      <span className={`acc-edit-text${empty ? " acc-edit-text--empty" : ""}`} aria-hidden="true">
        {render ? render(drawn) : drawn + "​"}
      </span>
      <textarea
        ref={field}
        className="acc-edit-field"
        value={draft}
        rows={1}
        // Counted as the server does, by character: an emoji is one, not two.
        maxLength={limit + draft.length - Array.from(draft).length}
        aria-label={`Edit ${label}`}
        autoComplete="off"
        // Lines: a phone's automatic Shift would turn Enter into Shift+Enter.
        autoCapitalize={lines > 1 ? "none" : "words"}
        spellCheck={false}
        enterKeyHint={lines > 1 ? "enter" : "done"}
        onChange={type}
        // It lies over the drawn text, so it must never scroll away from it.
        onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
        onBlur={() => void finish(true)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && lines > 1 && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
            e.stopPropagation();
            if (draft.split("\n").length >= lines) e.preventDefault();
            return;
          }
          if (e.key === "Enter" || e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            refocus.current = true;
            void finish(e.key === "Enter");
          }
        }}
      />
    </span>
  );
}
