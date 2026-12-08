"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { StoreSummary } from "@/lib/data";
import { fetchStoreSummaries } from "@/lib/client-data";
import { cn } from "@/lib/utils";
import { StoreCard, storeGridClass } from "./StoreCard";

const PAGE_SIZE = 48;

export function AllStoresBrowser({
  initialStores,
  total,
  categories,
}: {
  initialStores: StoreSummary[];
  total: number;
  categories: string[];
}) {
  const [stores, setStores] = useState<StoreSummary[]>(initialStores);
  const [category, setCategory] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void fetchStoreSummaries().then((data) => {
      if (!active) return;
      if (data.length) setStores(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("category");
    if (value && (value === "all" || categories.includes(value))) {
      setCategory(value);
    }
  }, [categories]);

  const filtered =
    category === "all"
      ? stores
      : stores.filter((store) => store.category === category);
  const visible = filtered.slice(0, visibleCount);

  function choose(next: string) {
    setCategory(next);
    setVisibleCount(PAGE_SIZE);
    const href =
      next === "all"
        ? "/coupons/"
        : `/coupons/?category=${encodeURIComponent(next)}`;
    window.history.replaceState(null, "", href);
  }

  return (
    <>
      <div className="no-scrollbar -mx-4 mb-[18px] flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-[22px] sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        <button
          type="button"
          onClick={() => choose("all")}
          className={cn("chip shrink-0", category === "all" && "chip-active")}
        >
          All stores
        </button>
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => choose(item)}
            className={cn("chip shrink-0", category === item && "chip-active")}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 sm:mb-3.5">
        <p className="text-[12.5px] text-muted sm:text-[13px]">
          {loading && stores.length < total
            ? `Showing ${visible.length} of ${total} stores…`
            : `${filtered.length} store${filtered.length === 1 ? "" : "s"}`}
        </p>
        <Link
          href="/coupons/all-brands/"
          className="text-[12.5px] font-bold text-brand-dark underline-offset-2 hover:underline sm:text-[13px]"
        >
          Browse A–Z brand index
        </Link>
      </div>

      <div className={storeGridClass}>
        {visible.map((store) => (
          <StoreCard key={store.slug} store={store} />
        ))}
      </div>

      {visibleCount < filtered.length ? (
        <div className="mt-7 flex justify-center sm:mt-8">
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            className="btn btn-outline w-full sm:w-auto"
          >
            Load more stores
          </button>
        </div>
      ) : null}
    </>
  );
}
