"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteAccount, signInWithGoogle, signOut } from "@/lib/auth-client";

type Step = "rest" | "confirm" | "deleting" | "stale";

/** Sign out, and delete account with its confirm in place. */
export default function AccountActions({ onLeave }: { onLeave: (leaving: boolean) => void }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("rest");
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (step === "confirm" || step === "stale") box.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [step]);

  function cancel() {
    setStep("rest");
    setError(null);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  async function leave() {
    if (leaving) return;
    setLeaving(true);
    setError(null);
    onLeave(true);
    try {
      await signOut();
      router.replace("/");
    } catch {
      setLeaving(false);
      onLeave(false);
      setError("Couldn't sign out. Check your connection.");
    }
  }

  async function remove() {
    setStep("deleting");
    setError(null);
    onLeave(true);
    const result = await deleteAccount();
    if (result === "deleted") {
      router.replace("/");
      return;
    }
    onLeave(false);
    if (result === "stale-session") setStep("stale");
    else {
      setStep("confirm");
      setError("That didn't work. Nothing was deleted.");
    }
  }

  async function signInAgain() {
    setError(null);
    try {
      const res = await signInWithGoogle("/account", "/signin?next=%2Faccount");
      if (res.error) setError("Couldn't reach Google. Try again.");
    } catch {
      setError("Couldn't reach Google. Try again.");
    }
  }

  if (step === "rest") {
    return (
      <div className="acc-acts">
        <button type="button" className="acc-link" onClick={leave} disabled={leaving}>
          {leaving ? "Signing out…" : "Sign out"}
        </button>
        <button ref={opener} type="button" className="acc-link" onClick={() => { setError(null); setStep("confirm"); }}>
          Delete account
        </button>
        {error && <p className="acc-acts-err" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div
      ref={box}
      className="acc-confirm"
      role="group"
      aria-label="Delete account"
      onKeyDown={(e) => { if (e.key === "Escape" && step !== "deleting") cancel(); }}
    >
      {step === "stale" ? (
        <>
          <p>To delete your account, sign in again first. It&apos;s a safety check.</p>
          <button type="button" className="acc-btn acc-btn--p" onClick={signInAgain}><span>Sign in again</span></button>
          <button type="button" className="acc-link" onClick={cancel}>Keep my account</button>
        </>
      ) : (
        <>
          <p>Delete your account, saved builds and saved parts? This can&apos;t be undone.</p>
          <button type="button" className="acc-btn" onClick={cancel} disabled={step === "deleting"}><span>Keep my account</span></button>
          <button type="button" className="acc-link acc-link--bad" onClick={remove} disabled={step === "deleting"}>
            {step === "deleting" ? "Deleting…" : "Yes, delete it"}
          </button>
        </>
      )}
      {error && <p className="acc-acts-err" role="alert">{error}</p>}
    </div>
  );
}
