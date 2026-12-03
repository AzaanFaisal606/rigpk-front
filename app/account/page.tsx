import { Suspense } from "react";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountPage from "@/components/account/AccountPage";
import AccountSkeleton from "@/components/account/AccountSkeleton";

// A static shell: everything personal is fetched in the browser, so this page
// is one cached file for everybody.
export const metadata: Metadata = {
  title: "Your account",
  description: "Your saved PC builds and parts on RigPK.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <Navbar />
      <main className="acc-main">
        <Suspense fallback={<AccountSkeleton />}>
          <AccountPage />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
