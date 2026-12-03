import type { BuildState, SlotKey } from "@/lib/types";
import { QTY_ELIGIBLE_SLOTS } from "@/lib/types";
import { isOutOfStock } from "@/lib/builder";
import { SLOT_LABELS, SLOTS } from "@/lib/slots";

const MIN_QTY = 1;
const MAX_QTY = 4;

interface Props {
  build: BuildState;
  /** Loading or saving: the parts can't change. */
  locked: boolean;
  onSlotClick: (slot: SlotKey) => void;
  onRemove: (slot: SlotKey) => void;
  onQtyChange: (slot: SlotKey, qty: number) => void;
}

function QtyStepper({
  slot,
  qty,
  locked,
  onChange,
}: {
  slot: SlotKey;
  qty: number;
  locked: boolean;
  onChange: (qty: number) => void;
}) {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="qty-stepper"
    >
      <button
        type="button"
        className="comic-btn qty-step qty-step-btn"
        aria-label={`Decrease ${SLOT_LABELS[slot]} quantity`}
        disabled={locked || qty <= MIN_QTY}
        onClick={() => onChange(Math.max(MIN_QTY, qty - 1))}
      >
        −
      </button>
      <span className="mono qty-value">
        {qty}
      </span>
      <button
        type="button"
        className="comic-btn qty-step qty-step-btn"
        aria-label={`Increase ${SLOT_LABELS[slot]} quantity`}
        disabled={locked || qty >= MAX_QTY}
        onClick={() => onChange(Math.min(MAX_QTY, qty + 1))}
      >
        +
      </button>
    </div>
  );
}

export default function BuildCards({ build, locked, onSlotClick, onRemove, onQtyChange }: Props) {
  return (
    <div className={locked ? "build-cards-grid build-cards-grid--locked" : "build-cards-grid"}>
      {SLOTS.map((slot) => {
        const entry = build[slot];
        const part = entry?.part;
        const qty = entry?.qty ?? 1;
        const selected = entry != null;
        const outOfStock = part != null && isOutOfStock(part);
        const qtyEligible = QTY_ELIGIBLE_SLOTS.includes(slot);
        return (
          <div
            key={slot}
            className={`build-card${selected ? " build-card--selected" : ""}`}
          >
            <button
              onClick={() => onSlotClick(slot)}
              disabled={locked}
              className="build-card-btn"
            >
              <p className="mono build-card-label">
                {SLOT_LABELS[slot]}
              </p>
              {selected && part ? (
                <>
                  <p className="font-semibold build-card-name">
                    {part.name}{qty > 1 ? ` \u00d7${qty}` : ""}
                  </p>
                  {outOfStock && (
                    <p className="mono build-card-unavailable">
                      Out of stock
                    </p>
                  )}
                  {part.price_pkr != null && (
                    <p className={outOfStock ? "build-card-price build-card-price--last" : "build-card-price"}>
                      {outOfStock && "Last price "}
                      {"Rs\u00a0" + part.price_pkr.toLocaleString("en-PK")}
                    </p>
                  )}
                  <p className="build-card-source">
                    {part.source}
                  </p>
                </>
              ) : (
                <p className="build-card-empty">
                  + Select {SLOT_LABELS[slot]}
                </p>
              )}
            </button>

            {selected && qtyEligible && (
              <QtyStepper
                slot={slot}
                qty={qty}
                locked={locked}
                onChange={(next) => onQtyChange(slot, next)}
              />
            )}

            {selected && (
              <button
                onClick={(e) => { e.stopPropagation(); onRemove(slot); }}
                disabled={locked}
                title="Remove"
                aria-label={`Remove ${SLOT_LABELS[slot]}`}
                className="build-card-remove"
              >
                ✕
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
