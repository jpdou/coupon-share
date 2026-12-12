import type { Offer, Store, StoreSummary } from "./data";
import { splitOffers } from "./store-content";
import { bestPercent } from "./utils";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.couponshare.com"
).replace(/\/+$/, "");

export const SITE_NAME = "CouponShare";

export const SITE_DESCRIPTION =
  "Search verified coupon codes and exclusive deals from Jeulia, Nike, Sephora, Expedia and more. Updated daily, free to use.";

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function storePath(slug: string): string {
  return `/coupons/${slug}/`;
}

export function topOfferOf(store: Store): Offer | undefined {
  return [...store.offers].sort(
    (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
  )[0];
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    inLanguage: "en-US",
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description:
      "Independent coupon aggregator publishing verified promo codes and hand-checked deals.",
  };
}

/** @param items path must be a site-relative route such as "/coupons/jeulia/". */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function storeJsonLd(store: Store) {
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    "@id": `${absoluteUrl(storePath(store.slug))}#store`,
    name: store.name,
    description: store.about,
    url: store.websiteUrl,
    sameAs: [store.websiteUrl],
    ...(store.founded ? { foundingDate: String(store.founded) } : {}),
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: store.rating,
      reviewCount: store.reviews,
      bestRating: 5,
      worstRating: 1,
    },
  };
}

export function storeOffersJsonLd(store: Store) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${store.name} coupons and promo codes`,
    description: `All ${store.offers.length} live ${store.name} offers, including coupon codes and deals.`,
    url: absoluteUrl(storePath(store.slug)),
    numberOfItems: store.offers.length,
    itemListElement: store.offers.map((offer, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Offer",
        "@id": `${absoluteUrl(storePath(store.slug))}#${offer.id}`,
        name: offer.title,
        description: `${offer.description} ${offer.terms}`,
        url: `${absoluteUrl(storePath(store.slug))}#${offer.id}`,
        category: offer.type === "code" ? "Coupon code" : "Deal",
        availability: "https://schema.org/InStock",
        validThrough: offer.expires,
        seller: {
          "@type": "Organization",
          name: store.name,
          url: store.websiteUrl,
        },
      },
    })),
  };
}

export function faqJsonLd(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

export function storesCollectionJsonLd(stores: StoreSummary[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/coupons/#collection`,
    name: "All coupon stores",
    description:
      "Browse every store on CouponShare and find verified codes for your next order.",
    url: `${SITE_URL}/coupons/`,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      name: "Coupon stores",
      numberOfItems: stores.length,
      itemListElement: stores.map((store, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: store.name,
        url: absoluteUrl(storePath(store.slug)),
      })),
    },
  };
}

export function storesItemListJsonLd(stores: StoreSummary[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Coupon stores on CouponShare",
    numberOfItems: stores.length,
    itemListElement: stores.map((store, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Store",
        name: store.name,
        url: absoluteUrl(storePath(store.slug)),
        description: store.tagline,
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: store.rating,
          reviewCount: store.reviews,
          bestRating: 5,
          worstRating: 1,
        },
      },
    })),
  };
}

export function storeSummary(store: Store): string {
  const { active } = splitOffers(store.offers);
  const percent = bestPercent({ offers: active });
  const discount = percent ? `up to ${percent}% off` : "current deals";
  const tagline = /[.!?]$/.test(store.tagline)
    ? store.tagline
    : `${store.tagline}.`;
  const count = active.length
    ? `${active.length} active offers`
    : "no active offers right now";
  return `${store.name} coupons and promo codes: ${count} with ${discount}. ${tagline}`;
}
