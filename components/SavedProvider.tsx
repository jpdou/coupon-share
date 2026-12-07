"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { CouponOffer } from "@/lib/data";

const SAVED_KEY = "couponshare:saved:v2";

type SavedContextValue = {
  saved: CouponOffer[];
  ready: boolean;
  isSaved: (offerId: string) => boolean;
  toggle: (offer: CouponOffer) => void;
  clear: () => void;
  notify: (message: string) => void;
};

const SavedContext = createContext<SavedContextValue | null>(null);

function snapshot(offer: CouponOffer): CouponOffer {
  return {
    id: offer.id,
    type: offer.type,
    badge: offer.badge,
    badgeSub: offer.badgeSub,
    title: offer.title,
    description: offer.description,
    ...(offer.code ? { code: offer.code } : {}),
    expires: offer.expires,
    verified: offer.verified,
    ...(offer.featured ? { featured: true } : {}),
    store: {
      slug: offer.store.slug,
      name: offer.store.name,
      category: offer.store.category,
      logo: offer.store.logo,
      websiteUrl: offer.store.websiteUrl,
    },
  };
}

function isCouponOffer(value: unknown): value is CouponOffer {
  if (!value || typeof value !== "object") return false;
  const offer = value as Partial<CouponOffer>;
  return (
    typeof offer.id === "string" &&
    typeof offer.title === "string" &&
    Boolean(offer.store) &&
    typeof offer.store?.slug === "string"
  );
}

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState<CouponOffer[]>([]);
  const [mounted, setMounted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(SAVED_KEY) || "[]");
      if (Array.isArray(stored)) {
        setSaved(stored.filter(isCouponOffer).map(snapshot));
      }
    } catch {
      /* Storage can be unavailable in private mode; saving still works for this session. */
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      /* Ignore quota or privacy-mode errors. */
    }
  }, [saved, mounted]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const isSaved = useCallback(
    (offerId: string) => saved.some((offer) => offer.id === offerId),
    [saved]
  );

  const toggle = useCallback(
    (offer: CouponOffer) => {
      const alreadySaved = saved.some((entry) => entry.id === offer.id);
      setSaved((prev) =>
        alreadySaved
          ? prev.filter((entry) => entry.id !== offer.id)
          : [...prev, snapshot(offer)]
      );
      notify(
        alreadySaved
          ? "Removed from your saved coupons."
          : "Coupon saved — find it under Saved."
      );
    },
    [saved, notify]
  );

  const clear = useCallback(() => {
    setSaved([]);
    notify("Saved coupons cleared.");
  }, [notify]);

  return (
    <SavedContext.Provider
      value={{ saved, ready: mounted, isSaved, toggle, clear, notify }}
    >
      {children}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-[calc(20px+env(safe-area-inset-bottom))] left-1/2 z-[120] w-max max-w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl bg-[#172319] px-5 py-3 text-center text-[13.5px] font-semibold leading-snug text-white shadow-[0_16px_34px_rgba(0,0,0,0.24)] transition-all duration-200 sm:bottom-[26px] sm:rounded-full ${
          toast
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        {toast}
      </div>
    </SavedContext.Provider>
  );
}

export function useSaved(): SavedContextValue {
  const context = useContext(SavedContext);
  if (!context) {
    throw new Error("useSaved must be used inside SavedProvider");
  }
  return context;
}
