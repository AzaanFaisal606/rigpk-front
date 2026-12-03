"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { hasAuthHint, signInWithGoogle, useAuthSession } from "@/lib/auth-client";
import { safeNext, signInPath } from "@/lib/next-path";
import { peekPending } from "@/lib/pending";

/** Google's own mark, in its own colors (brand rules: never recolored). */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function GoogleButton({ label, busy, onClick }: { label: string; busy: boolean; onClick?: () => void }) {
  return (
    <button type="button" className="signin-google" onClick={onClick} disabled={busy} aria-busy={busy}>
      <span className="signin-google-in">
        <span className="signin-google-g"><GoogleG /></span>
        <span className="signin-google-t">{label}</span>
      </span>
    </button>
  );
}

/** What the static HTML holds until the panel reads the URL: same size, so nothing moves. */
export function SignInPanelShell() {
  return (
    <div className="signin-panel">
      <GoogleButton label="Continue with Google" busy />
      <p className="signin-msg" />
    </div>
  );
}

function errorText(code: string): string {
  if (code === "access_denied") return "Sign-in was cancelled. Nothing was changed.";
  return "Google sign-in didn't go through. Try again.";
}

const noStorage = () => () => {};

export default function SignInPanel() {
  const params = useSearchParams();
  const router = useRouter();
  const { status } = useAuthSession();
  const next = safeNext(params.get("next"));
  const code = params.get("error");

  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);

  // The hint too: a session that just died must not bounce between here and
  // a page that sends the visitor back.
  const signedIn = status === "signed-in";
  useEffect(() => {
    if (signedIn && hasAuthHint()) router.replace(next);
  }, [signedIn, next, router]);

  // Back from Google's page can restore this one frozen on "Opening Google…".
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      inFlight.current = false;
      setOpening(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const pendingKind = useSyncExternalStore(noStorage, () => peekPending()?.kind ?? null, () => null);

  async function signIn() {
    if (inFlight.current) return;
    inFlight.current = true;
    setOpening(true);
    setFailed(false);
    let ok = false;
    try {
      const { error } = await signInWithGoogle(next, signInPath(next));
      ok = !error;
    } catch {
      // Offline: same message.
    }
    // On success the browser is already on its way to Google.
    if (ok) return;
    inFlight.current = false;
    setOpening(false);
    setFailed(true);
  }

  const busy = opening || status !== "signed-out";
  const label = opening ? "Opening Google…"
    : status === "signed-in" ? "Signing you in…"
    : "Continue with Google";
  const message = failed ? "Google sign-in couldn't start. Check your connection and try again."
    : code && !opening ? errorText(code)
    : null;

  return (
    <div className="signin-panel">
      {pendingKind && (
        <p className="signin-pending">
          {pendingKind === "build"
            ? "Your build is waiting. It gets saved as soon as you're in."
            : "The part you bookmarked gets saved as soon as you're in."}
        </p>
      )}
      <GoogleButton label={label} busy={busy} onClick={signIn} />
      <p className="signin-msg" role="alert">{message}</p>
      {pendingKind === "build" && (
        <Link href="/build?resume=1" prefetch={false} className="signin-back">
          <ArrowLeft size={16} strokeWidth={2.5} strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" />
          Back to the builder
        </Link>
      )}
    </div>
  );
}
