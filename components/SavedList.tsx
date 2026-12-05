"use client";

import Link from "next/link";
import { CouponCard } from "@/components/CouponCard";
import { Icon } from "@/components/Icons";
import { EmptyState, PageHero } from "@/components/PageHero";
import { useSaved } from "@/components/SavedProvider";
import { useStoreData } from "@/components/StoreDataProvider";

export function SavedList() {
  const { saved, ready, clear } = useSaved();
  const { allOffers } = useStoreData();
  const offers = allOffers.filter((offer) => saved.includes(offer.id));

  if (!ready) {
    return (
      <section className="py-[58px]">
        <div className="container-page text-sm text-muted">
          Loading your saved coupons…
        </div>
      </section>
    );
  }

  return (
    <>
      <PageHero
        title="Saved coupons"
        description={
          offers.length
            ? `${offers.length} coupon${offers.length === 1 ? "" : "s"} saved on this device.`
            : "Your personal coupon collection lives here."
        }
        crumbs={[{ label: "Home", href: "/" }, { label: "Saved coupons" }]}
        extra={
          offers.length ? (
            <button type="button" onClick={clear} className="btn btn-ghost">
              Clear all
            </button>
          ) : undefined
        }
      />
      <section className="py-[58px]">
        <div className="container-page">
          {offers.length ? (
            <div className="flex flex-col gap-3.5">
              {offers.map((offer) => (
                <CouponCard key={offer.id} offer={offer} showStore />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No saved coupons yet"
              text="Tap the bookmark icon on any coupon to keep it here for later."
              icon={<Icon name="bookmark" className="h-[26px] w-[26px]" />}
              action={
                <Link href="/coupons/" className="btn btn-primary">
                  Find coupons
                </Link>
              }
            />
          )}
        </div>
      </section>
    </>
  );
}
