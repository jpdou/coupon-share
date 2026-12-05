"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CouponCard } from "@/components/CouponCard";
import { Icon } from "@/components/Icons";
import { EmptyState, PageHero } from "@/components/PageHero";
import { StoreCard, storeGridClass } from "@/components/StoreCard";
import { useStoreData } from "./StoreDataProvider";

export function SearchResults() {
  const searchParams = useSearchParams();
  const { stores: allStores, allOffers } = useStoreData();
  const query = (searchParams.get("q") || "").trim();

  if (!query) {
    return (
      <>
        <PageHero
          title="Search CouponShare"
          description="Find verified coupon codes and deals by store, category or code."
          crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
        />
        <section className="py-[58px]">
          <div className="container-page">
            <EmptyState
              title="What are you shopping for?"
              text='Try searching for a store like "Jeulia" or a category like "Travel".'
              icon={<Icon name="search" className="h-[26px] w-[26px]" />}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {allStores.slice(0, 5).map((store) => (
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

  const needle = query.toLowerCase();
  const stores = allStores.filter(
    (store) =>
      store.name.toLowerCase().includes(needle) ||
      store.category.toLowerCase().includes(needle) ||
      store.tagline.toLowerCase().includes(needle)
  );
  const offers = allOffers.filter(
    (offer) =>
      offer.title.toLowerCase().includes(needle) ||
      offer.description.toLowerCase().includes(needle) ||
      (offer.code ? offer.code.toLowerCase().includes(needle) : false) ||
      offer.store.name.toLowerCase().includes(needle)
  );

  return (
    <>
      <PageHero
        title="Search results"
        description={`${offers.length} result${offers.length === 1 ? "" : "s"} for “${query}”`}
        crumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
        extra={
          <Link href="/coupons/" className="btn btn-outline">
            Browse all stores <Icon name="arrowRight" className="h-[15px] w-[15px]" />
          </Link>
        }
      />

      <section className="py-[58px]">
        <div className="container-page">
          {stores.length ? (
            <>
              <div className="section-head">
                <div>
                  <h2>Matching stores</h2>
                </div>
              </div>
              <div className={storeGridClass}>
                {stores.map((store) => (
                  <StoreCard key={store.slug} store={store} />
                ))}
              </div>
            </>
          ) : null}

          {offers.length ? (
            <>
              <div className={`section-head ${stores.length ? "mt-11" : ""}`}>
                <div>
                  <h2>Matching coupons</h2>
                  <p>Reveal a code and copy it in one click.</p>
                </div>
              </div>
              <div className="flex flex-col gap-3.5">
                {offers.map((offer) => (
                  <CouponCard key={offer.id} offer={offer} showStore />
                ))}
              </div>
            </>
          ) : null}

          {!stores.length && !offers.length ? (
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
