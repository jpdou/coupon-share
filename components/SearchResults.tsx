"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CouponCard } from "@/components/CouponCard";
import { Icon } from "@/components/Icons";
import { EmptyState, PageHero } from "@/components/PageHero";
import { StoreCard, storeGridClass } from "@/components/StoreCard";
import type { CouponOffer, StoreSummary } from "@/lib/data";
import {
  fetchOfferShards,
  fetchStoreSummaries,
  shardKey,
} from "@/lib/client-data";

export function SearchResults() {
  const searchParams = useSearchParams();
  const query = (searchParams.get("q") || "").trim();
  const needle = query.toLowerCase();

  const [stores, setStores] = useState<StoreSummary[] | null>(null);
  const [offers, setOffers] = useState<CouponOffer[] | null>(null);

  useEffect(() => {
    let active = true;
    void fetchStoreSummaries().then((data) => {
      if (active) setStores(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const matchingStores = useMemo(() => {
    if (!needle || !stores) return [];
    return stores.filter(
      (store) =>
        store.name.toLowerCase().includes(needle) ||
        store.category.toLowerCase().includes(needle) ||
        store.tagline.toLowerCase().includes(needle)
    );
  }, [needle, stores]);

  useEffect(() => {
    if (!needle) {
      setOffers(null);
      return;
    }

    let active = true;
    setOffers(null);

    const keys = [
      shardKey(needle),
      ...matchingStores.slice(0, 6).map((store) => shardKey(store.slug)),
    ];

    void fetchOfferShards(keys).then((data) => {
      if (!active) return;
      setOffers(
        data
          .filter(
            (offer) =>
              offer.title.toLowerCase().includes(needle) ||
              offer.description.toLowerCase().includes(needle) ||
              (offer.code ? offer.code.toLowerCase().includes(needle) : false) ||
              offer.store.name.toLowerCase().includes(needle)
          )
          .slice(0, 40)
      );
    });

    return () => {
      active = false;
    };
  }, [needle, matchingStores]);

  if (!query) {
    return (
      <>
        <PageHero
          title="Search CouponShare"
          description="Find verified coupon codes and deals by store, category or code."
          crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
        />
        <section className="py-8 sm:py-[58px]">
          <div className="container-page">
            <EmptyState
              title="What are you shopping for?"
              text='Try searching for a store like "Jeulia" or a category like "Travel".'
              icon={<Icon name="search" className="h-[26px] w-[26px]" />}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {(stores ?? [])
                    .slice(0, 5)
                    .map((store) => (
                      <Link
                        key={store.slug}
                        href={`/coupons/${store.slug}/`}
                        className="chip"
                      >
                        {store.name}
                      </Link>
                    ))}
                </div>
              }
            />
          </div>
        </section>
      </>
    );
  }

  const loading = stores === null || offers === null;
  const offerResults = offers ?? [];

  return (
    <>
      <PageHero
        title="Search results"
        description={
          loading
            ? `Searching for “${query}”…`
            : `${offerResults.length} result${offerResults.length === 1 ? "" : "s"} for “${query}”`
        }
        crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
        extra={
          <Link href="/coupons/" className="btn btn-outline">
            Browse all stores <Icon name="arrowRight" className="h-[15px] w-[15px]" />
          </Link>
        }
      />

      <section className="py-8 sm:py-[58px]">
        <div className="container-page">
          {matchingStores.length ? (
            <>
              <div className="section-head">
                <div>
                  <h2>Matching stores</h2>
                </div>
              </div>
              <div className={storeGridClass}>
                {matchingStores.slice(0, 12).map((store) => (
                  <StoreCard key={store.slug} store={store} />
                ))}
              </div>
            </>
          ) : null}

          {offerResults.length ? (
            <>
              <div className={`section-head ${matchingStores.length ? "mt-8 sm:mt-11" : ""}`}>
                <div>
                  <h2>Matching coupons</h2>
                  <p>Reveal a code and copy it in one click.</p>
                </div>
              </div>
              <div className="flex flex-col gap-3.5">
                {offerResults.map((offer) => (
                  <CouponCard key={offer.id} offer={offer} showStore />
                ))}
              </div>
            </>
          ) : null}

          {loading ? (
            <p className="py-10 text-center text-sm text-muted">
              Loading search results…
            </p>
          ) : !matchingStores.length && !offerResults.length ? (
            <EmptyState
              title="No matches found"
              text={`We couldn't find any coupons for “${query}”. Try a different store or browse all coupons.`}
              icon={<Icon name="search" className="h-[26px] w-[26px]" />}
              action={
                <Link href="/coupons/" className="btn btn-primary">
                  Browse all stores
                </Link>
              }
            />
          ) : null}
        </div>
      </section>
    </>
  );
}
