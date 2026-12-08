"use client";

import Link from "next/link";
import type { StoreSummary } from "@/lib/data";
import { Icon } from "./Icons";
import { useSaved } from "./SavedProvider";

export function Footer({
  popularStores,
  categories,
}: {
  popularStores: StoreSummary[];
  categories: string[];
}) {
  const { notify } = useSaved();

  return (
    <footer className="mt-auto bg-[#142414] text-[#b9c9b2]">
      <div className="container-page grid grid-cols-[2fr_1fr_1fr_1fr] gap-10 pb-10 pt-9 max-[940px]:grid-cols-[1.4fr_1fr_1fr] max-[640px]:grid-cols-1 max-[640px]:gap-7 sm:pt-[52px]">
        <div>
          <Link
            href="/"
            aria-label="CouponShare home"
            className="inline-flex items-center gap-[9px] text-[21px] font-extrabold tracking-[-0.6px] text-white"
          >
            <span className="grid h-[38px] w-[38px] -rotate-6 place-items-center rounded-[11px] bg-brand text-white">
              <Icon name="ticket" className="h-[21px] w-[21px]" />
            </span>
            <span>
              Coupon<span className="text-[#8ed073]">Share</span>
            </span>
          </Link>
          <p className="mt-3.5 max-w-[320px] text-[12.5px] leading-relaxed text-[#9fb198]">
            Verified coupon codes and hand-checked deals from the brands you
            love, updated every day by our community.
          </p>
          <div className="mt-[18px] flex gap-2">
            <button
              type="button"
              onClick={() => notify("This is a static demo — this section is not connected yet.")}
              className="rounded-[9px] border border-white/20 px-3.5 py-2.5 text-[11.5px] font-semibold text-[#dbe7d5] transition-colors hover:bg-white/10"
            >
              App Store
            </button>
            <button
              type="button"
              onClick={() => notify("This is a static demo — this section is not connected yet.")}
              className="rounded-[9px] border border-white/20 px-3.5 py-2.5 text-[11.5px] font-semibold text-[#dbe7d5] transition-colors hover:bg-white/10"
            >
              Google Play
            </button>
          </div>
        </div>

        <div className="flex flex-col items-start gap-0.5">
          <h4 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[1.2px] text-white">
            Popular stores
          </h4>
          {popularStores.slice(0, 6).map((store) => (
            <Link
              key={store.slug}
              href={`/coupons/${store.slug}/`}
              className="py-[7px] text-[13px] text-[#a9baa2] transition-colors hover:text-white sm:py-[5px] sm:text-[12.5px]"
            >
              {store.name} coupons
            </Link>
          ))}
          <Link
            href="/coupons/all-brands/"
            className="py-[7px] text-[13px] font-semibold text-[#cfe3c2] transition-colors hover:text-white sm:py-[5px] sm:text-[12.5px]"
          >
            All brands A–Z
          </Link>
        </div>

        <div className="flex flex-col items-start gap-0.5">
          <h4 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[1.2px] text-white">
            Categories
          </h4>
          {categories.map((category) => (
            <Link
              key={category}
              href={`/coupons/?category=${encodeURIComponent(category)}`}
              className="py-[7px] text-[13px] text-[#a9baa2] transition-colors hover:text-white sm:py-[5px] sm:text-[12.5px]"
            >
              {category}
            </Link>
          ))}
        </div>

        <div className="flex flex-col items-start gap-0.5 max-[640px]:flex-row max-[640px]:flex-wrap max-[640px]:items-center max-[640px]:gap-x-[18px]">
          <h4 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[1.2px] text-white">
            Company
          </h4>
          {[
            "About CouponShare",
            "Help center",
            "Privacy policy",
            "Terms of use",
          ].map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => notify("This is a static demo — this section is not connected yet.")}
              className="py-[7px] text-left text-[13px] text-[#a9baa2] transition-colors hover:text-white sm:py-[5px] sm:text-[12.5px]"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="container-page flex justify-between gap-6 border-t border-white/10 pb-[30px] pt-5 text-[11px] leading-relaxed text-[#83957c] max-[640px]:flex-col max-[640px]:gap-2">
        <span>&copy; 2026 CouponShare. All rights reserved.</span>
        <span>
          CouponShare is an independent coupon aggregator and is not affiliated
          with the stores listed.
        </span>
      </div>
    </footer>
  );
}
