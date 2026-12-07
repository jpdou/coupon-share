import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchResults } from "@/components/SearchResults";

export const metadata: Metadata = {
  title: "Search",
  description:
    "Search verified coupon codes and deals by store, category or promo code on CouponShare.",
  alternates: { canonical: "/search/" },
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <section className="py-8 sm:py-[58px]">
          <div className="container-page text-sm text-muted">
            Loading search results…
          </div>
        </section>
      }
    >
      <SearchResults />
    </Suspense>
  );
}
