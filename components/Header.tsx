"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./Icons";
import { useSaved } from "./SavedProvider";
import { SearchForm } from "./SearchForm";
import { useStoreData } from "./StoreDataProvider";

export function Header() {
  const pathname = usePathname();
  const { saved, notify } = useSaved();
  const { categories } = useStoreData();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  useEffect(() => {
    setMenuOpen(false);
    setActiveCategory(
      new URLSearchParams(window.location.search).get("category")
    );
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const isCoupons =
    pathname === "/coupons" || pathname === "/coupons/";

  return (
    <>
      <div className="bg-brand-deep text-[12.5px] text-[#d7e8cd]">
        <div className="container-page flex min-h-9 items-center justify-between gap-5">
          <span className="inline-flex items-center gap-[7px]">
            <Icon name="shield" className="h-3.5 w-3.5 text-[#9fd08a]" />
            Every code checked by our team
          </span>
          <div className="flex items-center gap-5 max-[860px]:hidden">
            <Link href="/coupons/" className="transition-colors hover:text-white">
              Browse coupons
            </Link>
            <button
              type="button"
              onClick={() => notify("This is a static demo — this section is not connected yet.")}
              className="transition-colors hover:text-white"
            >
              Get the app
            </button>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-[60] border-b border-line bg-white shadow-header">
        <div className="container-page flex flex-wrap items-center gap-[22px] py-[13px] max-[860px]:gap-3 max-[860px]:py-3">
          <Link
            href="/"
            aria-label="CouponShare home"
            className="order-1 inline-flex shrink-0 items-center gap-[9px] text-[21px] font-extrabold tracking-[-0.6px] text-ink"
          >
            <span className="grid h-[38px] w-[38px] -rotate-6 place-items-center rounded-[11px] bg-brand text-white shadow-[0_5px_12px_rgba(63,143,47,0.24)]">
              <Icon name="ticket" className="h-[21px] w-[21px]" />
            </span>
            <span>
              Coupon<span className="text-brand">Share</span>
            </span>
          </Link>

          <span className="inline-flex items-center gap-[5px] whitespace-nowrap text-[12.5px] font-semibold text-muted max-[1080px]:hidden">
            <Icon name="pin" className="h-[15px] w-[15px] text-brand" />
            <span>New York, NY</span>
          </span>

          <div className="order-3 max-w-[560px] flex-1 max-[860px]:basis-full max-[860px]:max-w-none">
            <SearchForm />
          </div>

          <div className="order-2 ml-auto flex items-center gap-2">
            <Link
              href="/saved/"
              aria-label="Saved coupons"
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-[13px] font-bold text-ink transition-colors hover:bg-bg-alt"
            >
              <Icon name="bookmark" className="h-[17px] w-[17px]" />
              <span className="max-[860px]:hidden">Saved</span>
              <span className="grid h-[21px] min-w-[21px] place-items-center rounded-full bg-brand-soft px-1.5 text-[11px] font-extrabold leading-none text-brand-dark">
                {saved.length}
              </span>
            </Link>
            <button
              type="button"
              onClick={() =>
                notify("This static demo does not include accounts yet.")
              }
              className="btn btn-outline btn-sm max-[860px]:hidden"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="hidden h-[38px] w-[38px] place-items-center rounded-[10px] border border-line bg-white text-ink max-[860px]:grid"
            >
              <Icon name={menuOpen ? "close" : "menu"} />
            </button>
          </div>
        </div>

        <nav
          aria-label="Coupon categories"
          className="border-t border-[#eef2e9] max-[860px]:hidden"
        >
          <div className="container-page flex flex-wrap items-center gap-1 py-1.5">
            <Link
              href="/coupons/"
              className={cn(
                "rounded-full px-3 py-2 text-[13px] font-semibold text-[#4d5646] transition-colors hover:bg-bg-alt hover:text-brand-dark",
                isCoupons &&
                  !activeCategory &&
                  "bg-brand-soft font-bold text-brand-dark"
              )}
            >
              All coupons
            </Link>
            {categories.map((category) => (
              <Link
                key={category}
                href={`/coupons/?category=${encodeURIComponent(category)}`}
                className={cn(
                  "rounded-full px-3 py-2 text-[13px] font-semibold text-[#4d5646] transition-colors hover:bg-bg-alt hover:text-brand-dark",
                  isCoupons &&
                    activeCategory === category &&
                    "bg-brand-soft font-bold text-brand-dark"
                )}
              >
                {category}
              </Link>
            ))}
            <span className="ml-auto inline-flex items-center gap-1 text-[11.5px] font-bold text-brand-dark">
              <Icon name="sparkles" className="h-[13px] w-[13px]" />
              New codes daily
            </span>
          </div>
        </nav>

        {menuOpen ? (
          <div className="absolute left-0 right-0 top-full z-[70] flex max-h-[calc(100vh-90px)] flex-col overflow-y-auto border-t border-line bg-white px-6 pb-6 pt-3.5 shadow-[0_22px_40px_rgba(18,38,14,0.16)]">
            <div className="flex items-center justify-between pb-1.5 text-ink">
              <strong>Menu</strong>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="grid h-[34px] w-[34px] place-items-center rounded-lg bg-bg-alt text-muted"
              >
                <Icon name="close" />
              </button>
            </div>
            <Link
              href="/coupons/"
              className="flex items-center gap-2 border-b border-[#f1f4ec] py-3 text-[14.5px] font-semibold text-ink"
            >
              All coupons
            </Link>
            {categories.map((category) => (
              <Link
                key={category}
                href={`/coupons/?category=${encodeURIComponent(category)}`}
                className="flex items-center gap-2 border-b border-[#f1f4ec] py-3 text-[14.5px] font-semibold text-ink"
              >
                {category}
              </Link>
            ))}
            <Link
              href="/saved/"
              className="flex items-center gap-2 border-b border-[#f1f4ec] py-3 text-[14.5px] font-semibold text-ink"
            >
              <Icon name="bookmark" className="h-4 w-4 text-brand" />
              Saved coupons
              <span className="ml-auto grid h-[21px] min-w-[21px] place-items-center rounded-full bg-brand-soft px-1.5 text-[11px] font-extrabold text-brand-dark">
                {saved.length}
              </span>
            </Link>
            <button
              type="button"
              onClick={() =>
                notify("This static demo does not include accounts yet.")
              }
              className="btn btn-primary mt-3.5"
            >
              Sign in
            </button>
          </div>
        ) : null}
      </header>
    </>
  );
}
