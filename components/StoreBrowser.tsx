"use client";

import { useState } from "react";
import type { StoreSummary } from "@/lib/data";
import { cn } from "@/lib/utils";
import { StoreCard, storeGridClass } from "./StoreCard";

export function StoreBrowser({ stores }: { stores: StoreSummary[] }) {
  const [category, setCategory] = useState("all");
  const available = Array.from(new Set(stores.map((store) => store.category)));
  const visible =
    category === "all"
      ? stores
      : stores.filter((store) => store.category === category);

  return (
    <>
      <div className="no-scrollbar -mx-4 mb-[18px] flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mb-[22px] sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={cn("chip shrink-0", category === "all" && "chip-active")}
        >
          All stores
        </button>
        {available.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={cn("chip shrink-0", category === item && "chip-active")}
          >
            {item}
          </button>
        ))}
      </div>

      <div className={storeGridClass}>
        {visible.map((store) => (
          <StoreCard key={store.slug} store={store} />
        ))}
      </div>
    </>
  );
}
