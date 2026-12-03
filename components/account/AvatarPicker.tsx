"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Avatar from "@/components/Avatar";
import ModalBackdrop from "@/components/ui/ModalBackdrop";
import { updateProfile } from "@/lib/auth-client";
import { AVATARS, AVATAR_IDS, DEFAULT_AVATAR, isAvatarId, type AvatarId } from "@/lib/profile";

interface Props {
  current?: string | null;
  onClose: () => void;
}

/** Picking one saves it and closes. Same chrome as the part picker. */
export default function AvatarPicker({ current, onClose }: Props) {
  const titleId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState<AvatarId | null>(null);
  const [failed, setFailed] = useState(false);
  const saved = isAvatarId(current) ? current : DEFAULT_AVATAR;
  const chosen = saving ?? saved;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    if (e.key !== "Tab") return;
    const stops = [...(dialog.current?.querySelectorAll("button") ?? [])];
    const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
    if (document.activeElement !== edge) return;
    e.preventDefault();
    (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
  }

  async function pick(id: AvatarId) {
    if (saving) return;
    if (id === saved) return onClose();
    setFailed(false);
    setSaving(id);
    if ((await updateProfile({ avatar: id })).ok) return onClose();
    setSaving(null);
    setFailed(true);
  }

  return createPortal(
    <ModalBackdrop className="picker-backdrop" onClose={onClose}>
      <div
        ref={dialog}
        className="picker-dialog avp"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
      >
        <div className="picker-pad picker-header">
          <span id={titleId} className="mono picker-title">Select — Avatar</span>
          <button type="button" onClick={onClose} aria-label="Close" className="comic-btn picker-close">✕</button>
        </div>
        <div className="picker-pad avp-grid">
          {AVATAR_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="avp-pick"
              aria-pressed={id === chosen}
              aria-label={AVATARS[id]}
              title={AVATARS[id]}
              onClick={() => void pick(id)}
            >
              <Avatar id={id} />
            </button>
          ))}
        </div>
        {failed && <p className="picker-pad avp-err" role="alert">Couldn&apos;t save that. Try again.</p>}
      </div>
    </ModalBackdrop>,
    document.body,
  );
}
