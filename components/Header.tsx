"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./Icons";
import { useSaved } from "./SavedProvider";
import { SearchForm } from "./SearchForm";

export function Header({
  categories,
  desktopCategories,
}: {
  categories: string[];
  desktopCategories: string[];
}) {
  const pathname = usePathname();
  const { saved } = useSaved();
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
  const isAllBrands = pathname.startsWith("/coupons/all-brands");

  return (
    <>
      <div className="bg-brand-deep text-[11.5px] text-[#d7e8cd] sm:text-[12.5px]">
        <div className="container-page flex min-h-9 items-center justify-between gap-5">
          <span className="inline-flex items-center gap-[7px]">
            <Icon name="shield" className="h-3.5 w-3.5 text-[#9fd08a]" />
            Every code checked by our team
          </span>
          <div className="flex items-center gap-5 max-[860px]:hidden">
            <Link href="/coupons/" className="transition-colors hover:text-white">
              Browse coupons
            </Link>
          </div>
        </div>
      </div>

      <header className="sticky top-0 z-[60] border-b border-line bg-white shadow-header">
        <div className="container-page flex flex-wrap items-center justify-between gap-[22px] py-[13px] max-[860px]:gap-x-3 max-[860px]:gap-y-2.5 max-[860px]:py-3 max-[400px]:gap-x-2">
          <Link
            href="/"
            aria-label="CouponShare home"
            className="order-1 inline-flex shrink-0 items-center gap-2 text-[19px] font-extrabold tracking-[-0.6px] text-ink sm:gap-[9px] sm:text-[21px]"
          >
            <span className="grid h-9 w-9 -rotate-6 place-items-center rounded-[10px] bg-brand text-white shadow-[0_5px_12px_rgba(63,143,47,0.24)] sm:h-[38px] sm:w-[38px] sm:rounded-[11px]">
              <Icon name="ticket" className="h-5 w-5 sm:h-[21px] sm:w-[21px]" />
            </span>
            <span>
              Coupon<span className="text-brand">Share</span>
            </span>
          </Link>

          <div className="order-3 max-w-[560px] flex-1 max-[860px]:basis-full max-[860px]:max-w-none min-[861px]:order-2">
            <SearchForm />
          </div>

          <div className="order-2 flex items-center gap-2 min-[861px]:order-3">
            <Link
              href="/saved/"
              aria-label="Saved coupons"
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-[13px] font-bold text-ink transition-colors hover:bg-bg-alt max-[860px]:min-h-11 max-[860px]:min-w-11 max-[860px]:justify-center max-[400px]:px-1.5"
            >
              <Icon name="bookmark" className="h-[17px] w-[17px]" />
              <span className="max-[860px]:hidden">Saved</span>
              <span className="grid h-[21px] min-w-[21px] place-items-center rounded-full bg-brand-soft px-1.5 text-[11px] font-extrabold leading-none text-brand-dark">
                {saved.length}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="hidden h-11 w-11 place-items-center rounded-[10px] border border-line bg-white text-ink max-[860px]:grid"
            >
              <Icon name={menuOpen ? "close" : "menu"} />
            </button>
          </div>
        </div>

        <nav
          aria-label="Coupon categories"
          className="relative border-t border-[#eef2e9] max-[860px]:hidden"
        >
          <div className="group">
            <div className="container-page flex items-center gap-1 py-1.5">
              <Link
                href="/coupons/"
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold text-[#4d5646] transition-colors hover:bg-bg-alt hover:text-brand-dark",
                  isCoupons &&
                    !activeCategory &&
                    "bg-brand-soft font-bold text-brand-dark"
                )}
              >
                All coupons
              </Link>
              <Link
                href="/coupons/all-brands/"
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold text-[#4d5646] transition-colors hover:bg-bg-alt hover:text-brand-dark",
                  isAllBrands && "bg-brand-soft font-bold text-brand-dark"
                )}
              >
                All brands
              </Link>
              <span
                tabIndex={0}
                aria-haspopup="true"
                className="inline-flex shrink-0 cursor-default items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold text-[#4d5646] transition-colors hover:bg-bg-alt hover:text-brand-dark focus-visible:bg-bg-alt focus-visible:text-brand-dark focus-visible:outline-none"
              >
                All categories
                <Icon name="chevronRight" className="h-3.5 w-3.5 rotate-90" />
              </span>
              <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                {desktopCategories.map((category, index) => (
                  <Link
                    key={category}
                    href={`/coupons/?category=${encodeURIComponent(category)}`}
                    className={cn(
                      "shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-semibold text-[#4d5646] transition-colors hover:bg-bg-alt hover:text-brand-dark",
                      index >= 4 && "hidden",
                      index >= 4 && index < 5 && "min-[1024px]:inline-flex",
                      index >= 5 && index < 7 && "min-[1200px]:inline-flex",
                      isCoupons &&
                        activeCategory === category &&
                        "bg-brand-soft font-bold text-brand-dark"
                    )}
                  >
                    {category}
                  </Link>
                ))}
              </div>
              <span className="ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11.5px] font-bold text-brand-dark">
                <Icon name="sparkles" className="h-[13px] w-[13px]" />
                New codes daily
              </span>
            </div>

            <div className="invisible absolute inset-x-0 top-full z-[70] opacity-0 transition-[opacity,visibility] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
              <div className="container-page pb-3">
                <div className="max-h-[calc(100dvh-150px)] overflow-y-auto rounded-b-[16px] border border-t-0 border-line bg-white p-4 shadow-[0_20px_45px_rgba(20,40,14,0.16)]">
                  <div className="mb-2 flex items-center justify-between gap-3 px-2">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-[1.1px] text-muted">
                      All categories
                    </span>
                    <Link
                      href="/coupons/all-brands/"
                      className="text-[11.5px] font-bold text-brand-dark underline-offset-2 hover:underline"
                    >
                      All brands A–Z
                    </Link>
                  </div>
                  <div className="grid grid-cols-4 gap-x-4 gap-y-0.5">
                    {desktopCategories.map((category) => (
                      <Link
                        key={category}
                        href={`/coupons/?category=${encodeURIComponent(category)}`}
                        className={cn(
                          "rounded-md px-2 py-1.5 text-[12.5px] font-semibold text-[#4d5646] transition-colors hover:bg-bg-alt hover:text-brand-dark",
                          isCoupons &&
                            activeCategory === category &&
                            "bg-brand-soft font-bold text-brand-dark"
                        )}
                      >
                        {category}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </nav>

        {menuOpen ? (
          <div className="absolute left-0 right-0 top-full z-[70] flex max-h-[calc(100dvh-120px)] flex-col overflow-y-auto overscroll-contain border-t border-line bg-white px-5 pb-5 pt-3.5 shadow-[0_22px_40px_rgba(18,38,14,0.16)]">
            <div className="flex items-center justify-between pb-1.5 text-ink">
              <strong>Menu</strong>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="grid h-10 w-10 place-items-center rounded-lg bg-bg-alt text-muted"
              >
                <Icon name="close" />
              </button>
            </div>
            <Link
              href="/coupons/"
              onClick={() => setMenuOpen(false)}
              className="flex min-h-[48px] items-center gap-2 border-b border-[#f1f4ec] py-3 text-[14.5px] font-semibold text-ink"
            >
              All coupons
            </Link>
            <Link
              href="/coupons/all-brands/"
              onClick={() => setMenuOpen(false)}
              className="flex min-h-[48px] items-center gap-2 border-b border-[#f1f4ec] py-3 text-[14.5px] font-semibold text-ink"
            >
              All brands
            </Link>
            {categories.map((category) => (
              <Link
                key={category}
                href={`/coupons/?category=${encodeURIComponent(category)}`}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[48px] items-center gap-2 border-b border-[#f1f4ec] py-3 text-[14.5px] font-semibold text-ink"
              >
                {category}
              </Link>
            ))}
            <Link
              href="/saved/"
              onClick={() => setMenuOpen(false)}
              className="flex min-h-[48px] items-center gap-2 border-b border-[#f1f4ec] py-3 text-[14.5px] font-semibold text-ink"
            >
              <Icon name="bookmark" className="h-4 w-4 text-brand" />
              Saved coupons
              <span className="ml-auto grid h-[21px] min-w-[21px] place-items-center rounded-full bg-brand-soft px-1.5 text-[11px] font-extrabold text-brand-dark">
                {saved.length}
              </span>
            </Link>
          </div>
        ) : null}
      </header>
    </>
  );
}
