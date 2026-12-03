import { formatCountdown } from "@/lib/saved-build";

interface Props {
  rolling: boolean;
  /** Milliseconds until the next take is allowed. */
  wait: number;
  disabled: boolean;
  onPress: () => void;
}

const TICKS = [-58, -30, -6];

/** The clapperboard: the check button, its progress lamp and its cooldown clock. */
export default function Clapper({ rolling, wait, disabled, onPress }: Props) {
  const waiting = wait > 0 && !rolling;
  const off = disabled || waiting || rolling;
  return (
    // aria-disabled, not disabled: a press must not throw focus away mid-scene.
    <button
      type="button"
      className={`bm-clap${rolling ? " bm-clap--rolling" : ""}`}
      aria-disabled={off}
      onClick={() => { if (!off) onPress(); }}
    >
      <span className="bm-clap-rig">
        <span className="bm-clap-arm"><span className="bm-clap-stick" /></span>
        <span className="bm-clap-ticks" aria-hidden="true">
          {TICKS.map((a) => (
            <i key={a} className="bm-clap-spoke" style={{ rotate: `${a}deg` }}><b className="bm-clap-tick" /></i>
          ))}
        </span>
        <span className="bm-clap-board">
          <b className="bm-clap-title">
            {rolling && <i className="bm-clap-lamp" aria-hidden="true" />}
            {rolling ? "Rolling" : waiting ? `Next take in ${formatCountdown(wait)}` : "Check price and stock"}
          </b>
          <span className="bm-clap-strip" aria-hidden="true"><i className="bm-clap-film" /></span>
        </span>
      </span>
    </button>
  );
}
