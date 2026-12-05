"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const SAVED_KEY = "couponshare:saved";

type SavedContextValue = {
  saved: string[];
  ready: boolean;
  isSaved: (offerId: string) => boolean;
  toggle: (offerId: string) => void;
  clear: () => void;
  notify: (message: string) => void;
};

const SavedContext = createContext<SavedContextValue | null>(null);

export function SavedProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(SAVED_KEY) || "[]");
      if (Array.isArray(stored)) {
        setSaved(stored.filter((item): item is string => typeof item === "string"));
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
    (offerId: string) => saved.includes(offerId),
    [saved]
  );

  const toggle = useCallback(
    (offerId: string) => {
      const alreadySaved = saved.includes(offerId);
      setSaved((prev) =>
        alreadySaved ? prev.filter((id) => id !== offerId) : [...prev, offerId]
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
        className={`fixed bottom-[26px] left-1/2 z-[120] max-w-[min(92vw,460px)] -translate-x-1/2 rounded-full bg-[#172319] px-5 py-3 text-center text-[13.5px] font-semibold text-white shadow-[0_16px_34px_rgba(0,0,0,0.24)] transition-all duration-200 ${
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
