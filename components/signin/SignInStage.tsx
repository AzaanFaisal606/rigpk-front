"use client";

import { useRef } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Avatar from "@/components/Avatar";
import { DEFAULT_STATUS } from "@/lib/profile";

gsap.registerPlugin(useGSAP);

const PERKS = [
  ["builds you can", "save"],
  ["parts you can", "bookmark"],
  ["live price and stock", "checks"],
];

/** The two-panel page around the sign-in control, cut like the account hero. */
export default function SignInStage({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  // The avatar lands on the seam, then says its line.
  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline()
        .fromTo(".signin-ava", { opacity: 0, scale: 0.5, rotate: -30 }, { opacity: 1, scale: 1, rotate: 0, duration: 0.55, ease: "back.out(1.8)" }, 0.1)
        .fromTo(".signin-bub-pop", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2.4)" }, 0.45);
    });
  }, { scope: root });

  return (
    <div ref={root} className="signin-stage">
      <section className="signin-px signin-px--form">
        <i className="signin-px-s" aria-hidden="true" />
        <i className="signin-px-i" aria-hidden="true" />
        <div className="signin-px-b signin-paper">
          <h1 className="signin-hl">save the rig<em>.</em></h1>
          <p className="signin-lede">
            An account keeps your builds and bookmarked parts, and checks what they cost right now.
          </p>
          {children}
          <p className="signin-legal">
            By signing in you agree to the <Link href="/terms">terms</Link> and the{" "}
            <Link href="/privacy">privacy policy</Link>.
          </p>
        </div>
      </section>

      <div className="signin-px signin-px--perks">
        <i className="signin-px-s" aria-hidden="true" />
        <i className="signin-px-i" aria-hidden="true" />
        <div className="signin-px-b signin-maroon">
          <ul className="signin-perks">
            {PERKS.map(([lead, word]) => (
              <li key={word}>{lead} <b>{word}<em>.</em></b></li>
            ))}
          </ul>
        </div>
      </div>

      <div className="signin-face" aria-hidden="true">
        <div className="signin-ava">
          <span className="signin-ava-shade" />
          <Avatar className="signin-ava-disc" />
        </div>
        <div className="signin-bub-pop">
          <div className="signin-bub"><span>{DEFAULT_STATUS}</span></div>
        </div>
      </div>
    </div>
  );
}
