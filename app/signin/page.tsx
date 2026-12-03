// Static: `next` and `error` are read in the browser, so no request renders this.
import { Suspense } from "react";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import SignInStage from "@/components/signin/SignInStage";
import SignInPanel, { SignInPanelShell } from "@/components/signin/SignInPanel";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to RigPK with Google to save builds and parts.",
  alternates: { canonical: "/signin" },
  robots: { index: false, follow: true },
};

export default function SignInPage() {
  return (
    <>
      <Navbar />
      <main className="signin-main">
        <SignInStage>
          <Suspense fallback={<SignInPanelShell />}>
            <SignInPanel />
          </Suspense>
        </SignInStage>
      </main>
      <Footer />
    </>
  );
}
