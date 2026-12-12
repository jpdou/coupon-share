import fs from "node:fs";
import path from "node:path";
import {
  CATEGORIES as BASE_CATEGORIES,
  FALLBACK_STORES,
  type CouponOffer,
  type Store,
  type StoreSummary,
} from "./data";

const CATALOG_PATH = path.join(process.cwd(), "data", "generated", "catalog.json");
const MERCHANT_DIR = path.join(process.cwd(), "data", "merchants");

type Catalog = {
  generatedAt: string;
  stats: { stores: number; offers: number; verified: number };
  categories: string[];
  stores: StoreSummary[];
  popularStores: StoreSummary[];
  featuredOffers: CouponOffer[];
};

let catalogCache: Catalog | null = null;

function readCatalog(): Catalog {
  if (catalogCache) return catalogCache;

  if (!fs.existsSync(CATALOG_PATH)) {
    throw new Error(
      "Missing data/generated/catalog.json. Run `npm run build` or `node scripts/build-catalog.mjs` first."
    );
  }

  catalogCache = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8")) as Catalog;
  return catalogCache;
}

export function getAllStoreSummaries(): StoreSummary[] {
  return readCatalog().stores;
}

export function getStoreSummary(slug: string): StoreSummary | undefined {
  return readCatalog().stores.find((store) => store.slug === slug);
}

export function getStoreSlugs(): string[] {
  return readCatalog().stores.map((store) => store.slug);
}

export function getCategories(): string[] {
  const categories = readCatalog().categories;
  return categories.length ? categories : BASE_CATEGORIES;
}

/** Categories with at least `minStores` merchants, used only by the header nav. */
export function getNavCategories(minStores = 10): string[] {
  const counts = getCategoryCounts();
  return getCategories().filter(
    (category) => (counts.get(category) ?? 0) >= minStores
  );
}

/** Desktop nav order: most stores first, then alphabetical. */
export function getNavCategoriesByStoreCount(minStores = 10): string[] {
  const counts = getCategoryCounts();
  return getCategories()
    .filter((category) => (counts.get(category) ?? 0) >= minStores)
    .sort(
      (a, b) =>
        (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b)
    );
}

function getCategoryCounts(): Map<string, number> {
  const counts = new Map<string, number>();
  for (const store of readCatalog().stores) {
    counts.set(store.category, (counts.get(store.category) ?? 0) + 1);
  }
  return counts;
}

export function getStats(): Catalog["stats"] {
  return readCatalog().stats;
}

export function getPopularStores(limit = 12): StoreSummary[] {
  return readCatalog().stores.slice(0, limit);
}

export function getFeaturedOffers(limit = 6): CouponOffer[] {
  return readCatalog().featuredOffers.slice(0, limit);
}

const storeCache = new Map<string, Store>();

function isStore(value: unknown): value is Store {
  if (!value || typeof value !== "object") return false;
  const store = value as Partial<Store>;
  return (
    typeof store.slug === "string" &&
    typeof store.name === "string" &&
    typeof store.category === "string" &&
    Array.isArray(store.offers)
  );
}

function mergeStore(fallback: Store, crawled: Store): Store {
  return {
    ...fallback,
    ...crawled,
    logo: { ...fallback.logo, ...crawled.logo },
    offers: crawled.offers.length ? crawled.offers : fallback.offers,
  };
}

/**
 * Reads a single merchant file instead of materialising the whole catalog,
 * which keeps per-page build memory flat for thousands of pages.
 */
export function getStoreBySlug(slug: string): Store | undefined {
  if (!/^[a-z0-9-]+$/.test(slug)) return undefined;
  if (storeCache.has(slug)) return storeCache.get(slug);

  const fallback = FALLBACK_STORES.find((store) => store.slug === slug);
  let crawled: Store | undefined;

  try {
    const file = path.join(MERCHANT_DIR, `${slug}.json`);
    if (fs.existsSync(file)) {
      const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
      if (isStore(parsed)) crawled = parsed;
    }
  } catch {
    crawled = undefined;
  }

  const store = fallback && crawled ? mergeStore(fallback, crawled) : crawled || fallback;
  if (store) storeCache.set(slug, store);
  return store;
}

export function getSimilarStores(store: Store, limit = 3): StoreSummary[] {
  const summaries = getAllStoreSummaries();
  const sameCategory = summaries.filter(
    (item) => item.slug !== store.slug && item.category === store.category
  );

  if (sameCategory.length < limit) {
    const fillers = summaries
      .filter(
        (item) =>
          item.slug !== store.slug &&
          !sameCategory.some((entry) => entry.slug === item.slug)
      )
      .sort((a, b) => b.rating - a.rating);

    for (const filler of fillers) {
      if (sameCategory.length >= limit) break;
      sameCategory.push(filler);
    }
  }

  return sameCategory.slice(0, limit);
}

/** Same-category stores only, for the "more in this category" section. */
export function getSameCategoryStores(
  store: Store,
  limit = 5
): StoreSummary[] {
  return getAllStoreSummaries()
    .filter(
      (item) => item.slug !== store.slug && item.category === store.category
    )
    .slice(0, limit);
}
