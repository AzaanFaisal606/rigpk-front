/**
 * Marks a listing the last scrape of its store couldn't re-check, so it was kept
 * as it was. Seeing it again, or delisting it, removes the chip.
 */
export default function StaleChip({ stale }: { stale?: boolean }) {
  if (!stale) return null;
  return (
    <>
      {" "}
      <span
        className="mono px-1.5 py-px part-row-badge part-row-badge--stale"
        title="Not re-checked since the last scrape"
      >
        STALE?
      </span>
      {" "}
    </>
  );
}
