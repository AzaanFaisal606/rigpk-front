// DRAFT — user to review. Wording not approved yet; ships with the accounts UI pass.
// Static: no fetch, no cookies/headers read. Google's OAuth consent screen
// links here, so the URL must stay /terms. Reuses the /privacy page's classes.
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const REPO_URL = "https://github.com/AzaanFaisal606/rigpk-backend";

export const metadata: Metadata = {
  title: "Terms of Service",
  alternates: { canonical: "/terms" },
  description: "The terms for using RigPK and a RigPK account.",
};

export default function TermsPage() {
  return (
    <>
      <Navbar />
      <main className="privacy-main">
        <h1 className="page-title">Terms of service</h1>
        <p className="privacy-updated">Last updated: December 2026</p>

        <div className="privacy-panel">
          <div className="privacy-panel-bar">The short version</div>
          <div className="privacy-panel-body">
            <p className="privacy-text">
              RigPK is a free price comparison site. We don&apos;t sell anything: you buy from the
              retailers. Prices and stock come from retailers&apos; websites and can be wrong or
              out of date, so always confirm with the retailer before you pay.
            </p>
          </div>
        </div>

        <section className="privacy-section">
          <h2 className="privacy-h2">Prices and availability</h2>
          <p className="privacy-text">
            We collect prices and stock from Pakistani retailers&apos; websites, mostly once a week.
            A live availability check asks the retailer at that moment, but it can still be wrong,
            and some retailers can&apos;t be checked live. The retailer&apos;s own price, stock and
            terms are what count. RigPK isn&apos;t responsible for a retailer&apos;s prices,
            products, delivery, warranty or service.
          </p>
          <p className="privacy-text">
            Compatibility checks in the builder are a guide, not a guarantee. Check the
            manufacturer&apos;s specifications for anything you&apos;re unsure about.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Your account</h2>
          <ul className="privacy-list">
            <li>You sign in with your Google account. Keep that account secure.</li>
            <li>One account per person. Don&apos;t sign in as someone else.</li>
            <li>
              Saved builds, bookmarks and live checks have limits (for example, how many builds you
              can save and how often a build can be checked), so the service stays fair and the
              retailers aren&apos;t flooded.
            </li>
            <li>You can delete your account and everything in it at any time from your profile.</li>
          </ul>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Fair use</h2>
          <p className="privacy-text">Don&apos;t:</p>
          <ul className="privacy-list">
            <li>scrape, crawl or copy RigPK in bulk, or use it to build a competing database;</li>
            <li>automate live checks or other account features;</li>
            <li>try to break, overload or get around the site&apos;s limits or security.</li>
          </ul>
          <p className="privacy-text">
            We may suspend or delete accounts that do, and may change or stop any feature at any
            time.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">No warranty</h2>
          <p className="privacy-text">
            RigPK is provided as it is, free of charge, without any warranty. To the extent the law
            allows, we aren&apos;t liable for any loss from using it, including a purchase made on
            the strength of a price or stock status shown here.
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Privacy</h2>
          <p className="privacy-text">
            What we store and why is in the{" "}
            <a className="privacy-link" href="/privacy">
              privacy policy
            </a>
            .
          </p>
        </section>

        <section className="privacy-section">
          <h2 className="privacy-h2">Changes and contact</h2>
          <p className="privacy-text">
            We may update these terms. The date at the top shows the latest version, and using
            RigPK after a change means you accept it. These terms are governed by the laws of
            Pakistan. Questions: open an issue on{" "}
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
