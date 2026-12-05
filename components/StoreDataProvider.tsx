"use client";

import { createContext, useContext, useMemo } from "react";
import type { OfferWithStore, Store } from "@/lib/data";

type StoreData = {
  stores: Store[];
  allOffers: OfferWithStore[];
  categories: string[];
};

const StoreDataContext = createContext<StoreData | null>(null);

export function StoreDataProvider({
  stores,
  categories,
  children,
}: {
  stores: Store[];
  categories: string[];
  children: React.ReactNode;
}) {
  const value = useMemo(
    () => ({
      stores,
      categories,
      allOffers: stores.flatMap((store) =>
        store.offers.map((offer) => ({ ...offer, store }))
      ),
    }),
    [stores, categories]
  );

  return (
    <StoreDataContext.Provider value={value}>
      {children}
    </StoreDataContext.Provider>
  );
}

export function useStoreData(): StoreData {
  const context = useContext(StoreDataContext);
  if (!context) {
    throw new Error("useStoreData must be used inside StoreDataProvider");
  }
  return context;
}
