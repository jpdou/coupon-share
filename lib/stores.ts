import fs from "node:fs";
import path from "node:path";
import {
  CATEGORIES as BASE_CATEGORIES,
  FALLBACK_STORES,
  type OfferWithStore,
  type Store,
} from "./data";

const MERCHANT_DIR = path.join(process.cwd(), "data", "merchants");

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

/**
 * Read crawler output at build time. Missing or invalid files simply fall back
 * to the bundled merchant data, so a new crawl can never break the build.
 */
function loadMerchantFiles(): Store[] {
  let files: string[] = [];

  try {
    files = fs
      .readdirSync(MERCHANT_DIR)
      .filter((file) => file.endsWith(".json"))
      .sort();
  } catch {
    return [];
  }

  const stores: Store[] = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(MERCHANT_DIR, file), "utf8");
      const parsed: unknown = JSON.parse(raw);
      if (!isStore(parsed)) {
        console.warn(`[stores] Skipping ${file}: missing required Store fields`);
        continue;
      }
      stores.push({
        ...parsed,
        offers: parsed.offers.filter(
          (offer) => offer && typeof offer.id === "string" && typeof offer.title === "string"
        ),
      });
    } catch (error) {
      console.warn(`[stores] Skipping ${file}:`, error);
    }
  }

  return stores;
}

function mergeStore(fallback: Store, crawled: Store): Store {
  return {
    ...fallback,
    ...crawled,
    logo: { ...fallback.logo, ...crawled.logo },
    offers: crawled.offers.length ? crawled.offers : fallback.offers,
  };
}

const crawledStores = loadMerchantFiles();
const crawledBySlug = new Map(crawledStores.map((store) => [store.slug, store]));
const fallbackSlugs = new Set(FALLBACK_STORES.map((store) => store.slug));

const mergedFallback = FALLBACK_STORES.map((store) => {
  const crawled = crawledBySlug.get(store.slug);
  return crawled ? mergeStore(store, crawled) : store;
});

const extraStores = crawledStores
  .filter((store) => !fallbackSlugs.has(store.slug))
  .sort((a, b) => a.name.localeCompare(b.name));

export const STORES: Store[] = [...mergedFallback, ...extraStores];

export const STORE_BY_SLUG: Record<string, Store> = Object.fromEntries(
  STORES.map((store) => [store.slug, store])
);

export const ALL_OFFERS: OfferWithStore[] = STORES.flatMap((store) =>
  store.offers.map((offer) => ({ ...offer, store }))
);

export const FEATURED_OFFERS: OfferWithStore[] = ALL_OFFERS.filter(
  (offer) => offer.featured
);

export const CATEGORIES: string[] = [
  ...BASE_CATEGORIES,
  ...Array.from(new Set(STORES.map((store) => store.category))).filter(
    (category) => !BASE_CATEGORIES.includes(category)
  ),
];
