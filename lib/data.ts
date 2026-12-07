/* CouponShare types and fallback merchant data. */
import fallbackData from "@/data/fallback-stores.json";

export type Offer = {
  id: string;
  type: "code" | "deal";
  badge: string;
  badgeSub: string;
  title: string;
  description: string;
  code?: string;
  expires: string;
  verified: boolean;
  uses: number;
  terms: string;
  featured?: boolean;
};

export type Store = {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  rating: number;
  reviews: number;
  about: string;
  website: string;
  websiteUrl: string;
  founded: number;
  shipping: string;
  returns: string;
  logo: { text: string; bg: string; imageUrl?: string; alt?: string };
  offers: Offer[];
};

/** Lightweight merchant record used by lists, cards and search. */
export type StoreSummary = {
  slug: string;
  name: string;
  category: string;
  tagline: string;
  rating: number;
  reviews: number;
  logo: { text: string; bg: string; imageUrl?: string; alt?: string };
  offerCount: number;
  bestPercent: number | null;
};

/** Minimal merchant fields embedded in search results and saved coupons. */
export type CouponStore = Pick<
  Store,
  "slug" | "name" | "category" | "logo" | "websiteUrl"
>;

/** Offer shape used by client-side cards; search shards omit heavy fields. */
export type CouponOffer = Omit<Offer, "uses" | "terms"> & {
  uses?: number;
  terms?: string;
  store: CouponStore;
};

export const CATEGORIES: string[] = [
  "Jewelry",
  "Fashion",
  "Beauty",
  "Travel",
  "Electronics",
  "Home & Living",
  "Food & Drink",
];

export const FALLBACK_STORES: Store[] = fallbackData as unknown as Store[];
