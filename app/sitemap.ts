import type { MetadataRoute } from "next";
import { getAllStoreSummaries } from "@/lib/catalog";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [
    {
      url: `${SITE_URL}/`,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/coupons/`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/coupons/all-brands/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...getAllStoreSummaries().map((store) => ({
      url: `${SITE_URL}/coupons/${store.slug}/`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
