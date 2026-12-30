import type { Metadata } from "next";
import { getSetting } from "@/lib/admin/settings";
import { getSiteUrl } from "@/lib/site";
import RouteProgress from "@/components/RouteProgress";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const [general, seo] = await Promise.all([getSetting("general"), getSetting("seo")]);
  const verification = {
    ...(seo.googleSiteVerification ? { google: seo.googleSiteVerification } : {}),
    ...(seo.bingSiteVerification
      ? { other: { "msvalidate.01": seo.bingSiteVerification } }
      : {}),
  };

  return {
    metadataBase: new URL(getSiteUrl()),
    applicationName: general.storeName,
    title: {
      default: general.storeName,
      template: seo.titleTemplate,
    },
    description: seo.metaDescription,
    icons: general.favicon ? { icon: general.favicon } : undefined,
    openGraph: {
      type: "website",
      siteName: general.storeName,
      locale: "en_RW",
      title: general.storeName,
      description: seo.metaDescription,
      images: seo.ogImage ? [seo.ogImage] : undefined,
    },
    twitter: {
      card: seo.ogImage ? "summary_large_image" : "summary",
      title: general.storeName,
      description: seo.metaDescription,
      ...(seo.ogImage ? { images: [seo.ogImage] } : {}),
    },
    ...(Object.keys(verification).length ? { verification } : {}),
    robots: seo.indexable ? undefined : { index: false, follow: false },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-white font-sans antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[8px] focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to main content
        </a>
        <RouteProgress />
        {children}
      </body>
    </html>
  );
}
