import Link from "next/link";
import type { PendingState } from "./usePendingBuild";

/** The build save that sign-in interrupted: on its way, or why it didn't make it. */
export default function PendingBuildNote({ pending, onRetry, onDiscard }: {
  pending: PendingState;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  if (pending.state === "none") return null;
  if (pending.state === "saving") {
    return <p className="acc-note" role="status">Saving {pending.name}…</p>;
  }
  return (
    <div className="acc-note acc-note--bad" role="alert">
      <p>Couldn&apos;t save {pending.name}. {pending.why}</p>
      <button type="button" className="acc-btn acc-btn--p" onClick={onRetry}><span>Retry</span></button>
      <Link href="/build?resume=1" prefetch={false} className="acc-btn"><span>Back to the builder</span></Link>
      <button type="button" className="acc-link" onClick={onDiscard}>Discard it</button>
    </div>
  );
}
