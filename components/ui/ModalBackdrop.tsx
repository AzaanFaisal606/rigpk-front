"use client";

import { useRef } from "react";

interface Props extends React.ComponentPropsWithRef<"div"> {
  /** Pressing the backdrop itself closes. */
  onClose: () => void;
}

/**
 * The halftone maroon sheet behind every modal. The page underneath barely
 * shows through. Layout and stacking come from the modal's own class; the
 * modal inside must be a role="dialog".
 */
export default function ModalBackdrop({ onClose, className, children, ...rest }: Props) {
  const downOutside = useRef(false);
  // Inside the DOM, not just the React tree: a dropdown's portaled panel isn't outside.
  const outside = (e: React.SyntheticEvent<HTMLDivElement>) =>
    e.target instanceof Element && e.currentTarget.contains(e.target) && !e.target.closest('[role="dialog"]');

  return (
    <div
      {...rest}
      className={className ? `modal-backdrop ${className}` : "modal-backdrop"}
      // A drag that starts in the dialog and ends out here isn't a click to close.
      onPointerDown={(e) => { downOutside.current = outside(e); }}
      onClick={(e) => {
        // Whatever rendered the modal must not see clicks made in it.
        e.stopPropagation();
        if (downOutside.current && outside(e)) onClose();
      }}
    >
      {children}
    </div>
  );
}
