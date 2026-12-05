import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { OfferList } from "@/components/OfferList";
import { ShareStoreButton } from "@/components/ShareStoreButton";
import { StoreCard } from "@/components/StoreCard";
import type { Store } from "@/lib/data";
import { CATEGORIES, STORE_BY_SLUG, STORES } from "@/lib/stores";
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
  return STORES.map((store) => ({ slug: store.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = STORE_BY_SLUG[slug];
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

function similarStores(store: Store): Store[] {
  const similar = STORES.filter(
    (item) => item.slug !== store.slug && item.category === store.category
  );
  if (similar.length < 3) {
    STORES.filter((item) => item.slug !== store.slug)
      .sort((a, b) => b.rating - a.rating)
      .forEach((item) => {
        if (similar.length < 3 && !similar.some((entry) => entry.slug === item.slug)) {
          similar.push(item);
        }
      });
  }
  return similar.slice(0, 3);
}

export default async function StorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = STORE_BY_SLUG[slug];
  if (!store) notFound();

  const percent = bestPercent(store);
  const codeCount = store.offers.filter((offer) => offer.type === "code").length;
  const dealCount = store.offers.filter((offer) => offer.type === "deal").length;
  const topOffer = topOfferOf(store);
  const faqs = getStoreFaqs(store);
  const similar = similarStores(store);
  const otherCategories = CATEGORIES.filter(
    (category) => category !== store.category
  ).slice(0, 4);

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

      <section className="container-page mt-0.5">
        <div
          className="banner-dots relative h-[158px] overflow-hidden rounded-t-[22px]"
          style={{ background: store.logo.bg }}
        >
          <span className="absolute left-6 top-5 z-[1] inline-flex items-center gap-[5px] rounded-full border border-white/40 bg-white/20 px-3 py-1.5 text-[11.5px] font-bold text-white backdrop-blur-sm">
            <Icon name="shield" className="h-[13px] w-[13px]" />
            Verified merchant
          </span>
          {percent ? (
            <span className="absolute right-6 top-5 z-[1] inline-flex items-center gap-[5px] rounded-full border border-white/40 bg-white/20 px-3 py-1.5 text-[11.5px] font-bold text-white backdrop-blur-sm">
              Up to {percent}% off today
            </span>
          ) : null}
        </div>

        <div className="flex items-start gap-5 rounded-b-[22px] border border-t-0 border-line bg-white px-7 pb-[26px] max-[640px]:flex-col">
          <div
            className="-mt-[42px] grid h-[88px] w-[88px] shrink-0 place-items-center rounded-[22px] border-[5px] border-white text-[32px] font-extrabold tracking-[-1px] text-white shadow-[0_10px_24px_rgba(22,46,16,0.18)]"
            style={{ background: store.logo.bg }}
          >
            {store.logo.text}
          </div>

          <div className="min-w-0 flex-1 pt-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[clamp(24px,3vw,32px)] font-extrabold leading-[1.15] tracking-[-1.1px] text-ink">
                {store.name} Coupons &amp; Promo Codes
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e9f6e1] px-2.5 py-[3px] text-[11px] font-extrabold tracking-[0.2px] text-[#357422]">
                <Icon name="shield" className="h-3 w-3" />
                Verified
              </span>
            </div>
            <p className="mt-[5px] text-[13.5px] text-muted">{store.tagline}</p>
            <div className="mt-[11px] flex flex-wrap items-center gap-4 text-xs text-[#8b9483]">
              <span className="inline-flex items-center gap-1 text-[#8a6a12]">
                <Icon name="star" className="h-[13px] w-[13px] text-[#eaa800]" />
                <b className="font-extrabold">{store.rating}</b>
                <span className="text-[#98a091]">
                  {compact(store.reviews)} reviews
                </span>
              </span>
              <span>{store.offers.length} offers</span>
              <span>{store.category}</span>
              <span>Updated today</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pt-5 max-[640px]:pt-0">
            <a
              href={store.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              Visit {store.name}
              <Icon name="external" className="h-[15px] w-[15px]" />
            </a>
            <ShareStoreButton slug={store.slug} name={store.name} />
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 pt-9 min-[940px]:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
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

        <aside className="flex flex-col gap-4 min-[940px]:sticky min-[940px]:top-[118px] max-[940px]:grid max-[940px]:grid-cols-2 max-[640px]:grid-cols-1">
          <div className="card p-5">
            <h3 className="text-[14.5px] font-bold tracking-[-0.2px] text-ink">
              About {store.name}
            </h3>
            <p className="mt-2 text-[12.5px] leading-[1.6] text-muted">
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
                className="rounded-full border border-transparent bg-brand-soft px-[11px] py-1.5 text-[11.5px] font-semibold text-brand-dark"
              >
                {store.category}
              </Link>
              {otherCategories.map((category) => (
                <Link
                  key={category}
                  href={`/coupons/?category=${encodeURIComponent(category)}`}
                  className="rounded-full border border-[#e0e6d9] px-[11px] py-1.5 text-[11.5px] font-semibold text-[#59634f] transition-colors hover:border-brand hover:text-brand-dark"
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
            <p className="mb-3 mt-2 font-semibold text-[#4d5d43]">
              {topOffer.title}
            </p>
            <a href={`#${topOffer.id}`} className="btn btn-primary btn-sm">
              {topOffer.type === "code" ? "View code" : "View deal"}
            </a>
          </div>
        </aside>
      </div>

      <section className="py-[26px]">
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
              className="faq-item mx-auto mb-[9px] max-w-[860px] rounded-xl border border-line bg-white px-[18px] py-[15px]"
              open={index === 0}
            >
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold text-ink">
                {faq.question}
              </summary>
              <p className="mt-2.5 max-w-[780px] text-[13px] leading-[1.65] text-muted">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      <section className="container-page pb-16 pt-[26px]">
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
