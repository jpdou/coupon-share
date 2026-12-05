"use client";

import { useEffect, useState } from "react";
import type { Store } from "@/lib/data";
import { cn } from "@/lib/utils";
import { StoreCard, storeGridClass } from "./StoreCard";

export function StoreBrowser({
  stores,
  syncUrl = false,
  showCount = false,
}: {
  stores: Store[];
  syncUrl?: boolean;
  showCount?: boolean;
}) {
  const [category, setCategory] = useState("all");

  useEffect(() => {
    if (!syncUrl) return;
    const value = new URLSearchParams(window.location.search).get("category");
    if (
      value &&
      (value === "all" || stores.some((store) => store.category === value))
    ) {
      setCategory(value);
    }
  }, [syncUrl, stores]);

  const available = Array.from(new Set(stores.map((store) => store.category)));
  const visible =
    category === "all"
      ? stores
      : stores.filter((store) => store.category === category);

  function choose(next: string) {
    setCategory(next);
    if (!syncUrl) return;
    const href =
      next === "all"
        ? "/coupons/"
        : `/coupons/?category=${encodeURIComponent(next)}`;
    window.history.replaceState(null, "", href);
  }

  return (
    <>
      <div className="mb-[22px] flex flex-wrap gap-[9px]">
        <button
          type="button"
          onClick={() => choose("all")}
          className={cn("chip", category === "all" && "chip-active")}
        >
          All stores
        </button>
        {available.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => choose(item)}
            className={cn("chip", category === item && "chip-active")}
          >
            {item}
          </button>
        ))}
      </div>

      {showCount ? (
        <p className="mb-3.5 text-[13px] text-muted">
          {visible.length} store{visible.length === 1 ? "" : "s"}
        </p>
      ) : null}

      <div className={storeGridClass}>
        {visible.map((store) => (
          <StoreCard key={store.slug} store={store} />
        ))}
      </div>
    </>
  );
}
