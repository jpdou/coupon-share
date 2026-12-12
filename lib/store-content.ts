import type { Offer, Store } from "./data";
import { formatDate } from "./utils";

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function splitOffers(offers: Offer[], today = todayIso()) {
  const active = offers.filter((offer) => !offer.expires || offer.expires >= today);
  const expired = offers
    .filter((offer) => Boolean(offer.expires) && offer.expires < today)
    .sort((a, b) => b.expires.localeCompare(a.expires));
  return { active, expired };
}

export function offerExpiryLabel(offer: { expires: string }): string {
  return offer.expires ? formatDate(offer.expires) : "No expiry listed";
}

/** What an offer applies to, based only on the wording in its title. */
export function offerApplicability(title: string): string {
  const value = title.toLowerCase();
  if (/(new customer|first order|first purchase)/.test(value)) {
    return "First orders";
  }
  if (/(member|rewards|email|newsletter|sign.?up|app only)/.test(value)) {
    return "Eligible members / sign-ups";
  }
  if (/(3\+ items|buy one|buy 1|buy 2|buy 3|bogo)/.test(value)) {
    return "Multi-item / BOGO orders";
  }
  if (
    /(storewide|sitewide|all items|everything|your order|your purchase|entire order)/.test(
      value
    )
  ) {
    return "Storewide";
  }
  return "See offer title and terms";
}

/** Minimum spend explicitly stated in the offer title, if any. */
export function offerMinimumSpend(title: string): string | null {
  const patterns = [
    /orders?\s+(?:of|over|above)?\s*\$(\d+)/i,
    /\$(\d+)\s*\+/,
    /(?:spend|spending)\s+\$(\d+)/i,
    /minimum (?:order|purchase|spend)\s*(?:of\s*)?\$(\d+)/i,
    /\$(\d+)\s+(?:minimum|or more)/i,
  ];

  for (const pattern of patterns) {
    const match = title.match(pattern);
    if (match) return `$${match[1]}`;
  }
  return null;
}

function wordCount(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function truncateWords(value: string, maxWords: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  const words = clean.split(" ").filter(Boolean);
  if (words.length <= maxWords) return clean;
  return `${words.slice(0, maxWords).join(" ").replace(/[.,;:!?]$/, "")}…`;
}

export function buildStoreIntro(
  store: Store,
  activeCount: number,
  expiredCount: number,
  verifiedCount: number
): string {
  const source = truncateWords(store.about || store.tagline, 80);
  const verification =
    verifiedCount === 0
      ? "No active offer is marked as verified in the data, so no verification timestamp is available"
      : `${verifiedCount} active offer${verifiedCount === 1 ? " is" : "s are"} marked as verified, although the data does not include a per-offer verification timestamp`;

  let intro = `${store.name} is a ${store.category.toLowerCase()} merchant listed on CouponShare. ${source} This page currently lists ${activeCount} active offer${activeCount === 1 ? "" : "s"} and ${expiredCount} expired offer${expiredCount === 1 ? "" : "s"}. ${verification}.`;

  if (store.rating) {
    intro += ` The merchant record shows a ${store.rating} rating from ${store.reviews.toLocaleString("en-US")} reviews.`;
  }
  if (store.shipping) intro += ` Shipping: ${store.shipping}.`;
  if (store.returns) intro += ` Returns: ${store.returns}.`;
  intro += ` Expiry dates, minimum spends and eligibility are taken from each offer listing; confirm them at checkout.`;

  if (wordCount(intro) < 100) {
    intro += ` The merchant is filed under ${store.category}, and this page currently holds ${store.offers.length} recorded offers in total.`;
  }
  if (wordCount(intro) < 100) {
    intro += ` Each active listing shows the details available in the merchant data, including any stated minimum spend and expiry date.`;
  }
  if (wordCount(intro) > 200) {
    intro = truncateWords(intro, 200);
  }
  return intro;
}

export const STORE_STEPS = [
  {
    title: "Pick a live offer",
    text: "Check the expiry, minimum spend and verification status before you start shopping.",
  },
  {
    title: "Open the offer",
    text: "Use the offer link to reach the redemption destination. If a code is required, reveal it on the listing.",
  },
  {
    title: "Shop at the merchant",
    text: "Add eligible items to your cart on the merchant's website.",
  },
  {
    title: "Apply at checkout",
    text: "Enter the code or use the offer link before you confirm payment.",
  },
  {
    title: "Confirm the total",
    text: "Check the discount, shipping cost and final order total before completing the purchase.",
  },
];

export function buildStoreNotes(store: Store): string[] {
  const notes = [
    "Offer details come from each merchant listing; check the terms, expiry and minimum spend before redeeming.",
    "A code may be required. If so, reveal it on the offer before you shop.",
    "Expired offers are kept in the archive below and are not redeemable.",
  ];
  if (store.shipping) notes.push(`Shipping: ${store.shipping}.`);
  if (store.returns) notes.push(`Returns: ${store.returns}.`);
  notes.push(
    "Verification status is shown per offer; no per-offer verification timestamp is included in the data."
  );
  return notes;
}

export function getStoreFaqsContent(
  store: Store,
  active: Offer[],
  expired: Offer[]
): { question: string; answer: string }[] {
  const verifiedCount = active.filter((offer) => offer.verified).length;
  const dates = [...new Set(active.map((offer) => offer.expires).filter(Boolean))].sort();
  const firstDate = dates[0];
  const lastDate = dates[dates.length - 1];
  const expiryRange =
    firstDate && lastDate
      ? firstDate === lastDate
        ? `on ${formatDate(firstDate)}`
        : `between ${formatDate(firstDate)} and ${formatDate(lastDate)}`
      : "";

  const faqs = [
    {
      question: `How many ${store.name} offers are live right now?`,
      answer: `This page currently lists ${active.length} active offers and keeps ${expired.length} expired offers in an archive.`,
    },
    {
      question: `How do I use a ${store.name} offer?`,
      answer:
        "Choose an active offer, open its listing and follow the redemption link. If the listing requires a code, reveal it and paste it into the promo code field at checkout before you confirm payment.",
    },
    {
      question: `Are these ${store.name} offers verified?`,
      answer:
        verifiedCount === 0
          ? "None of the active offers is marked as verified in our data, so no verification timestamp is available. Confirm the code and discount at checkout."
          : `${verifiedCount} of the ${active.length} active offers ${verifiedCount === 1 ? "is" : "are"} marked as verified. The data does not include a per-offer verification timestamp, so confirm the code at checkout.`,
    },
    {
      question: `When do ${store.name} offers expire?`,
      answer:
        active.length === 0
          ? `There are no active offers at the moment; all ${expired.length} recorded offers are archived as expired.`
          : expiryRange
            ? `Active offers expire ${expiryRange}. Expired offers are moved to the archive and are not redeemable.`
            : "The active offers do not include a listed expiry date. Check each offer listing before you shop.",
    },
    {
      question: `What does ${store.name} sell?`,
      answer: `${store.tagline} ${truncateWords(store.about, 45)}`.trim(),
    },
    {
      question: `Where can I use these ${store.name} offers?`,
      answer: `Open the offer on this page and follow its redemption link. The merchant website is ${store.website} (${store.websiteUrl}).`,
    },
  ];

  if (store.shipping) {
    faqs.push({
      question: `Does ${store.name} offer free shipping?`,
      answer: `The merchant listing states: ${store.shipping}. Check the offer terms for any shipping exclusions.`,
    });
  }
  if (store.returns) {
    faqs.push({
      question: `What is ${store.name}'s return policy?`,
      answer: `The merchant listing states: ${store.returns}. Check the offer terms and the store's policy before ordering.`,
    });
  }

  return faqs.slice(0, 8);
}
