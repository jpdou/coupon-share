"use client";

import { useState } from "react";
import type { Store } from "@/lib/data";
import { cn } from "@/lib/utils";
import { CouponCard } from "./CouponCard";

type Filter = "all" | "code" | "deal";

export function OfferList({
  store,
  showOfferDetails = false,
}: {
  store: Store;
  showOfferDetails?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const codeCount = store.offers.filter((offer) => offer.type === "code").length;
  const dealCount = store.offers.filter((offer) => offer.type === "deal").length;
  const visible = store.offers.filter(
    (offer) => filter === "all" || offer.type === filter
  );

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "All offers", count: store.offers.length },
    { key: "code", label: "Coupon codes", count: codeCount },
    { key: "deal", label: "Deals", count: dealCount },
  ];

  return (
    <>
      <div className="mb-[18px] flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={cn("chip", filter === item.key && "chip-active")}
          >
            {item.label} <span className="text-[11px] opacity-65">{item.count}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3.5">
        {visible.length ? (
          visible.map((offer) => (
            <CouponCard
              key={offer.id}
              offer={{ ...offer, store }}
              showOfferDetails={showOfferDetails}
            />
          ))
        ) : (
          <p className="rounded-[14px] border border-dashed border-[#d9e2d1] p-[26px] text-center text-[13.5px] text-muted">
            No offers match this filter right now.
          </p>
        )}
      </div>
    </>
  );
}
