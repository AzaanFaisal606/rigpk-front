// DRAFT — user to review. Wording not approved yet; ships with the accounts UI pass.
// Static: no fetch, no cookies/headers read. Google's OAuth consent screen
// links here, so the URL must stay /privacy.
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const REPO_URL = "https://github.com/AzaanFaisal606/rigpk-backend";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/privacy" },
  description: "What RigPK stores when you sign in with Google, why, and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <>
      <Navbar />
      <main className="privacy-main">
        <h1 className="page-title">Privacy policy</h1>
        <p className="privacy-updated">Last updated: December 2026</p>

        <div className="privacy-panel">
          <div className="privacy-panel-bar">The short version</div>
          <div className="privacy-panel-body">
            <p className="privacy-text">
              You can browse RigPK, compare prices and plan a build without an account. An
              account is only needed to save builds, bookmark parts and check live availability.
              We keep what those features need, we never sell it or share it with advertisers,
              and you can delete all of it yourself at any time.
            </p>
          </div>
        </div>

        <section className="privacy-section">
          <h2 className="privacy-h2">What we store</h2>
          <p className="privacy-text">When you sign in with Google, we receive and store:</p>
          <ul className="privacy-list">
            <li>your Google account ID, so we can recognise you next time;</li>
            <li>your email address;</li>
            <li>your name and profile picture link (you can change the name we show).</li>
          </ul>
          <p className="privacy-text">And, when you use the features:</p>
          <ul className="privacy-list">
            <li>the builds you save, with each part, its price when you saved it and the quantity;</li>
            <li>the parts you bookmark;</li>
            <li>the status line you write on your account page;</li>
            <li>
              the results of live availability checks you run on a saved build (in stock or not,
              and the retailer&apos;s price at that moment).
            </li>
          </ul>
          <p className="privacy-text">
            We also keep sign-in sessions (with the browser and IP address they were created from)
            so you stay signed in, and they expire on their own. We don&apos;t ask Google for your
            contacts, files, or anything beyond your basic profile and email.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Why</h2>
          <p className="privacy-text">
            Only to run your account: to sign you in, to show you your saved builds and bookmarks,
            and to check your builds against retailers when you ask. Your name and picture are
            shown only to you. There are no public profiles. We don&apos;t send marketing email.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Who we share it with</h2>
          <p className="privacy-text">
            Nobody, for their own use. We don&apos;t sell, rent or trade your data. It is stored
            and processed by the services that run RigPK:
          </p>
          <ul className="privacy-list">
            <li>Vercel, which hosts the website and handles sign-in;</li>
            <li>Render, which hosts the API that serves your builds and bookmarks;</li>
            <li>Turso, the database that stores everything above;</li>
            <li>Google, which you sign in with.</li>
          </ul>
          <p className="privacy-text">
            A live availability check asks each retailer for a product page or price. It sends
            the product, never anything about you.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Cookies</h2>
          <p className="privacy-text">
            Signing in sets cookies that keep your session, plus a small cookie that only records
            that this browser has signed in, so pages don&apos;t check for a session when nobody
            is signed in. We don&apos;t use advertising or tracking cookies.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Deleting your data</h2>
          <p className="privacy-text">
            Delete account, on your profile, removes your account, your saved builds, your
            bookmarks and your live-check results straight away. Build links you shared earlier
            keep working, because a shared link holds only the parts, not who made it. You can
            also remove Google access from your Google account settings at any time.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Contact</h2>
          <p className="privacy-text">
            Questions or requests: open an issue on{" "}
            <a className="privacy-link" href={REPO_URL} target="_blank" rel="noopener noreferrer">
              RigPK&apos;s GitHub repository
            </a>
            .
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}
