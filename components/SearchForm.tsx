"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CouponOffer, StoreSummary } from "@/lib/data";
import {
  fetchOfferShard,
  fetchStoreSummaries,
  shardKey,
} from "@/lib/client-data";
import { cn } from "@/lib/utils";
import { Icon } from "./Icons";

export function SearchForm({
  placeholder = "Search stores or coupons",
  large = false,
  className,
}: {
  placeholder?: string;
  large?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [stores, setStores] = useState<StoreSummary[] | null>(null);
  const [offers, setOffers] = useState<CouponOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const storesRequested = useRef(false);

  function ensureStores() {
    if (storesRequested.current) return;
    storesRequested.current = true;
    setLoading(true);
    void fetchStoreSummaries().then((data) => {
      setStores(data);
      setLoading(false);
    });
  }

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const needle = query.trim().toLowerCase();

  useEffect(() => {
    if (!needle) {
      setOffers([]);
      return;
    }

    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      void fetchOfferShard(shardKey(needle)).then((data) => {
        if (!active) return;
        setOffers(
          data
            .filter(
              (offer) =>
                offer.title.toLowerCase().includes(needle) ||
                (offer.code ? offer.code.toLowerCase().includes(needle) : false)
            )
            .slice(0, 3)
        );
        setLoading(false);
      });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [needle]);

  const storeMatches = useMemo(() => {
    if (!needle || !stores) return [];
    return stores
      .filter(
        (store) =>
          store.name.toLowerCase().includes(needle) ||
          store.category.toLowerCase().includes(needle)
      )
      .slice(0, 4);
  }, [needle, stores]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    setOpen(false);
    router.push(
      value ? `/search/?q=${encodeURIComponent(value)}` : "/coupons/"
    );
  }

  const hasSuggestions = storeMatches.length > 0 || offers.length > 0;

  return (
    <div ref={wrapperRef} className={cn("relative flex-1", className)}>
      <form
        role="search"
        onSubmit={submit}
        className={cn(
          "flex items-center gap-2 rounded-full border-2 bg-white transition",
          "border-[#dbe3d3] py-[3px] pl-[15px] pr-[3px] focus-within:border-brand focus-within:shadow-[0_0_0_4px_rgba(63,143,47,0.1)]",
          large &&
            "border-brand py-[5px] pl-[18px] shadow-[0_12px_26px_rgba(45,106,32,0.14)]"
        )}
      >
        <Icon name="search" className="h-[18px] w-[18px] text-[#8c9684]" />
        <input
          type="search"
          name="q"
          value={query}
          onChange={(event) => {
            ensureStores();
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            ensureStores();
            if (query.trim()) setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          aria-label="Search stores and coupons"
          autoComplete="off"
          className={cn(
            "min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-[#909a88]",
            large ? "py-[11px] sm:text-[15px]" : "py-[7px] sm:text-sm"
          )}
        />
        <button
          type="submit"
          className={cn(
            "btn btn-primary shrink-0",
            large
              ? "px-4 py-3 text-sm sm:px-6"
              : "px-4 py-[9px] text-[13px] sm:px-[18px]"
          )}
        >
          Search
        </button>
      </form>

      {open && needle ? (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-[80] max-h-[min(420px,62vh)] overflow-y-auto overscroll-contain rounded-[14px] border border-line bg-white shadow-lift">
          {hasSuggestions ? (
            <>
              {storeMatches.length ? (
                <div className="px-2 pb-1 pt-[10px]">
                  <span className="block px-[10px] pb-[6px] pt-[2px] text-[10.5px] font-extrabold uppercase tracking-[1.2px] text-[#8a9382]">
                    Stores
                  </span>
                  {storeMatches.map((store) => (
                    <Link
                      key={store.slug}
                      href={`/coupons/${store.slug}/`}
                      onClick={() => setOpen(false)}
                      className="flex min-h-[48px] items-center gap-[10px] rounded-[10px] px-[10px] py-[10px] transition-colors hover:bg-bg-alt"
                    >
                      <span
                        className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] text-[13px] font-extrabold text-white"
                        style={{ background: store.logo.bg }}
                      >
                        {store.logo.text}
                      </span>
                      <span className="flex min-w-0 flex-col gap-px">
                        <strong className="text-[13.5px] font-bold text-ink">
                          {store.name}
                        </strong>
                        <small className="text-[11.5px] text-muted">
                          {store.category} · {store.offerCount} offers
                        </small>
                      </span>
                      <Icon
                        name="chevronRight"
                        className="ml-auto h-[15px] w-[15px] text-[#a4ad9c]"
                      />
                    </Link>
                  ))}
                </div>
              ) : null}

              {offers.length ? (
                <div className="border-t border-[#f0f3ec] px-2 pb-1 pt-[10px]">
                  <span className="block px-[10px] pb-[6px] pt-[2px] text-[10.5px] font-extrabold uppercase tracking-[1.2px] text-[#8a9382]">
                    Coupons
                  </span>
                  {offers.map((offer) => (
                    <Link
                      key={offer.id}
                      href={`/coupons/${offer.store.slug}/`}
                      onClick={() => setOpen(false)}
                      className="flex min-h-[48px] items-center gap-[10px] rounded-[10px] px-[10px] py-[10px] transition-colors hover:bg-bg-alt"
                    >
                      <span className="tag-pill min-w-[58px] justify-center bg-brand-soft text-brand-dark">
                        {offer.badge} {offer.badgeSub}
                      </span>
                      <span className="flex min-w-0 flex-col gap-px">
                        <strong className="truncate text-[13.5px] font-bold text-ink">
                          {offer.title}
                        </strong>
                        <small className="text-[11.5px] text-muted">
                          {offer.store.name}
                        </small>
                      </span>
                      <Icon
                        name="chevronRight"
                        className="ml-auto h-[15px] w-[15px] text-[#a4ad9c]"
                      />
                    </Link>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <div className="px-[18px] py-4 text-[13px] text-muted">
              {loading || stores === null
                ? "Searching…"
                : `No matches for “${query.trim()}”. Try another store.`}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
