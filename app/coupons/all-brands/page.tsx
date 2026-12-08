import type { Metadata } from "next";
import { BrandLetterNav } from "@/components/BrandLetterNav";
import { Icon } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { PageHero } from "@/components/PageHero";
import { getAllStoreSummaries } from "@/lib/catalog";
import type { StoreSummary } from "@/lib/data";
import { breadcrumbJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "All Brands – A-Z Coupon Index",
  description:
    "Browse every store on CouponShare from A to Z and jump straight to its verified coupon codes, promo codes and deals.",
  alternates: { canonical: "/coupons/all-brands/" },
};

const LETTERS = [
  "#",
  ...Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index)),
];

function initialOf(name: string) {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  const first = normalized.charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function AllBrandsPage() {
  const stores = [...getAllStoreSummaries()].sort((a, b) =>
    a.name.localeCompare(b.name, "en", { sensitivity: "base" })
  );

  const groups = new Map<string, StoreSummary[]>();
  for (const store of stores) {
    const letter = initialOf(store.name);
    const group = groups.get(letter);
    if (group) {
      group.push(store);
    } else {
      groups.set(letter, [store]);
    }
  }
  const activeLetters = LETTERS.filter((letter) => groups.has(letter));
  const brandCount = stores.length.toLocaleString("en-US");

  return (
    <div id="top">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "All coupon stores", path: "/coupons/" },
          { name: "All brands", path: "/coupons/all-brands/" },
        ])}
      />

      <PageHero
        title="All brands"
        description={`Every store on CouponShare in one A-Z index. Jump to a letter, then open the store for its verified codes and deals.`}
        crumbs={[
          { label: "Home", href: "/" },
          { label: "All coupon stores", href: "/coupons/" },
          { label: "All brands" },
        ]}
        extra={
          <div className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#dfe8d6] bg-white px-4 py-3 text-center sm:w-auto sm:min-w-[132px] sm:flex-col sm:gap-0.5 sm:px-5 sm:py-4">
            <Icon name="ticket" className="h-4 w-4 text-brand sm:h-5 sm:w-5" />
            <strong className="text-xl font-extrabold leading-[1.1] text-ink sm:text-2xl">
              {brandCount}
            </strong>
            <span className="text-[11px] font-semibold text-muted">
              brands indexed
            </span>
          </div>
        }
      />

      <section className="py-8 sm:py-[58px]">
        <div className="container-page">
          <BrandLetterNav activeLetters={activeLetters} />

          <div className="space-y-9 sm:space-y-10">
            {activeLetters.map((letter) => {
              const group = groups.get(letter) ?? [];
              const anchor = letter === "#" ? "num" : letter.toLowerCase();
              const links = group
                .map(
                  (store) =>
                    `<li><a href="/coupons/${escapeHtml(store.slug)}/">${escapeHtml(store.name)}</a></li>`
                )
                .join("");

              return (
                <section
                  key={letter}
                  id={`brands-${anchor}`}
                  className="scroll-mt-[150px] min-[861px]:scroll-mt-[460px]"
                >
                  <h2 className="flex items-baseline gap-2.5 border-b border-line pb-2 text-[20px] font-extrabold tracking-[-0.4px] text-ink sm:text-[22px]">
                    {letter}
                    <span className="text-[11.5px] font-semibold tracking-normal text-muted">
                      {group.length}
                    </span>
                  </h2>
                  <ul
                    className="brand-index mt-3"
                    dangerouslySetInnerHTML={{ __html: links }}
                  />
                </section>
              );
            })}
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-5 text-[12.5px] text-muted">
            <a href="/coupons/" className="font-bold text-brand-dark underline-offset-2 hover:underline">
              Browse all coupon stores
            </a>
            <a href="#top" className="font-bold text-brand-dark underline-offset-2 hover:underline">
              Back to top
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
