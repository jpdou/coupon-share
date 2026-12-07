import type { Metadata } from "next";
import { AllStoresBrowser } from "@/components/AllStoresBrowser";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { PageHero } from "@/components/PageHero";
import { getAllStoreSummaries, getCategories, getStats } from "@/lib/catalog";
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
  const summaries = getAllStoreSummaries();
  const initialStores = summaries.slice(0, 60);
  const stats = getStats();
  const categories = getCategories();

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "All coupon stores", path: "/coupons/" },
        ])}
      />
      <JsonLd data={storesCollectionJsonLd(initialStores)} />
      <JsonLd data={storesItemListJsonLd(initialStores)} />

      <PageHero
        title="All coupon stores"
        description="Browse every store on CouponShare and find verified codes for your next order."
        crumbs={[{ label: "Home", href: "/" }, { label: "All coupon stores" }]}
        extra={
          <div className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#dfe8d6] bg-white px-4 py-3 text-center sm:w-auto sm:min-w-[132px] sm:flex-col sm:gap-0.5 sm:px-5 sm:py-4">
            <Icon name="ticket" className="h-4 w-4 text-brand sm:h-5 sm:w-5" />
            <strong className="text-xl font-extrabold leading-[1.1] text-ink sm:text-2xl">
              {stats.offers}
            </strong>
            <span className="text-[11px] font-semibold text-muted">
              live offers
            </span>
          </div>
        }
      />

      <section className="py-8 sm:py-[58px]">
        <div className="container-page">
          <AllStoresBrowser
            initialStores={initialStores}
            total={summaries.length}
            categories={categories}
          />
        </div>
      </section>
    </>
  );
}
