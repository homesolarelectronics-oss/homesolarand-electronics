import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { getSetting } from "@/lib/admin/settings";
import { getSiteUrl } from "@/lib/site";
import RouteProgress from "@/components/RouteProgress";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { THEME_INIT_SCRIPT } from "@/lib/theme-script";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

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
    icons: {
      icon: general.favicon || "/icons/icon-192.png",
      shortcut: general.favicon || "/icons/icon-192.png",
      apple: "/icons/icon-192.png",
    },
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
    <html lang="en" className={ibmPlexSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-white font-sans text-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
        >
          Skip to main content
        </a>
        <RouteProgress />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
