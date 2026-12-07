import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { OfferList } from "@/components/OfferList";
import { ShareStoreButton } from "@/components/ShareStoreButton";
import { StoreCard } from "@/components/StoreCard";
import {
  getCategories,
  getSimilarStores,
  getStoreBySlug,
  getStoreSlugs,
} from "@/lib/catalog";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  getStoreFaqs,
  storeJsonLd,
  storeOffersJsonLd,
  storePath,
  storeSummary,
  topOfferOf,
} from "@/lib/seo";
import { bestPercent, compact } from "@/lib/utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return getStoreSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store) return {};

  const title = `${store.name} Coupons & Promo Codes`;
  const description = storeSummary(store);

  return {
    title,
    description,
    alternates: { canonical: storePath(store.slug) },
    openGraph: {
      type: "website",
      title,
      description,
      url: storePath(store.slug),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = getStoreBySlug(slug);
  if (!store) notFound();

  const percent = bestPercent(store);
  const codeCount = store.offers.filter((offer) => offer.type === "code").length;
  const dealCount = store.offers.filter((offer) => offer.type === "deal").length;
  const topOffer = topOfferOf(store);
  const faqs = getStoreFaqs(store);
  const similar = getSimilarStores(store, 3);
  const otherCategories = getCategories()
    .filter((category) => category !== store.category)
    .slice(0, 4);

  return (
    <>
      <JsonLd data={storeJsonLd(store)} />
      <JsonLd data={storeOffersJsonLd(store)} />
      <JsonLd data={faqJsonLd(faqs)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Coupons", path: "/coupons/" },
          { name: store.name, path: storePath(store.slug) },
        ])}
      />

      <div className="container-page">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Coupons", href: "/coupons/" },
            { label: store.name },
          ]}
        />
      </div>

      <div className="container-page grid grid-cols-1 items-start gap-5 pt-4 sm:gap-8 sm:pt-6 min-[940px]:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 overflow-hidden rounded-[20px] border border-line bg-white shadow-[0_8px_24px_rgba(24,52,16,0.05)] sm:rounded-[22px] min-[940px]:col-start-2 min-[940px]:row-start-1">
          <div
            className="banner-dots relative h-[92px] overflow-hidden sm:h-[120px]"
            style={{ background: store.logo.bg }}
          >
            <div className="relative z-[1] flex flex-wrap items-start gap-1.5 p-3 sm:gap-2 sm:p-4">
              <span className="inline-flex items-center gap-[4px] rounded-full border border-white/40 bg-white/20 px-2 py-1 text-[10.5px] font-bold text-white backdrop-blur-sm sm:px-2.5 sm:py-1.5 sm:text-[11px]">
                <Icon name="shield" className="h-3 w-3" />
                Verified merchant
              </span>
              {percent ? (
                <span className="ml-auto inline-flex items-center gap-[4px] rounded-full border border-white/40 bg-white/20 px-2 py-1 text-[10.5px] font-bold text-white backdrop-blur-sm sm:px-2.5 sm:py-1.5 sm:text-[11px]">
                  Up to {percent}% off today
                </span>
              ) : null}
            </div>
          </div>

          <div className="px-3.5 pb-3.5 sm:px-5 sm:pb-5">
            {store.logo.imageUrl ? (
              <img
                src={store.logo.imageUrl}
                alt={store.logo.alt ?? `${store.name} logo`}
                width={76}
                height={76}
                className="relative z-[2] -mt-[30px] h-[60px] w-[60px] rounded-[15px] border-[3px] border-white bg-white object-contain shadow-[0_8px_18px_rgba(22,46,16,0.18)] sm:-mt-[36px] sm:h-[76px] sm:w-[76px] sm:rounded-[18px] sm:border-[4px]"
              />
            ) : (
              <div
                className="relative z-[2] -mt-[30px] grid h-[60px] w-[60px] place-items-center rounded-[15px] border-[3px] border-white text-[22px] font-extrabold tracking-[-0.7px] text-white shadow-[0_8px_18px_rgba(22,46,16,0.18)] sm:-mt-[36px] sm:h-[76px] sm:w-[76px] sm:rounded-[18px] sm:border-[4px] sm:text-[28px]"
                style={{ background: store.logo.bg }}
              >
                {store.logo.text}
              </div>
            )}

            <div className="mt-2 min-w-0 sm:mt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[21px] font-extrabold leading-[1.18] tracking-[-0.7px] text-ink sm:text-[26px] sm:tracking-[-1px] min-[940px]:text-[23px]">
                  {store.name} Coupons &amp; Promo Codes
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e9f6e1] px-2 py-[2px] text-[10px] font-extrabold tracking-[0.2px] text-[#357422] sm:px-2.5 sm:py-[3px] sm:text-[11px]">
                  <Icon name="shield" className="h-3 w-3" />
                  Verified
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[12.5px] leading-[1.5] text-muted sm:mt-1.5 sm:line-clamp-none sm:text-[13.5px]">
                {store.tagline}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#8b9483] sm:mt-[11px] sm:gap-x-4 sm:text-xs">
                <span className="inline-flex items-center gap-1 text-[#8a6a12]">
                  <Icon name="star" className="h-[13px] w-[13px] text-[#eaa800]" />
                  <b className="font-extrabold">{store.rating}</b>
                  <span className="text-[#98a091]">
                    {compact(store.reviews)} reviews
                  </span>
                </span>
                <span>{store.offers.length} offers</span>
                <span className="hidden sm:inline">{store.category}</span>
                <span className="hidden sm:inline">Updated today</span>
              </div>
            </div>

            <div className="mt-3 hidden items-center gap-2 sm:flex">
              <a
                href={store.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline flex-1 px-3"
              >
                Visit store
                <Icon name="external" className="h-[15px] w-[15px]" />
              </a>
              <ShareStoreButton
                slug={store.slug}
                name={store.name}
                className="flex-1"
              />
            </div>
          </div>
        </section>
        <div className="min-w-0 min-[940px]:col-start-1 min-[940px]:row-span-2 min-[940px]:row-start-1">
          <div className="section-head mb-[18px]">
            <div>
              <h2 className="text-[clamp(22px,2.4vw,28px)]">
                Today&apos;s best {store.name} offers
              </h2>
              <p>
                {store.offers.length} offers, including {codeCount} promo codes
                and {dealCount} deals.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#d8e7cd] bg-[#f4faef] px-3 py-[5px] text-[11px] font-bold text-[#3c7a29]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4caf3a] shadow-[0_0_0_3px_rgba(76,175,58,0.16)]" />
              Live
            </span>
          </div>

          <OfferList store={store} />

          <div className="mt-[18px] flex items-start gap-2 rounded-[11px] bg-[#f6f9f2] px-[15px] py-[13px] text-[11.5px] leading-normal text-[#7b8672]">
            <Icon name="shield" className="mt-px h-3.5 w-3.5 text-brand" />
            <span>
              Codes marked as verified were tested by our team. Prices and
              availability can change at any time.
            </span>
          </div>
        </div>

        <aside className="flex flex-col gap-4 min-[940px]:sticky min-[940px]:top-[118px] min-[940px]:col-start-2 min-[940px]:row-start-2 min-[940px]:self-start max-[940px]:grid max-[940px]:grid-cols-2 max-[640px]:grid-cols-1">
          <div className="card p-4 sm:p-5">
            <h3 className="text-[14.5px] font-bold tracking-[-0.2px] text-ink">
              About {store.name}
            </h3>
            <p className="mt-1.5 line-clamp-4 text-[12.5px] leading-[1.6] text-muted sm:mt-2 sm:line-clamp-none">
              {store.about}
            </p>
            <dl className="mt-[15px] flex flex-col gap-[9px]">
              <div className="flex justify-between gap-3.5 border-t border-[#f1f4ec] pt-[9px] text-xs">
                <dt className="shrink-0 text-[#8b9483]">Website</dt>
                <dd className="text-right font-semibold text-[#3c4636]">
                  <a
                    href={store.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand-dark hover:underline"
                  >
                    {store.website}
                  </a>
                </dd>
              </div>
              {store.founded ? (
                <div className="flex justify-between gap-3.5 border-t border-[#f1f4ec] pt-[9px] text-xs">
                  <dt className="shrink-0 text-[#8b9483]">Founded</dt>
                  <dd className="text-right font-semibold text-[#3c4636]">
                    {store.founded}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3.5 border-t border-[#f1f4ec] pt-[9px] text-xs">
                <dt className="shrink-0 text-[#8b9483]">Shipping</dt>
                <dd className="text-right font-semibold text-[#3c4636]">
                  {store.shipping}
                </dd>
              </div>
              {store.returns ? (
                <div className="flex justify-between gap-3.5 border-t border-[#f1f4ec] pt-[9px] text-xs">
                  <dt className="shrink-0 text-[#8b9483]">Returns</dt>
                  <dd className="text-right font-semibold text-[#3c4636]">
                    {store.returns}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>

          <div className="card p-5">
            <h3 className="text-[14.5px] font-bold tracking-[-0.2px] text-ink">
              Shopping categories
            </h3>
            <div className="mt-3 flex flex-wrap gap-[7px]">
              <Link
                href={`/coupons/?category=${encodeURIComponent(store.category)}`}
                className="inline-flex min-h-9 items-center rounded-full border border-transparent bg-brand-soft px-3 py-2 text-[11.5px] font-semibold text-brand-dark"
              >
                {store.category}
              </Link>
              {otherCategories.map((category) => (
                <Link
                  key={category}
                  href={`/coupons/?category=${encodeURIComponent(category)}`}
                  className="inline-flex min-h-9 items-center rounded-full border border-[#e0e6d9] px-3 py-2 text-[11.5px] font-semibold text-[#59634f] transition-colors hover:border-brand hover:text-brand-dark"
                >
                  {category}
                </Link>
              ))}
            </div>
          </div>

          <div className="side-tip rounded-2xl border border-[#dbe9d0] bg-[linear-gradient(140deg,#f3f9ed,#e8f3dd)] p-5 max-[940px]:col-span-2 max-[640px]:col-span-1">
            <span className="mb-2.5 grid h-9 w-9 place-items-center rounded-[10px] bg-white text-brand-dark shadow-[0_4px_10px_rgba(39,83,24,0.09)]">
              <Icon name="percent" className="h-[19px] w-[19px]" />
            </span>
            <h3 className="text-[14.5px] font-bold tracking-[-0.2px] text-ink">
              Best offer right now
            </h3>
            {topOffer ? (
              <>
                <p className="mb-3 mt-2 font-semibold text-[#4d5d43]">
                  {topOffer.title}
                </p>
                <a href={`#${topOffer.id}`} className="btn btn-primary btn-sm">
                  {topOffer.type === "code" ? "View code" : "View deal"}
                </a>
              </>
            ) : (
              <p className="mt-2 text-[13px] text-muted">
                New offers are checked daily — check back soon.
              </p>
            )}
          </div>
        </aside>
      </div>

      <section className="py-6 sm:py-[26px]">
        <div className="container-page">
          <div className="mx-auto mb-6 max-w-[860px]">
            <div className="section-head">
              <div>
                <h2>{store.name} coupon FAQs</h2>
                <p>Everything you need to know before checking out.</p>
              </div>
            </div>
          </div>
          {faqs.map((faq, index) => (
            <details
              key={faq.question}
              className="faq-item mx-auto mb-[9px] max-w-[860px] rounded-xl border border-line bg-white px-4 py-3.5 sm:px-[18px] sm:py-[15px]"
              open={index === 0}
            >
              <summary className="flex min-h-8 cursor-pointer items-center justify-between gap-4 text-[13.5px] font-semibold text-ink sm:text-sm">
                {faq.question}
              </summary>
              <p className="mt-2.5 max-w-[780px] text-[13px] leading-[1.65] text-muted">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="container-page pb-10 pt-6 sm:pb-16 sm:pt-[26px]">
        <div className="section-head">
          <div>
            <h2>Similar stores</h2>
            <p>More places to save on {store.category.toLowerCase()}.</p>
          </div>
          <Link href="/coupons/" className="text-link">
            All stores <Icon name="arrowRight" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-[15px] sm:grid-cols-2 lg:grid-cols-3">
          {similar.map((item) => (
            <StoreCard key={item.slug} store={item} />
          ))}
        </div>
      </section>
    </>
  );
}
