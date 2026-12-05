"use client";

import Link from "next/link";
import { useState } from "react";
import type { OfferWithStore } from "@/lib/data";
import { copyText } from "@/lib/clipboard";
import { cn, formatDate } from "@/lib/utils";
import { Icon } from "./Icons";
import { useSaved } from "./SavedProvider";

export function CouponCard({
  offer,
  showStore = false,
}: {
  offer: OfferWithStore;
  showStore?: boolean;
}) {
  const { isSaved, toggle, notify } = useSaved();
  const [revealed, setRevealed] = useState(false);
  const store = offer.store;
  const isCode = offer.type === "code";
  const saved = isSaved(offer.id);

  return (
    <article
      id={offer.id}
      className="grid scroll-mt-28 grid-cols-[118px_minmax(0,1fr)_auto] overflow-hidden rounded-2xl border border-line bg-white transition duration-150 hover:border-[#d2dfc8] hover:shadow-[0_14px_30px_rgba(24,52,16,0.07)] max-[860px]:grid-cols-[104px_minmax(0,1fr)]"
    >
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-[3px] border-r-2 border-dashed border-[#cde1bf] bg-brand-soft px-2.5 py-5 text-center text-brand-dark",
          !isCode && "border-[#f3d6bb] bg-[#fff5eb] text-[#b84a12]"
        )}
      >
        <span className="text-[26px] font-extrabold leading-none tracking-[-1.1px]">
          {offer.badge}
        </span>
        <span className="text-[10px] font-extrabold uppercase leading-[1.2] tracking-[1.4px]">
          {offer.badgeSub}
        </span>
      </div>

      <div className="flex min-w-0 flex-col gap-[7px] px-5 py-[18px]">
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

        <h3 className="text-[17px] font-bold leading-[1.3] tracking-[-0.25px] text-ink">
          {offer.title}
        </h3>
        <p className="text-[13px] leading-[1.55] text-muted">
          {offer.description}
        </p>

        <div className="mt-px flex flex-wrap gap-4 text-[11.5px] text-[#8b9483]">
          <span className="inline-flex items-center">
            <Icon name="clock" className="mr-1 h-[13px] w-[13px]" />
            Expires {formatDate(offer.expires)}
          </span>
          <span className="inline-flex items-center">
            <Icon name="users" className="mr-1 h-[13px] w-[13px]" />
            {offer.uses.toLocaleString("en-US")} used today
          </span>
        </div>

        {offer.terms ? (
          <details className="text-[11.5px] text-[#8b9483]">
            <summary className="terms-summary w-max cursor-pointer font-semibold">
              Terms &amp; conditions
            </summary>
            <p className="mt-[5px] leading-[1.55] text-[#77806f]">
              {offer.terms}
            </p>
          </details>
        ) : null}
      </div>

      <div className="flex min-w-[168px] flex-col justify-center gap-2 py-[18px] pl-1 pr-[18px] max-[860px]:col-span-2 max-[860px]:min-w-0 max-[860px]:flex-row max-[860px]:items-center max-[860px]:px-[18px] max-[860px]:pb-4 max-[860px]:pt-0">
        {isCode ? (
          revealed ? (
            <div className="flex flex-1 flex-col items-stretch gap-[7px] rounded-[10px] border-[1.5px] border-dashed border-[#97c77a] bg-[#f4f9ef] p-2 max-[860px]:flex-row max-[860px]:items-center">
              <span className="flex flex-col gap-0.5 pl-[3px] leading-[1.1]">
                <span className="text-[8.5px] font-extrabold uppercase tracking-[1px] text-[#6e7f62]">
                  Coupon code
                </span>
                <code className="break-all font-mono text-[13.5px] font-bold tracking-[0.5px] text-brand-dark">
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
                className="btn btn-primary px-2.5 py-2 text-xs"
              >
                Copy
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="btn btn-primary w-full px-3.5"
            >
              Show code
            </button>
          )
        ) : (
          <a
            href={store.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary w-full px-3.5"
          >
            Get deal
            <Icon name="external" className="h-[15px] w-[15px]" />
          </a>
        )}

        <button
          type="button"
          onClick={() => toggle(offer.id)}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved coupons" : "Save this coupon"}
          className={cn(
            "inline-flex items-center justify-center gap-[5px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors hover:bg-[#f2f5ed] hover:text-ink",
            saved ? "text-brand-dark" : "text-[#6a7462]"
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
