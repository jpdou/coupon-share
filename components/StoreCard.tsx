import Link from "next/link";
import type { Store } from "@/lib/data";
import { bestPercent, compact, cn } from "@/lib/utils";
import { Icon } from "./Icons";

export const storeGridClass =
  "grid grid-cols-1 gap-[15px] sm:grid-cols-2 lg:grid-cols-3";

export function StoreCard({
  store,
  className,
}: {
  store: Store;
  className?: string;
}) {
  const percent = bestPercent(store);

  return (
    <Link
      href={`/coupons/${store.slug}/`}
      className={cn(
        "flex min-h-[92px] items-center gap-[13px] rounded-[15px] border border-line bg-white p-[17px] transition duration-150 hover:-translate-y-0.5 hover:border-[#bcd9ac] hover:shadow-[0_12px_26px_rgba(24,68,18,0.08)]",
        className
      )}
    >
      <span
        className="grid h-[49px] w-[49px] shrink-0 place-items-center rounded-[12px] text-[18px] font-extrabold tracking-[-0.5px] text-white"
        style={{ background: store.logo.bg }}
      >
        {store.logo.text}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong className="overflow-hidden text-ellipsis whitespace-nowrap text-[15px] font-bold text-ink">
          {store.name}
        </strong>
        <span className="text-[11.5px] text-muted">{store.category}</span>
        <span className="mt-px inline-flex items-center gap-[3px] text-[11.5px] text-[#8a6a12]">
          <Icon name="star" className="h-3 w-3 text-[#eaa800]" />
          <b className="font-bold">{store.rating}</b>
          <span className="text-[#98a091]">({compact(store.reviews)})</span>
        </span>
      </span>
      <span className="ml-auto flex shrink-0 flex-col items-end gap-[3px] text-right">
        <span className="whitespace-nowrap text-[12px] font-extrabold text-brand-dark">
          {store.offers.length} offers
        </span>
        <span className="whitespace-nowrap text-[10.5px] text-[#9aa392]">
          {percent ? `Up to ${percent}% off` : "Deals available"}
        </span>
      </span>
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#f3f6ee] text-[#7e8a74]">
        <Icon name="chevronRight" className="h-[13px] w-[13px]" />
      </span>
    </Link>
  );
}
