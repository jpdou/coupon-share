import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const merchantDir = path.join(root, "data", "merchants");
const generatedDir = path.join(root, "data", "generated");
const publicDataDir = path.join(root, "public", "data");
const publicOfferDir = path.join(publicDataDir, "offers");
const fallbackPath = path.join(root, "data", "fallback-stores.json");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function isStore(value) {
  return (
    value &&
    typeof value === "object" &&
    typeof value.slug === "string" &&
    typeof value.name === "string" &&
    typeof value.category === "string" &&
    Array.isArray(value.offers)
  );
}

function bestPercent(offers) {
  const values = offers
    .filter((offer) => typeof offer.badge === "string" && offer.badge.endsWith("%"))
    .map((offer) => parseInt(offer.badge, 10))
    .filter((value) => !Number.isNaN(value));
  return values.length ? Math.max(...values) : null;
}

function storeSummary(store) {
  return {
    slug: store.slug,
    name: store.name,
    category: store.category,
    tagline: store.tagline,
    rating: store.rating,
    reviews: store.reviews,
    logo: store.logo,
    offerCount: store.offers.length,
    bestPercent: bestPercent(store.offers),
  };
}

function couponStore(store) {
  return {
    slug: store.slug,
    name: store.name,
    category: store.category,
    logo: store.logo,
    websiteUrl: store.websiteUrl,
  };
}

/** Compact offer record for client search; heavy terms/uses stay on store pages. */
function offerSummary(offer, store) {
  return {
    id: offer.id,
    type: offer.type,
    badge: offer.badge,
    badgeSub: offer.badgeSub,
    title: offer.title,
    description: offer.description,
    ...(offer.code ? { code: offer.code } : {}),
    expires: offer.expires,
    verified: Boolean(offer.verified),
    ...(offer.featured ? { featured: true } : {}),
    store: couponStore(store),
  };
}

function shardKey(slug) {
  const key = String(slug).charAt(0).toLowerCase();
  return /[a-z0-9]/.test(key) ? key : "other";
}

function mergeStore(fallback, crawled) {
  return {
    ...fallback,
    ...crawled,
    logo: { ...fallback.logo, ...crawled.logo },
    offers: crawled.offers.length ? crawled.offers : fallback.offers,
  };
}

function loadCrawledStores() {
  const files = fs
    .readdirSync(merchantDir)
    .filter((file) => file.endsWith(".json"))
    .sort();

  const stores = [];
  let skipped = 0;

  for (const file of files) {
    try {
      const parsed = readJson(path.join(merchantDir, file));
      if (!isStore(parsed)) {
        skipped += 1;
        continue;
      }
      stores.push({
        ...parsed,
        offers: parsed.offers.filter(
          (offer) =>
            offer &&
            typeof offer.id === "string" &&
            typeof offer.title === "string"
        ),
      });
    } catch {
      skipped += 1;
    }
  }

  if (skipped) {
    console.warn(`[catalog] skipped ${skipped} invalid merchant file(s)`);
  }

  return stores;
}

function resetDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const fallbackStores = readJson(fallbackPath);
const crawledStores = loadCrawledStores();
const crawledBySlug = new Map(crawledStores.map((store) => [store.slug, store]));
const fallbackSlugs = new Set(fallbackStores.map((store) => store.slug));

const mergedFallback = fallbackStores.map((store) => {
  const crawled = crawledBySlug.get(store.slug);
  return crawled ? mergeStore(store, crawled) : store;
});

const extraStores = crawledStores
  .filter((store) => !fallbackSlugs.has(store.slug))
  .sort((a, b) => a.name.localeCompare(b.name));

const stores = [...mergedFallback, ...extraStores];
const summaries = stores.map(storeSummary);

const allOffers = stores.flatMap((store) =>
  store.offers.map((offer) => ({ offer, store }))
);
const verifiedOffers = allOffers.filter(({ offer }) => offer.verified);

const featured = allOffers
  .filter(({ offer }) => offer.featured)
  .sort((a, b) => Number(b.offer.verified) - Number(a.offer.verified));
const fillers = allOffers
  .filter(({ offer }) => !offer.featured && offer.verified)
  .sort((a, b) => (b.offer.uses || 0) - (a.offer.uses || 0));
const featuredOffers = [...featured, ...fillers]
  .slice(0, 24)
  .map(({ offer, store }) => offerSummary(offer, store));

const categories = [
  ...new Set([
    "Jewelry",
    "Fashion",
    "Beauty",
    "Travel",
    "Electronics",
    "Home & Living",
    "Food & Drink",
    ...summaries.map((store) => store.category),
  ]),
];

const catalog = {
  generatedAt: new Date().toISOString(),
  stats: {
    stores: stores.length,
    offers: allOffers.length,
    verified: verifiedOffers.length,
  },
  categories,
  stores: summaries,
  popularStores: summaries.slice(0, 12),
  featuredOffers,
};

fs.mkdirSync(generatedDir, { recursive: true });
fs.writeFileSync(
  path.join(generatedDir, "catalog.json"),
  JSON.stringify(catalog)
);

resetDir(publicDataDir);
fs.writeFileSync(
  path.join(publicDataDir, "stores.json"),
  JSON.stringify({ generatedAt: catalog.generatedAt, stores: summaries })
);

fs.mkdirSync(publicOfferDir, { recursive: true });
const shards = new Map();

for (const { offer, store } of allOffers) {
  const key = shardKey(store.slug);
  if (!shards.has(key)) shards.set(key, []);
  shards.get(key).push(offerSummary(offer, store));
}

for (const [key, offers] of [...shards].sort(([a], [b]) => a.localeCompare(b))) {
  fs.writeFileSync(
    path.join(publicOfferDir, `${key}.json`),
    JSON.stringify({ generatedAt: catalog.generatedAt, offers })
  );
}

console.log(
  `[catalog] ${stores.length} stores, ${allOffers.length} offers, ` +
    `${featuredOffers.length} featured, ${shards.size} offer shards`
);
