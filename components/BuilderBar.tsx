import Link from "next/link";
import type { LoadState } from "@/components/Builder";
import type { BuildSource } from "@/lib/builder";

interface Props {
  mode: BuildSource["mode"];
  load: LoadState;
  /** The load has outlasted a normal request. */
  slow: boolean;
  editingName: string | null;
  dropped: string[];
  /** Nothing is in the slots. */
  empty: boolean;
  onRetry: () => void;
}

const LOADING: Record<BuildSource["mode"], string> = {
  new: "", edit: "Loading your build…", share: "Loading the shared build…", resume: "Bringing your build back…",
};

const MISSING: Record<BuildSource["mode"], [string, string]> = {
  new: ["", ""],
  edit: ["// BUILD NOT FOUND", "It may have been deleted, or it belongs to another account. This is a fresh build."],
  share: ["// SHARED BUILD NOT FOUND", "That link doesn't lead to a build. The empty build below isn't what was shared."],
  resume: ["// NOTHING TO RESTORE", "The unsaved build has expired. This is a fresh build."],
};

const FAILED: Record<BuildSource["mode"], [string, string]> = {
  new: ["", ""],
  edit: ["// BUILD NOT LOADED", "The server couldn't be reached, so your build is safe but not shown."],
  share: ["// SHARED BUILD NOT LOADED", "The server couldn't be reached. The empty build below isn't what was shared."],
  resume: ["// BUILD NOT RESTORED", "The server couldn't be reached. Your unsaved build is still kept."],
};

/** The strip under the navbar that says whose build this is and how loading it went. */
export default function BuilderBar({ mode, load, slow, editingName, dropped, empty, onRetry }: Props) {
  if (mode === "new") return null;
  const problem = load.status === "missing" ? MISSING[mode] : load.status === "failed" ? FAILED[mode] : null;

  return (
    <div className="builder-bar">
      <div className="builder-bar-row" role="status">
        {problem ? (
          <p className="builder-bar-text">
            <span className="mono builder-bar-code">{problem[0]}</span>
            <span>{problem[1]}</span>
          </p>
        ) : load.status === "loading" ? (
          <p className="builder-bar-text builder-bar-text--busy">
            {slow ? "Waking the server up…" : LOADING[mode]}
          </p>
        ) : editingName !== null ? (
          <p className="builder-bar-text">
            <span>Editing <b className="builder-bar-name">{editingName}</b></span>
          </p>
        ) : (
          <p className="builder-bar-text">
            {mode === "share" ? "A shared build, at today's prices. Saving makes your own copy." : "Your unsaved build is back."}
          </p>
        )}
        <span className="builder-bar-acts">
          {load.status === "failed" && (
            <button type="button" className="status-btn status-btn--primary" onClick={onRetry}>
              <span className="skew-label">Retry</span>
            </button>
          )}
          {load.status !== "loading" && (
            <Link href="/build" className="status-btn status-btn--secondary builder-bar-fresh">
              <span className="skew-label">Start a fresh build</span>
            </Link>
          )}
        </span>
      </div>
      {dropped.length > 0 && (
        <div className="builder-bar-dropped" role="status">
          <p>{empty ? "Everything in this build is out of stock, so nothing was filled in:" : "Out of stock, so left out:"}</p>
          <ul>
            {dropped.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
