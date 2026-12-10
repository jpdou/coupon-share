import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { JsonLd } from "@/components/JsonLd";
import { SavedProvider } from "@/components/SavedProvider";
import {
  getCategories,
  getNavCategories,
  getNavCategoriesByStoreCount,
  getPopularStores,
} from "@/lib/catalog";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  organizationJsonLd,
  websiteJsonLd,
} from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "CouponShare — Verified Coupon Codes & Deals",
    template: "%s | CouponShare",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "CouponShare — Verified Coupon Codes & Deals",
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "CouponShare — Verified Coupon Codes & Deals",
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#3f8f2f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const categories = getCategories();
  const navCategories = getNavCategories(10);
  const desktopCategories = getNavCategoriesByStoreCount(10);
  const popularStores = getPopularStores(6);

  return (
    <html lang="en">
      <body>
        <JsonLd data={websiteJsonLd()} />
        <JsonLd data={organizationJsonLd()} />
        <SavedProvider>
          <div className="flex min-h-screen flex-col">
            <Header
              categories={navCategories}
              desktopCategories={desktopCategories}
            />
            <main className="flex-1">{children}</main>
            <Footer popularStores={popularStores} categories={categories} />
          </div>
        </SavedProvider>
      </body>
    </html>
  );
}
