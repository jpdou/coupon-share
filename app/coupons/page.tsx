import type { Metadata } from "next";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { PageHero } from "@/components/PageHero";
import { StoreBrowser } from "@/components/StoreBrowser";
import { ALL_OFFERS, STORES } from "@/lib/stores";
import {
  breadcrumbJsonLd,
  storesCollectionJsonLd,
  storesItemListJsonLd,
} from "@/lib/seo";

export const metadata: Metadata = {
  title: "All Coupon Stores",
  description:
    "Browse every store on CouponShare and find verified promo codes and deals for your next order. Updated daily across fashion, beauty, travel, tech and more.",
  alternates: { canonical: "/coupons/" },
};

export default function CouponsPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "All coupon stores", path: "/coupons/" },
        ])}
      />
      <JsonLd data={storesCollectionJsonLd(STORES)} />
      <JsonLd data={storesItemListJsonLd(STORES)} />

      <PageHero
        title="All coupon stores"
        description="Browse every store on CouponShare and find verified codes for your next order."
        crumbs={[{ label: "Home", href: "/" }, { label: "All coupon stores" }]}
        extra={
          <div className="flex min-w-[132px] flex-col items-center gap-0.5 rounded-2xl border border-[#dfe8d6] bg-white px-5 py-4 text-center">
            <Icon name="ticket" className="h-5 w-5 text-brand" />
            <strong className="text-2xl font-extrabold leading-[1.1] text-ink">
              {ALL_OFFERS.length}
            </strong>
            <span className="text-[11px] font-semibold text-muted">
              live offers
            </span>
          </div>
        }
      />

      <section className="py-[58px]">
        <div className="container-page">
          <StoreBrowser stores={STORES} syncUrl showCount />
        </div>
      </section>
    </>
  );
}
