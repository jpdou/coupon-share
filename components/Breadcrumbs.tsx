import Link from "next/link";
import { Icon } from "./Icons";

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-1 py-1.5 pt-3 text-xs font-medium text-[#8d9785] sm:pt-[18px]"
    >
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        if (isLast || !item.href) {
          return (
            <span key={item.label} aria-current="page">
              {item.label}
            </span>
          );
        }
        return (
          <span key={item.label} className="contents">
            <Link
              href={item.href}
              className="text-[#69745f] transition-colors hover:text-brand-dark"
            >
              {item.label}
            </Link>
            <span className="inline-flex text-[#b2bcaa]">
              <Icon name="chevronRight" className="h-[11px] w-[11px]" />
            </span>
          </span>
        );
      })}
    </nav>
  );
}
