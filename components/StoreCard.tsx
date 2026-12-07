import Link from "next/link";
import type { StoreSummary } from "@/lib/data";
import { compact, cn } from "@/lib/utils";
import { Icon } from "./Icons";

export const storeGridClass =
  "grid grid-cols-1 gap-[15px] sm:grid-cols-2 lg:grid-cols-3";

export function StoreCard({
  store,
  className,
}: {
  store: StoreSummary;
  className?: string;
}) {
  const percent = store.bestPercent;

  return (
    <Link
      href={`/coupons/${store.slug}/`}
      className={cn(
        "flex min-h-[84px] items-center gap-3 rounded-[14px] border border-line bg-white p-3.5 transition duration-150 hover:-translate-y-0.5 hover:border-[#bcd9ac] hover:shadow-[0_12px_26px_rgba(24,68,18,0.08)] sm:min-h-[92px] sm:gap-[13px] sm:rounded-[15px] sm:p-[17px]",
        className
      )}
    >
      {store.logo.imageUrl ? (
        <img
          src={store.logo.imageUrl}
          alt={store.logo.alt ?? `${store.name} logo`}
          width={49}
          height={49}
          loading="lazy"
          decoding="async"
          className="h-11 w-11 shrink-0 rounded-[11px] border border-[#ebefe6] bg-white object-contain sm:h-[49px] sm:w-[49px] sm:rounded-[12px]"
        />
      ) : (
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-[11px] text-[16px] font-extrabold tracking-[-0.5px] text-white sm:h-[49px] sm:w-[49px] sm:rounded-[12px] sm:text-[18px]"
          style={{ background: store.logo.bg }}
        >
          {store.logo.text}
        </span>
      )}
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong className="overflow-hidden text-ellipsis whitespace-nowrap text-[14.5px] font-bold text-ink sm:text-[15px]">
          {store.name}
        </strong>
        <span className="text-[11px] text-muted sm:text-[11.5px]">{store.category}</span>
        <span className="mt-px inline-flex items-center gap-[3px] text-[11px] text-[#8a6a12] sm:text-[11.5px]">
          <Icon name="star" className="h-3 w-3 text-[#eaa800]" />
          <b className="font-bold">{store.rating}</b>
          <span className="text-[#98a091]">({compact(store.reviews)})</span>
        </span>
      </span>
      <span className="ml-auto flex shrink-0 flex-col items-end gap-[3px] text-right">
        <span className="whitespace-nowrap text-[11.5px] font-extrabold text-brand-dark sm:text-[12px]">
          {store.offerCount} offers
        </span>
        <span className="whitespace-nowrap text-[10px] text-[#9aa392] sm:text-[10.5px]">
          {percent ? `Up to ${percent}% off` : "Deals available"}
        </span>
      </span>
      <span className="hidden h-6 w-6 shrink-0 place-items-center rounded-full bg-[#f3f6ee] text-[#7e8a74] sm:grid">
        <Icon name="chevronRight" className="h-[13px] w-[13px]" />
      </span>
    </Link>
  );
}
