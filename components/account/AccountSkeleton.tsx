/** The page's own shapes, empty. Also the static shell, so no client code here. */
export function LedgerSkeleton() {
  return (
    <div className="acc-sk-wrap" aria-hidden="true">
      <div className="acc-chips">{[0, 1, 2, 3].map((i) => <i key={i} className="acc-sk acc-sk-chip" />)}</div>
      <div className="acc-book">
        {[0, 1].map((p) => (
          <div key={p} className="acc-pg">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="acc-line">
                <i className="acc-sk acc-well" />
                <div className="acc-line-tx"><i className="acc-sk acc-sk-a" /><i className="acc-sk acc-sk-b" /></div>
                <i className="acc-sk acc-sk-tag" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StripsSkeleton() {
  return (
    <div className="acc-strips" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className="acc-strip acc-strip--sk">
          {["acc-strip-a", "acc-strip-b", "acc-strip-c"].map((c, n) => (
            <div key={c} className={`acc-px ${c}`}>
              <i className="acc-px-ink" />
              <div className={`acc-px-body acc-px-body--${["deep", "paper", "bar"][n]}`} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="acc-hero" aria-hidden="true">
      <div className="acc-hero-row">
        <div className="acc-px acc-hero-a">
          <i className="acc-px-shadow" /><i className="acc-px-ink" />
          <div className="acc-px-body acc-px-body--paper">
            <div className="acc-half" />
            <i className="acc-sk acc-sk-name" /><i className="acc-sk acc-sk-name acc-sk-name--2" />
          </div>
        </div>
        <div className="acc-px acc-hero-b">
          <i className="acc-px-shadow" /><i className="acc-px-ink" />
          <div className="acc-px-body acc-px-body--maroon"><div className="acc-maroon" /></div>
        </div>
      </div>
    </div>
  );
}

export default function AccountSkeleton() {
  return (
    <div className="acc-page" aria-busy="true">
      <div className="acc-wrap">
        <p className="acc-sr" role="status">Loading your account</p>
        <HeroSkeleton />
        <div className="acc-tabs" aria-hidden="true">
          <span className="acc-tab acc-tab--on">Saved parts</span>
          <span className="acc-tab">Saved builds</span>
        </div>
      </div>
      <div className="acc-board"><div className="acc-wrap"><LedgerSkeleton /></div></div>
    </div>
  );
}
