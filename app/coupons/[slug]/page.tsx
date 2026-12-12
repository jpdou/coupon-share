import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StorePageContent } from "@/components/StorePageContent";
import { getStoreBySlug, getStoreSlugs } from "@/lib/catalog";
import { storePath, storeSummary } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return getStoreSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store) return {};

  const title = `${store.name} Coupons & Promo Codes`;
  const description = storeSummary(store);

  return {
    title,
    description,
    alternates: { canonical: storePath(store.slug) },
    openGraph: {
      type: "website",
      title,
      description,
      url: storePath(store.slug),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store) notFound();

  return <StorePageContent store={store} />;
}
