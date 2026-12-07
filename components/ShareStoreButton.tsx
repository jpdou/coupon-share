"use client";

import { useSaved } from "./SavedProvider";
import { Icon } from "./Icons";
import { copyText } from "@/lib/clipboard";

export function ShareStoreButton({
  slug,
  name,
  className,
}: {
  slug: string;
  name: string;
  className?: string;
}) {
  const { notify } = useSaved();

  async function share() {
    const url = `${window.location.origin}/coupons/${slug}/`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${name} coupons on CouponShare`,
          text: `Verified ${name} coupon codes`,
          url,
        });
        return;
      } catch {
        /* The user dismissed the native share sheet. */
      }
    }
    await copyText(url);
    notify("Page link copied to your clipboard.");
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      className={`btn btn-ghost ${className ?? ""}`}
    >
      <Icon name="share" className="h-[15px] w-[15px]" />
      Share
    </button>
  );
}
