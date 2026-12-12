"use client";

import Link from "next/link";
import { useState } from "react";
import type { CouponOffer } from "@/lib/data";
import { copyText } from "@/lib/clipboard";
import {
  offerApplicability,
  offerExpiryLabel,
  offerMinimumSpend,
} from "@/lib/store-content";
import { cn } from "@/lib/utils";
import { Icon } from "./Icons";
import { useSaved } from "./SavedProvider";

export function CouponCard({
  offer,
  showStore = false,
  showOfferDetails = false,
}: {
  offer: CouponOffer;
  showStore?: boolean;
  showOfferDetails?: boolean;
}) {
  const { isSaved, toggle, notify } = useSaved();
  const [revealed, setRevealed] = useState(false);
  const store = offer.store;
  const isCode = offer.type === "code";
  const saved = isSaved(offer.id);

  return (
    <article
      id={offer.id}
      className="grid scroll-mt-[120px] grid-cols-1 overflow-hidden rounded-2xl border border-line bg-white transition duration-150 hover:border-[#d2dfc8] hover:shadow-[0_14px_30px_rgba(24,52,16,0.07)] md:scroll-mt-28 md:grid-cols-[118px_minmax(0,1fr)_auto]"
    >
      <div
        className={cn(
          "flex items-center justify-center gap-x-2 border-b-2 border-dashed border-[#cde1bf] bg-brand-soft px-4 py-2.5 text-center text-brand-dark",
          "md:flex-col md:gap-[3px] md:border-b-0 md:border-r-2 md:px-2.5 md:py-5",
          !isCode && "border-[#f3d6bb] bg-[#fff5eb] text-[#b84a12]"
        )}
      >
        <span className="text-[21px] font-extrabold leading-none tracking-[-0.8px] md:text-[26px] md:tracking-[-1.1px]">
          {offer.badge}
        </span>
        <span className="text-[9.5px] font-extrabold uppercase leading-[1.2] tracking-[1.2px] md:text-[10px] md:tracking-[1.4px]">
          {offer.badgeSub}
        </span>
      </div>

      <div className="flex min-w-0 flex-col gap-[7px] px-4 py-3.5 md:px-5 md:py-[18px]">
        {showStore ? (
          <Link
            href={`/coupons/${store.slug}/`}
            className="inline-flex w-max max-w-full items-center gap-[7px] text-[12.5px] font-bold text-ink transition-colors hover:text-brand-dark"
          >
            <span
              className="grid h-[23px] w-[23px] shrink-0 place-items-center rounded-[7px] text-[10px] font-extrabold text-white"
              style={{ background: store.logo.bg }}
            >
              {store.logo.text}
            </span>
            <span>{store.name}</span>
            <span className="text-[11px] font-medium text-[#98a091]">
              {store.category}
            </span>
          </Link>
        ) : null}

        <div className="flex flex-wrap items-center gap-[5px]">
          {offer.verified ? (
            <span className="tag-pill tag-verified">
              <Icon name="shield" className="h-[11px] w-[11px]" />
              Verified
            </span>
          ) : (
            <span className="tag-pill">Unverified</span>
          )}
          <span className="tag-pill">{isCode ? "Coupon code" : "Deal"}</span>
          {offer.featured ? (
            <span className="tag-pill tag-popular">Popular</span>
          ) : null}
        </div>

        <h3 className="text-[16px] font-bold leading-[1.3] tracking-[-0.25px] text-ink md:text-[17px]">
          {offer.title}
        </h3>
        <p className="text-[13px] leading-[1.55] text-muted">
          {offer.description}
        </p>

        {showOfferDetails ? (
          <>
            <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl border border-[#e9f0e3] bg-[#f8fbf5] p-3 text-[11.5px] sm:grid-cols-4">
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.7px] text-[#98a091]">
                  Applies to
                </dt>
                <dd className="mt-0.5 font-semibold text-[#3c4636]">
                  {offerApplicability(offer.title)}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.7px] text-[#98a091]">
                  Minimum spend
                </dt>
                <dd className="mt-0.5 font-semibold text-[#3c4636]">
                  {offerMinimumSpend(offer.title) ?? "No minimum stated"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.7px] text-[#98a091]">
                  Valid until
                </dt>
                <dd className="mt-0.5 font-semibold text-[#3c4636]">
                  {offerExpiryLabel(offer)}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.7px] text-[#98a091]">
                  Verification status
                </dt>
                <dd className="mt-0.5 font-semibold text-[#3c4636]">
                  {offer.verified ? "Verified" : "Not yet verified"}
                </dd>
              </div>
            </dl>
            {offer.uses ? (
              <div className="flex flex-wrap gap-4 text-[11.5px] text-[#8b9483]">
                <span className="inline-flex items-center">
                  <Icon name="users" className="mr-1 h-[13px] w-[13px]" />
                  {offer.uses.toLocaleString("en-US")} used today
                </span>
              </div>
            ) : null}
          </>
        ) : (
          <div className="mt-px flex flex-wrap gap-4 text-[11.5px] text-[#8b9483]">
            <span className="inline-flex items-center">
              <Icon name="clock" className="mr-1 h-[13px] w-[13px]" />
              Expires {offerExpiryLabel(offer)}
            </span>
            {offer.uses ? (
              <span className="inline-flex items-center">
                <Icon name="users" className="mr-1 h-[13px] w-[13px]" />
                {offer.uses.toLocaleString("en-US")} used today
              </span>
            ) : null}
          </div>
        )}

        {offer.terms ? (
          <details className="text-[11.5px] text-[#8b9483]">
            <summary className="terms-summary inline-flex min-h-9 cursor-pointer items-center font-semibold">
              Terms &amp; conditions
            </summary>
            <p className="mt-[5px] leading-[1.55] text-[#77806f]">
              {offer.terms}
            </p>
          </details>
        ) : null}
      </div>

      <div className="flex items-stretch gap-2 border-t border-dashed border-line px-4 pb-4 pt-3 md:min-w-[168px] md:flex-col md:justify-center md:border-t-0 md:py-[18px] md:pl-1 md:pr-[18px]">
        {isCode ? (
          revealed ? (
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[10px] border-[1.5px] border-dashed border-[#97c77a] bg-[#f4f9ef] p-2 md:flex-col md:items-stretch md:gap-[7px]">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 pl-[3px] leading-[1.1]">
                <span className="text-[8.5px] font-extrabold uppercase tracking-[1px] text-[#6e7f62]">
                  Coupon code
                </span>
                <code className="break-all font-mono text-[13px] font-bold tracking-[0.5px] text-brand-dark sm:text-[13.5px]">
                  {offer.code}
                </code>
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!offer.code) return;
                  void copyText(offer.code).then(() =>
                    notify("Coupon code copied — paste it at checkout.")
                  );
                }}
                className="btn btn-primary min-h-11 shrink-0 px-3 text-xs md:min-h-0 md:w-full"
              >
                Copy
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="btn btn-primary min-h-11 flex-1 px-3.5 md:flex-none"
            >
              Show code
            </button>
          )
        ) : (
          <a
            href={store.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary min-h-11 flex-1 px-3.5 md:flex-none"
          >
            Get deal
            <Icon name="external" className="h-[15px] w-[15px]" />
          </a>
        )}

        <button
          type="button"
          onClick={() => toggle(offer)}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved coupons" : "Save this coupon"}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
            "md:min-h-0 md:rounded-lg md:border-transparent md:px-2 md:py-1.5",
            saved
              ? "border-[#cfe3c2] bg-brand-soft text-brand-dark md:bg-transparent"
              : "border-line bg-white text-[#6a7462] hover:bg-[#f2f5ed] hover:text-ink"
          )}
        >
          <Icon
            name="bookmark"
            className={cn("h-[15px] w-[15px]", saved && "fill-current")}
          />
          <span>{saved ? "Saved" : "Save"}</span>
        </button>
      </div>
    </article>
  );
}
