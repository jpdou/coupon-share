import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { OfferList } from "@/components/OfferList";
import { ShareStoreButton } from "@/components/ShareStoreButton";
import { StoreCard } from "@/components/StoreCard";
import type { Store } from "@/lib/data";
import { getCategories, getSameCategoryStores } from "@/lib/catalog";
import {
  STORE_STEPS,
  buildStoreIntro,
  buildStoreNotes,
  getStoreFaqsContent,
  splitOffers,
} from "@/lib/store-content";
import {
  breadcrumbJsonLd,
  faqJsonLd,
  storeJsonLd,
  storeOffersJsonLd,
  storePath,
  topOfferOf,
} from "@/lib/seo";
import { compact, formatDate } from "@/lib/utils";

export function StorePageContent({ store }: { store: Store }) {
  const { active, expired } = splitOffers(store.offers);
  const verifiedCount = active.filter((offer) => offer.verified).length;
  const intro = buildStoreIntro(store, active.length, expired.length, verifiedCount);
  const notes = buildStoreNotes(store);
  const faqs = getStoreFaqsContent(store, active, expired);
  const activeStore: Store = { ...store, offers: active };
  const topOffer = topOfferOf(activeStore);
  const similar = getSameCategoryStores(store, 5);
  const otherCategories = getCategories()
    .filter((category) => category !== store.category)
    .slice(0, 4);

  return (
    <>
      <JsonLd data={storeJsonLd(store)} />
      {active.length ? <JsonLd data={storeOffersJsonLd(activeStore)} /> : null}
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

      <section className="container-page pt-4 sm:pt-6">
        <div className="overflow-hidden rounded-[20px] border border-line bg-white shadow-[0_8px_24px_rgba(24,52,16,0.05)] sm:rounded-[22px]">
          <div
            className="banner-dots relative h-[86px] overflow-hidden sm:h-[112px]"
            style={{ background: store.logo.bg }}
          >
            <div className="relative z-[1] flex flex-wrap items-start gap-1.5 p-3 sm:gap-2 sm:p-4">
              <span className="inline-flex items-center gap-[4px] rounded-full border border-white/40 bg-white/20 px-2 py-1 text-[10.5px] font-bold text-white backdrop-blur-sm sm:px-2.5 sm:py-1.5 sm:text-[11px]">
                <Icon name="shield" className="h-3 w-3" />
                Verified merchant
              </span>
              <span className="ml-auto inline-flex items-center gap-[4px] rounded-full border border-white/40 bg-white/20 px-2 py-1 text-[10.5px] font-bold text-white backdrop-blur-sm sm:px-2.5 sm:py-1.5 sm:text-[11px]">
                {store.category}
              </span>
            </div>
          </div>

          <div className="px-4 pb-4 sm:px-6 sm:pb-6">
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

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#8b9483] sm:mt-3 sm:gap-x-4">
              <span className="inline-flex items-center gap-1 text-[#8a6a12]">
                <Icon name="star" className="h-[13px] w-[13px] text-[#eaa800]" />
                <b className="font-extrabold">{store.rating}</b>
                <span className="text-[#98a091]">
                  {compact(store.reviews)} reviews
                </span>
              </span>
              <span>{active.length} active offers</span>
              <span>{expired.length} expired</span>
            </div>

            <h1 className="mt-2 max-w-[920px] text-[25px] font-extrabold leading-[1.15] tracking-[-0.9px] text-ink sm:mt-3 sm:text-[32px] sm:tracking-[-1.4px]">
              {store.name} Coupons &amp; Promo Codes
            </h1>
            <p className="mt-3 max-w-[920px] text-[13px] leading-[1.7] text-muted sm:text-[14px]">
              {intro}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#d8e7cd] bg-[#f4faef] px-3 py-1.5 text-[11.5px] font-bold text-[#3c7a29]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4caf3a]" />
                {active.length} live offers
              </span>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#59634f]">
                <Icon name="clock" className="h-3.5 w-3.5 text-[#98a091]" />
                {expired.length} expired archived
              </span>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#59634f]">
                <Icon name="shield" className="h-3.5 w-3.5 text-[#98a091]" />
                {verifiedCount} verified offers
              </span>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <a
                href={store.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline px-4"
              >
                Visit store
                <Icon name="external" className="h-[15px] w-[15px]" />
              </a>
              <ShareStoreButton slug={store.slug} name={store.name} />
            </div>
          </div>
        </div>
      </section>

      <div className="container-page grid grid-cols-1 items-start gap-5 pt-5 sm:gap-8 sm:pt-6 min-[940px]:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="section-head mb-[18px]">
            <div>
              <h2 className="text-[clamp(22px,2.4vw,28px)]">
                Today&apos;s best {store.name} offers
              </h2>
              <p>
                {active.length} active offers. Expired offers are kept in the
                archive below and are not redeemable.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#d8e7cd] bg-[#f4faef] px-3 py-[5px] text-[11px] font-bold text-[#3c7a29]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4caf3a] shadow-[0_0_0_3px_rgba(76,175,58,0.16)]" />
              Live
            </span>
          </div>

          {active.length ? (
            <OfferList store={activeStore} showOfferDetails />
          ) : (
            <p className="rounded-[14px] border border-dashed border-[#d9e2d1] p-[26px] text-center text-[13.5px] text-muted">
              No active offers are listed right now. Expired offers are kept
              below for reference.
            </p>
          )}

          <div className="mt-[18px] flex items-start gap-2 rounded-[11px] bg-[#f6f9f2] px-[15px] py-[13px] text-[11.5px] leading-normal text-[#7b8672]">
            <Icon name="shield" className="mt-px h-3.5 w-3.5 text-brand" />
            <span>
              Applicable items, minimum spend and expiry are taken from each
              merchant listing. Verification status reflects our data; no
              per-offer verification timestamp is available.
            </span>
          </div>

          {expired.length ? (
            <details className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[13.5px] font-bold text-ink">
                <span className="inline-flex items-center gap-2">
                  <Icon name="clock" className="h-4 w-4 text-[#98a091]" />
                  Expired offers
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-[#f3f4f1] px-1.5 text-[11px] font-extrabold text-[#7b8672]">
                    {expired.length}
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-muted">
                  Archived
                </span>
              </summary>
              <div className="border-t border-line">
                {expired.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex flex-wrap items-start gap-x-3 gap-y-1.5 border-b border-[#f1f4ec] px-4 py-3 last:border-b-0"
                  >
                    <span className="inline-flex shrink-0 items-center rounded-full border border-[#ead6d6] bg-[#fdf3f3] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.5px] text-[#a94444]">
                      Expired
                    </span>
                    <p className="min-w-0 flex-1 text-[12.5px] font-semibold leading-[1.45] text-[#59634f]">
                      {offer.title}
                    </p>
                    <span className="text-[11px] text-[#98a091]">
                      Expired {formatDate(offer.expires)}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4 min-[940px]:sticky min-[940px]:top-[132px] max-[940px]:grid max-[940px]:grid-cols-2 max-[640px]:grid-cols-1">
          <div className="card p-4 sm:p-5">
            <h3 className="text-[14.5px] font-bold tracking-[-0.2px] text-ink">
              {store.name} details
            </h3>
            <dl className="mt-2 flex flex-col gap-[9px]">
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
              <div className="flex justify-between gap-3.5 border-t border-[#f1f4ec] pt-[9px] text-xs">
                <dt className="shrink-0 text-[#8b9483]">Category</dt>
                <dd className="text-right font-semibold text-[#3c4636]">
                  {store.category}
                </dd>
              </div>
              {store.shipping ? (
                <div className="flex justify-between gap-3.5 border-t border-[#f1f4ec] pt-[9px] text-xs">
                  <dt className="shrink-0 text-[#8b9483]">Shipping</dt>
                  <dd className="text-right font-semibold text-[#3c4636]">
                    {store.shipping}
                  </dd>
                </div>
              ) : null}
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
                No active offers are listed right now.
              </p>
            )}
          </div>
        </aside>
      </div>

      <section className="container-page pb-2 pt-8 sm:pt-10">
        <div className="rounded-[20px] border border-line bg-white p-5 sm:p-7">
          <div className="section-head">
            <div>
              <h2 className="text-[clamp(22px,2.4vw,28px)]">
                How to use a {store.name} coupon code
              </h2>
              <p>
                Five steps from picking an offer to confirming the discount at
                checkout.
              </p>
            </div>
          </div>

          <ol className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {STORE_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="rounded-xl border border-[#e8efe2] bg-[#f8fbf5] p-3.5"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-soft text-[11.5px] font-extrabold text-brand-dark">
                  {index + 1}
                </span>
                <h3 className="mt-2 text-[13px] font-bold text-ink">
                  {step.title}
                </h3>
                <p className="mt-1 text-[11.5px] leading-[1.55] text-muted">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-4 rounded-xl border border-[#f0e3cf] bg-[#fffaf1] p-4">
            <h3 className="text-[12.5px] font-extrabold uppercase tracking-[0.9px] text-[#8a6a12]">
              Good to know
            </h3>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-[1.55] text-[#7b6a4a] sm:text-xs">
              {notes.map((note) => (
                <li key={note} className="flex gap-2">
                  <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[#c9a45a]" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="container-page pb-6 pt-4 sm:pb-8 sm:pt-6">
        <div className="mx-auto max-w-[860px]">
          <div className="section-head">
            <div>
              <h2>{store.name} coupon FAQs</h2>
              <p>Answers based on the current offer data and store details.</p>
            </div>
          </div>
          {faqs.map((faq, index) => (
            <details
              key={faq.question}
              className="faq-item mb-[9px] rounded-xl border border-line bg-white px-4 py-3.5 sm:px-[18px] sm:py-[15px]"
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

      {similar.length ? (
        <section className="container-page pb-10 pt-4 sm:pb-16 sm:pt-6">
          <div className="section-head">
            <div>
              <h2>More {store.category.toLowerCase()} stores</h2>
              <p>
                Other {store.category.toLowerCase()} merchants with coupon pages
                on CouponShare.
              </p>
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
      ) : null}
    </>
  );
}
