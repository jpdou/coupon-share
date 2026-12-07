import type { Metadata } from "next";
import Link from "next/link";
import { CouponCard } from "@/components/CouponCard";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { Newsletter } from "@/components/Newsletter";
import { SearchForm } from "@/components/SearchForm";
import { StoreBrowser } from "@/components/StoreBrowser";
import { getFeaturedOffers, getPopularStores, getStats } from "@/lib/catalog";
import { SITE_DESCRIPTION, SITE_URL, storesItemListJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: "CouponShare — Verified Coupon Codes & Deals" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

function FloatCard({
  label,
  amount,
  code,
  deal = false,
  className,
  delay,
}: {
  label: string;
  amount: string;
  code: string;
  deal?: boolean;
  className: string;
  delay: string;
}) {
  return (
    <div
      className={`absolute z-[1] flex w-[208px] animate-float flex-col gap-[7px] rounded-[18px] border border-[rgba(63,143,47,0.16)] bg-white px-[22px] py-[19px] shadow-[0_20px_44px_rgba(28,66,20,0.17)] ${className}`}
      style={{ animationDelay: delay }}
    >
      <small className="text-[9.5px] font-extrabold uppercase tracking-[1.4px] text-[#85907c]">
        {label}
      </small>
      <strong
        className={`text-[31px] font-extrabold leading-none tracking-[-1.4px] ${
          deal ? "text-[#c2410c]" : "text-brand-dark"
        }`}
      >
        {amount}
      </strong>
      <span
        className={`self-start rounded-md px-2 py-1 font-mono text-[11.5px] font-bold tracking-[0.6px] ${
          deal ? "bg-[#fff2e7] text-[#b84a12]" : "bg-[#f0f7ea] text-[#3c6f2c]"
        }`}
      >
        {code}
      </span>
    </div>
  );
}

export default function HomePage() {
  const popularStores = getPopularStores(12);
  const featured = getFeaturedOffers(6);
  const stats = getStats();
  const verifiedCount = stats.verified;

  const homeJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${SITE_URL}/#webpage`,
    url: `${SITE_URL}/`,
    name: "CouponShare — Verified Coupon Codes & Deals",
    description: SITE_DESCRIPTION,
    inLanguage: "en-US",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <>
      <JsonLd data={homeJsonLd} />
      <JsonLd data={storesItemListJsonLd(popularStores)} />

      <section className="hero-surface">
        <div className="container-page relative z-[1] grid grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] items-center gap-[42px] py-9 pb-12 max-[940px]:grid-cols-1 max-[940px]:gap-7 min-[940px]:py-[66px] min-[940px]:pb-[74px]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(63,143,47,0.25)] bg-white/70 px-3 py-1.5 text-xs font-bold tracking-[0.2px] text-brand-dark">
              <Icon name="sparkles" className="h-3.5 w-3.5" />
              Trusted by 2M+ smart shoppers
            </span>
            <h1 className="mt-4 text-[clamp(34px,7.4vw,60px)] font-extrabold leading-[1.06] tracking-[-1.5px] text-ink sm:leading-[1.03] sm:tracking-[-2.6px]">
              Coupon codes that <em className="hero-em">actually work.</em>
            </h1>
            <p className="mt-4 max-w-[550px] text-[15.5px] leading-[1.6] text-[#4b5545] sm:mt-[18px] sm:text-[16.5px]">
              Search thousands of verified promo codes and exclusive deals from
              the stores you already love. No sign-up, no spam, just savings.
            </p>
            <div className="mt-5 max-w-[570px] sm:mt-[26px]">
              <SearchForm
                large
                placeholder="Search Jeulia, Nike, Sephora and more"
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[12.5px]">
              <span className="font-semibold text-[#72806a]">Popular:</span>
              {[
                ["Jeulia", "jeulia"],
                ["Nike", "nike"],
                ["Sephora", "sephora"],
                ["Expedia", "expedia"],
              ].map(([name, slug]) => (
                <Link
                  key={slug}
                  href={`/coupons/${slug}/`}
                  className="rounded-full border border-[rgba(63,143,47,0.25)] bg-white/60 px-3 py-1.5 font-semibold text-[#35502b] transition-colors hover:border-brand hover:bg-white"
                >
                  {name}
                </Link>
              ))}
            </div>
            <div className="mt-7 grid grid-cols-3 gap-3 sm:mt-8 sm:flex sm:gap-[38px]">
              <div className="flex flex-col">
                <strong className="text-[22px] font-extrabold leading-[1.1] tracking-[-0.8px] text-ink sm:text-[25px]">
                  {stats.stores}
                </strong>
                <span className="text-[11px] font-semibold leading-snug tracking-[0.3px] text-[#71806a] sm:text-[11.5px]">
                  stores covered
                </span>
              </div>
              <div className="flex flex-col">
                <strong className="text-[22px] font-extrabold leading-[1.1] tracking-[-0.8px] text-ink sm:text-[25px]">
                  {stats.offers}
                </strong>
                <span className="text-[11px] font-semibold leading-snug tracking-[0.3px] text-[#71806a] sm:text-[11.5px]">
                  live offers
                </span>
              </div>
              <div className="flex flex-col">
                <strong className="text-[22px] font-extrabold leading-[1.1] tracking-[-0.8px] text-ink sm:text-[25px]">
                  {verifiedCount}
                </strong>
                <span className="text-[11px] font-semibold leading-snug tracking-[0.3px] text-[#71806a] sm:text-[11.5px]">
                  verified codes
                </span>
              </div>
            </div>
          </div>

          <div className="relative h-[380px] max-[940px]:hidden" aria-hidden="true">
            <div className="hero-blob" />
            <FloatCard
              label="Verified code"
              amount="25% OFF"
              code="JEULIA25"
              className="left-[3%] top-[14px] -rotate-6"
              delay="0s"
            />
            <FloatCard
              label="Top deal"
              amount="$100 OFF"
              code="TRIP100"
              deal
              className="right-[1%] top-[132px] rotate-6"
              delay="0.7s"
            />
            <FloatCard
              label="Free shipping"
              amount="FREE"
              code="No minimum"
              className="bottom-0.5 left-[17%] -rotate-2"
              delay="0.35s"
            />
          </div>
        </div>
      </section>

      <section className="py-10 sm:py-[58px]">
        <div className="container-page">
          <div className="section-head">
            <div>
              <h2>Popular coupon stores</h2>
              <p>Hand-picked brands with offers checked by our team.</p>
            </div>
            <Link href="/coupons/" className="text-link">
              View all stores <Icon name="arrowRight" />
            </Link>
          </div>
          <StoreBrowser stores={popularStores} />
        </div>
      </section>

      <section className="border-y border-[#e9eee4] bg-bg-alt py-10 sm:py-[58px]">
        <div className="container-narrow">
          <div className="section-head">
            <div>
              <h2>Today&apos;s top coupons</h2>
              <p>The best codes and deals our editors found today.</p>
            </div>
            <Link href="/coupons/" className="text-link">
              Browse all offers <Icon name="arrowRight" />
            </Link>
          </div>
          <div className="flex flex-col gap-3.5">
            {featured.map((offer) => (
              <CouponCard key={offer.id} offer={offer} showStore />
            ))}
          </div>
        </div>
      </section>

      <section className="py-10 sm:py-[58px]">
        <div className="container-page">
          <div className="section-head justify-center text-center">
            <div>
              <h2>How CouponShare works</h2>
              <p>Three steps between you and a better price.</p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-[14px] sm:mt-[30px] sm:grid-cols-3 sm:gap-[18px]">
            {[
              {
                icon: "search" as const,
                title: "Find your store",
                text: "Search by brand name or browse categories to find the store you're shopping today.",
              },
              {
                icon: "tag" as const,
                title: "Reveal a verified code",
                text: 'Tap "Show code" to reveal the coupon, then copy it with one click. No dead codes.',
              },
              {
                icon: "bookmark" as const,
                title: "Save and share the savings",
                text: "Bookmark coupons for later and share your favorites with friends and family.",
              },
            ].map((step, index) => (
              <article
                key={step.title}
                className="relative overflow-hidden rounded-[18px] border border-line bg-white px-6 py-[26px]"
              >
                <span className="absolute right-5 top-3 text-[64px] font-extrabold leading-none tracking-[-4px] text-[#eef4e9]">
                  {index + 1}
                </span>
                <span className="mb-4 grid h-[44px] w-[44px] place-items-center rounded-xl bg-brand-soft text-brand-dark">
                  <Icon name={step.icon} className="h-[22px] w-[22px]" />
                </span>
                <h3 className="relative text-[17px] font-bold tracking-[-0.2px] text-ink">
                  {step.title}
                </h3>
                <p className="relative mt-[7px] text-[13px] leading-[1.6] text-muted">
                  {step.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Newsletter />
    </>
  );
}
