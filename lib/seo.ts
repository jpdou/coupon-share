import type { Offer, Store, StoreSummary } from "./data";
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

/** FAQ copy shared by the visible accordion and the FAQPage JSON-LD. */
export function getStoreFaqs(store: Store): { question: string; answer: string }[] {
  const percent = bestPercent(store);
  const topOffer = topOfferOf(store);

  return [
    {
      question: `How do I use a ${store.name} coupon code?`,
      answer: `Add your items to the cart on ${store.website}, then paste the code into the promo code box at checkout and apply it. The discount should appear before you confirm payment.`,
    },
    {
      question: `Are these ${store.name} coupon codes verified?`,
      answer: `Offers marked "Verified" have been tested by our team and confirmed with the merchant. Codes can still expire early if the store changes its promotion, so check the expiry date before you shop.`,
    },
    {
      question: `What is the best ${store.name} discount right now?`,
      answer: topOffer
        ? percent
          ? `Our strongest current offer is ${topOffer.title} — up to ${percent}% off. It is updated daily, so bookmark this page before your next order.`
          : `Our strongest current offer is ${topOffer.title}. It is updated daily, so bookmark this page before your next order.`
        : `We don't have a live ${store.name} offer right now. New codes are checked every day, so check back soon or browse similar stores.`,
    },
    {
      question: `Can I combine multiple ${store.name} coupons?`,
      answer:
        "Most stores allow only one promo code per order, and some exclude clearance or gift cards. Check the terms under each offer for the exact restrictions.",
    },
    {
      question: `When are new ${store.name} coupons added?`,
      answer:
        "We scan for new offers every day and publish fresh codes as soon as they are confirmed. Save this store or join our weekly email to get them first.",
    },
  ];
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
    foundingDate: String(store.founded),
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
  const percent = bestPercent(store);
  const discount = percent ? `up to ${percent}% off` : "fresh deals daily";
  const tagline = /[.!?]$/.test(store.tagline)
    ? store.tagline
    : `${store.tagline}.`;
  return `${store.name} coupons and promo codes: ${store.offers.length} live offers with ${discount}. ${tagline}`;
}
