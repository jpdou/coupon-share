import type { CouponOffer, StoreSummary } from "./data";

let storesPromise: Promise<StoreSummary[]> | null = null;

export function fetchStoreSummaries(): Promise<StoreSummary[]> {
  if (!storesPromise) {
    storesPromise = fetch("/data/stores.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{ stores: StoreSummary[] }>;
      })
      .then((data) => data.stores)
      .catch(() => {
        storesPromise = null;
        return [];
      });
  }
  return storesPromise;
}

export function shardKey(value: string): string {
  const key = String(value).trim().charAt(0).toLowerCase();
  return /[a-z0-9]/.test(key) ? key : "other";
}

const shardCache = new Map<string, Promise<CouponOffer[]>>();

export function fetchOfferShard(key: string): Promise<CouponOffer[]> {
  const cached = shardCache.get(key);
  if (cached) return cached;

  const request = fetch(`/data/offers/${key}.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<{ offers: CouponOffer[] }>;
    })
    .then((data) => data.offers)
    .catch(() => {
      shardCache.delete(key);
      return [];
    });

  shardCache.set(key, request);
  return request;
}

export async function fetchOfferShards(keys: string[]): Promise<CouponOffer[]> {
  const unique = [...new Set(keys)];
  const groups = await Promise.all(unique.map((key) => fetchOfferShard(key)));
  const seen = new Set<string>();

  return groups.flat().filter((offer) => {
    if (seen.has(offer.id)) return false;
    seen.add(offer.id);
    return true;
  });
}
