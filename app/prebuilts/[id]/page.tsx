import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PrebuiltSpecPage from "@/components/PrebuiltSpecPage";
import JsonLd from "@/components/JsonLd";
import { getPrebuilt } from "@/lib/prebuilts-api";
import { cleanPrebuiltName, prebuiltDescription, SITE_URL, storeName } from "@/lib/seo";
import { isSafeHref } from "@/lib/safe-url";

interface PageProps {
  params: Promise<{ id: string }>;
}

// `/prebuilts/abc` would otherwise stringify Number(id) as NaN into the API
// URL and rely on the backend 404ing it (M27).
function parseId(id: string): number | null {
  const n = Number(id);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const n = parseId(id);
  const prebuilt = n === null ? null : await getPrebuilt(n);
  if (!prebuilt) return { title: "Pre-Built PC" };
  const title = `${cleanPrebuiltName(prebuilt.name)} Price in Pakistan`;
  const description = prebuiltDescription(prebuilt);
  const url = `/prebuilts/${prebuilt.id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    // Delisted or unpriced: kept for old links, out of the index.
    ...(prebuilt.price_pkr === null && { robots: { index: false, follow: true } }),
    openGraph: {
      title,
      description,
      url,
      ...(prebuilt.thumbnail_url && { images: [{ url: prebuilt.thumbnail_url }] }),
    },
  };
}

export default async function PrebuiltDetailPage({ params }: PageProps) {
  const { id } = await params;
  const n = parseId(id);
  const prebuilt = n === null ? null : await getPrebuilt(n);
  if (!prebuilt) notFound();

  const name = cleanPrebuiltName(prebuilt.name);
  const pageUrl = `${SITE_URL}/prebuilts/${prebuilt.id}`;
  const store = storeName(prebuilt.source);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name,
          description: prebuiltDescription(prebuilt),
          url: pageUrl,
          category: "Pre-built gaming PC",
          ...(prebuilt.thumbnail_url && { image: prebuilt.thumbnail_url }),
          ...(prebuilt.price_pkr != null && {
            offers: {
              "@type": "Offer",
              priceCurrency: "PKR",
              price: prebuilt.price_pkr,
              url: isSafeHref(prebuilt.url) ? prebuilt.url : pageUrl,
              availability: "https://schema.org/InStock",
              seller: { "@type": "Organization", name: store },
            },
          }),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "RigPK", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: "Pre-Built PCs", item: `${SITE_URL}/prebuilts` },
            { "@type": "ListItem", position: 3, name, item: pageUrl },
          ],
        }}
      />
      <Navbar />
      <div className="pb-spec-page-breadcrumb">
        <nav className="crumb-bar pb-spec-crumbs">
          <Link href="/">RIGPK</Link>
          <span>›</span>
          <Link prefetch={false} href="/prebuilts">PRE-BUILTS</Link>
          <span>›</span>
          <span className="pb-spec-breadcrumb-name">{prebuilt.name}</span>
        </nav>
      </div>

      <PrebuiltSpecPage prebuilt={prebuilt} />
      <Footer />
    </>
  );
}
